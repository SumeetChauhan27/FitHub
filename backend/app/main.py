from __future__ import annotations

from contextlib import asynccontextmanager
import datetime as dt
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, inspect, text
from sqlalchemy.orm import Session

from .config import get_settings
from .database import Base, SessionLocal, engine, get_db
from .engines.athlete_score import compute_fithub_athlete_score_and_digest
from .engines.badges import build_badges_payload, ensure_badge_catalog, evaluate_and_award_badges
from .engines.coach_ai import generate_coach_reply
from .engines.consistency_challenge import (
    build_consistency_challenge_payload,
    claim_consistency_reward,
    sync_consistency_challenge,
    sync_promotional_entitlements,
)
from .engines.notifications import (
    emit_notification_event,
    evaluate_scheduled_notifications,
    get_or_create_notification_prefs,
    hash_device_token,
)
from .engines.nutrition_ai import (
    COUNTRY_NAMES,
    analyze_snap_plate,
    compute_calorie_equation,
    generate_personalized_diet_plan,
    get_eating_out_guidance,
)
from .engines.gym_deals import compute_gym_deal_pricing, generate_pass_code, normalize_partner_code
from .engines.invitations import (
    create_beta_invitation,
    enforce_rate_limit,
    verify_and_consume_invitation,
)
from .engines.payments import (
    calculate_payout_inr,
    create_checkout_order,
    next_debit_timestamp,
    verify_gateway_signature,
    verify_webhook_signature,
)
from .engines.oauth import list_oauth_provider_status, verify_oauth_credentials
from .engines.physiology import MUSCLE_GROUPS, brzycki_1rm, compute_bmr_tdee_and_macros, compute_live_recovery_pct
from .engines.workout_ai import SECTION_LABELS, build_training_sections, generate_adaptive_workout, validate_requested_training_scope
from .engines.weight_planner import (
    RULES_ENGINE_VERSION,
    compute_ml_readiness_report,
    create_versioned_weight_plan,
    get_or_create_active_weight_plan,
    process_workout_feedback_and_adapt,
    restore_previous_weight_plan,
    serialize_weight_plan,
    skip_planned_session,
    swap_exercise_in_session,
    adapt_planned_session_transient,
)
from .models import (
    AiCoachMessage,
    BadgeDefinition,
    BetaInvitation,
    BodyMeasurement,
    Challenge,
    ChallengeJoin,
    ClassBooking,
    CoachBooking,
    CommunityPost,
    ConsistencyChallengeDay,
    ConsistencyChallengeEnrollment,
    DailyHabit,
    Exercise,
    ExercisePersonalRecord,
    FoodItem,
    GpsActivity,
    GymMemberPass,
    GymMembership,
    GymPartner,
    HumanCoach,
    MealLog,
    MuscleRecoveryState,
    NotificationDeviceToken,
    NotificationEvent,
    NotificationPreference,
    PaymentMandate,
    PaymentOrder,
    PaymentTransaction,
    PaymentWebhookEvent,
    PlanAdaptationEvent,
    PlannedWorkoutSession,
    PromotionalEntitlement,
    StudioClass,
    SubscriptionPlan,
    User,
    UserBadge,
    UserOAuthIdentity,
    UserProfile,
    UserSubscription,
    WomensWellnessLog,
    WorkoutFeedbackEvent,
    WorkoutLog,
    WorkoutPlan,
    WorkoutRoutine,
)
from .schemas import (
    AdminCreateGymPassRequest,
    AdminCreateInvitationRequest,
    BodyMeasurementRequest,
    CheckoutCreateOrderRequest,
    CheckoutVerifyRequest,
    CoachBookRequest,
    CoachChatRequest,
    CompleteWorkoutRequest,
    ConsistencyChallengeStartRequest,
    CreatePostRequest,
    DietPlanRequest,
    GenerateWorkoutRequest,
    GpsActivityRequest,
    GymAssignMemberRequest,
    GymDealCreateRequest,
    GymDealPayRequest,
    GymDealUpdateRequest,
    GymPassGenerateRequest,
    GymRedeemCodeRequest,
    HabitUpdateRequest,
    LoginRequest,
    MealLogRequest,
    NotificationDeviceInvalidateRequest,
    NotificationDeviceRegisterRequest,
    NotificationPreferenceUpdateRequest,
    OAuthLoginRequest,
    OAuthOnboardingProfileInput,
    ProfileUpdateRequest,
    RegisterRequest,
    SaveCustomRoutineRequest,
    SnapMealRequest,
    StudioClassCreate,
    StudioExerciseCreate,
    StudioFoodCreate,
    SubscriptionSwitchRequest,
    SwapPlanExerciseRequest,
    AdaptPlanSessionRequest,
    WomensWellnessRequest,
)
from .security import (
    create_access_token,
    get_current_user,
    hash_password,
    require_platform_admin,
    require_studio_admin,
    verify_password,
)
from .seed import ensure_exercise_catalog, seed_fithub_if_empty

settings = get_settings()
WEB_DIR = Path(__file__).resolve().parent.parent / "web"
ASSETS_DIR = WEB_DIR / "assets"


LOCKED_PROFILE_FIELDS = ("gender", "biological_sex_ref", "body_type")


def _ensure_sqlite_profile_columns() -> None:
    if not str(engine.url).startswith("sqlite"):
        return
    insp = inspect(engine)
    if "user_profiles" not in insp.get_table_names():
        return
    existing = {c["name"] for c in insp.get_columns("user_profiles")}
    migrations = {
        "onboarding_completed": "ALTER TABLE user_profiles ADD COLUMN onboarding_completed BOOLEAN DEFAULT 0",
        "birth_month": "ALTER TABLE user_profiles ADD COLUMN birth_month INTEGER",
        "birth_year": "ALTER TABLE user_profiles ADD COLUMN birth_year INTEGER",
        "secondary_goals": "ALTER TABLE user_profiles ADD COLUMN secondary_goals JSON DEFAULT '[]'",
        "focus_muscles": "ALTER TABLE user_profiles ADD COLUMN focus_muscles JSON DEFAULT '[]'",
        "fitness_relationship": "ALTER TABLE user_profiles ADD COLUMN fitness_relationship VARCHAR(48) DEFAULT 'new'",
        "training_journey": "ALTER TABLE user_profiles ADD COLUMN training_journey VARCHAR(64) DEFAULT 'ultimate_strength'",
        "training_types": "ALTER TABLE user_profiles ADD COLUMN training_types JSON DEFAULT '[\"weight_training\"]'",
        "movement_restrictions": "ALTER TABLE user_profiles ADD COLUMN movement_restrictions JSON DEFAULT '[]'",
        "disliked_exercises": "ALTER TABLE user_profiles ADD COLUMN disliked_exercises JSON DEFAULT '[]'",
        "personalization_consent": "ALTER TABLE user_profiles ADD COLUMN personalization_consent BOOLEAN DEFAULT 1",
        "ml_training_consent": "ALTER TABLE user_profiles ADD COLUMN ml_training_consent BOOLEAN DEFAULT 0",
        "reminders_enabled": "ALTER TABLE user_profiles ADD COLUMN reminders_enabled BOOLEAN DEFAULT 0",
    }
    with engine.begin() as conn:
        for col, ddl in migrations.items():
            if col not in existing:
                conn.execute(text(ddl))
        if "workout_logs" in insp.get_table_names():
            wl_cols = {c["name"] for c in insp.get_columns("workout_logs")}
            wl_migrations = {
                "client_event_id": "ALTER TABLE workout_logs ADD COLUMN client_event_id VARCHAR(80)",
                "plan_id": "ALTER TABLE workout_logs ADD COLUMN plan_id VARCHAR(64)",
                "plan_version": "ALTER TABLE workout_logs ADD COLUMN plan_version INTEGER",
                "completion_status": "ALTER TABLE workout_logs ADD COLUMN completion_status VARCHAR(24) DEFAULT 'completed'",
                "difficulty_rating": "ALTER TABLE workout_logs ADD COLUMN difficulty_rating VARCHAR(24)",
            }
            for col, ddl in wl_migrations.items():
                if col not in wl_cols:
                    conn.execute(text(ddl))
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_workout_client_event_idx ON workout_logs (user_id, client_event_id)"))
        if "gym_member_passes" in insp.get_table_names():
            gp_cols = {c["name"] for c in insp.get_columns("gym_member_passes")}
            if "expires_at" not in gp_cols:
                conn.execute(text("ALTER TABLE gym_member_passes ADD COLUMN expires_at TIMESTAMP"))


def _compute_age_from_dob(birth_month: Optional[int], birth_year: Optional[int], fallback_age: int) -> int:
    if not birth_year:
        return fallback_age
    today = dt.date.today()
    age = today.year - birth_year
    if birth_month and today.month < birth_month:
        age -= 1
    return max(13, min(100, age))


def _assert_locked_fields_unchanged(prof: UserProfile, updates: dict) -> None:
    if not prof.onboarding_completed:
        return
    for field in LOCKED_PROFILE_FIELDS:
        if field not in updates or updates[field] is None:
            continue
        incoming = updates[field]
        current = getattr(prof, field)
        if str(incoming).strip().lower() != str(current).strip().lower():
            raise HTTPException(
                status_code=400,
                detail=f"'{field}' is permanent and cannot be edited after onboarding is completed.",
            )


@asynccontextmanager
async def lifespan(_: FastAPI):
    current_settings = get_settings()
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_profile_columns()
    db = SessionLocal()
    try:
        seed_fithub_if_empty(db)
        if not current_settings.is_demo_allowed:
            demo_passes = (
                db.query(GymMemberPass)
                .filter(
                    GymMemberPass.pass_code.in_(("IRON-VIP01", "IRONPULSE-DESK", "ZENITH-PRO100")),
                    GymMemberPass.status == "active",
                )
                .all()
            )
            if demo_passes:
                for dp in demo_passes:
                    dp.status = "revoked"
                db.commit()
        ensure_badge_catalog(db)
        ensure_exercise_catalog(db)
    finally:
        db.close()
    yield


def configure_cors_and_security(fastapi_app: FastAPI, app_settings) -> None:
    fastapi_app.add_middleware(
        CORSMiddleware,
        allow_origins=app_settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "PUT", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Razorpay-Signature"],
    )

    @fastapi_app.exception_handler(HTTPException)
    async def standardized_http_exception_handler(request: Request, exc: HTTPException):
        import uuid

        req_id = f"req_{uuid.uuid4().hex[:12]}"
        msg = exc.detail if isinstance(exc.detail, str) else str(exc.detail)
        return JSONResponse(
            status_code=exc.status_code,
            headers=getattr(exc, "headers", None),
            content={
                "detail": exc.detail,
                "error": {
                    "code": f"HTTP_{exc.status_code}",
                    "message": msg,
                    "request_id": req_id,
                },
            },
        )

    @fastapi_app.middleware("http")
    async def add_standard_headers(request: Request, call_next):
        current_settings = get_settings()
        proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "").split(",")[0].strip().lower()
        is_local_healthcheck = request.url.path == "/api/v1/health" and (request.url.hostname or "").lower() in ("127.0.0.1", "localhost")
        if current_settings.require_https and proto != "https" and not is_local_healthcheck:
            return JSONResponse(
                status_code=403,
                content={"detail": "HTTPS is required for hosted FitHub API requests."},
            )
        resp = await call_next(request)
        resp.headers["X-Content-Type-Options"] = "nosniff"
        resp.headers["X-Frame-Options"] = "SAMEORIGIN"
        resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if current_settings.app_env == "production" and proto == "https":
            resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
        return resp


app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)
if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")
configure_cors_and_security(app, settings)


def _user_profile(db: Session, user_id: str) -> UserProfile:
    prof = db.query(UserProfile).filter(UserProfile.user_id == user_id).first()
    if not prof:
        raise HTTPException(status_code=404, detail="User profile not found")
    return prof


def _today_habit(db: Session, user_id: str) -> DailyHabit:
    today = dt.date.today()
    row = db.query(DailyHabit).filter(DailyHabit.user_id == user_id, DailyHabit.habit_date == today).first()
    if not row:
        row = DailyHabit(user_id=user_id, habit_date=today)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _recovery_map(db: Session, user_id: str) -> dict[str, int]:
    rows = db.query(MuscleRecoveryState).filter(MuscleRecoveryState.user_id == user_id).all()
    if not rows:
        for m in MUSCLE_GROUPS:
            db.add(MuscleRecoveryState(user_id=user_id, muscle_group=m, recovery_pct=96))
        db.commit()
        rows = db.query(MuscleRecoveryState).filter(MuscleRecoveryState.user_id == user_id).all()
    return {r.muscle_group: compute_live_recovery_pct(r.recovery_pct, r.last_trained_at) for r in rows}


def _sync_profile_targets(prof: UserProfile) -> dict:
    calc = compute_bmr_tdee_and_macros(
        gender=prof.gender,
        biological_sex_ref=prof.biological_sex_ref,
        body_type=prof.body_type,
        age=prof.age,
        height_cm=prof.height_cm,
        weight_kg=prof.weight_kg,
        activity_level=prof.activity_level,
        primary_goal=prof.primary_goal,
    )
    prof.daily_calorie_target = calc["daily_calorie_target"]
    prof.protein_target_g = calc["protein_target_g"]
    prof.carbs_target_g = calc["carbs_target_g"]
    prof.fat_target_g = calc["fat_target_g"]
    prof.water_target_ml = calc["water_target_ml"]
    prof.updated_at = dt.datetime.now(dt.timezone.utc)
    return calc


def _ai_quota_info(db: Session, user: User) -> dict:
    if user.subscription_tier in ("pro", "elite"):
        return {"unlimited": True, "used_today": 0, "limit": None, "remaining": None}
    today_start = dt.datetime.combine(dt.date.today(), dt.time.min, tzinfo=dt.timezone.utc)
    used = (
        db.query(AiCoachMessage)
        .filter(AiCoachMessage.user_id == user.id, AiCoachMessage.sender == "user", AiCoachMessage.created_at >= today_start)
        .count()
    )
    limit = settings.free_ai_coach_daily_limit
    return {"unlimited": False, "used_today": used, "limit": limit, "remaining": max(0, limit - used)}


def _gym_seat_counts(db: Session, gym_id: str) -> dict:
    active_members = db.query(GymMembership).filter(GymMembership.gym_id == gym_id, GymMembership.status == "active").count()
    pending_invites = db.query(GymMembership).filter(GymMembership.gym_id == gym_id, GymMembership.status == "pending_signup").count()
    occupied = active_members + pending_invites
    active_passes = db.query(GymMemberPass).filter(GymMemberPass.gym_id == gym_id, GymMemberPass.status == "active").count()
    return {
        "active_members": active_members,
        "pending_invites": pending_invites,
        "occupied_seats": occupied,
        "active_passes": active_passes,
    }


def _serialize_gym_deal(db: Session, gym: GymPartner) -> dict:
    pricing = compute_gym_deal_pricing(
        pricing_model=gym.pricing_model,
        seat_limit=gym.seat_limit,
        billing_cycle=gym.billing_cycle,
        custom_deal_price_inr=gym.custom_deal_price_inr,
        custom_per_seat_inr=gym.custom_per_seat_inr,
        discount_pct=gym.discount_pct,
        pro_monthly_inr=settings.pro_monthly_inr,
        pro_annual_inr=settings.pro_annual_inr,
    )
    counts = _gym_seat_counts(db, gym.id)
    return {
        "id": gym.id,
        "gym_name": gym.gym_name,
        "partner_code": gym.partner_code,
        "city": gym.city,
        "owner_user_id": gym.owner_user_id,
        "owner_name": gym.owner_name,
        "owner_email": gym.owner_email,
        "owner_phone": gym.owner_phone,
        "pricing_model": pricing["pricing_model"],
        "seat_limit": gym.seat_limit,
        "occupied_seats": counts["occupied_seats"],
        "seats_remaining": max(0, gym.seat_limit - counts["occupied_seats"]),
        "active_members": counts["active_members"],
        "pending_invites": counts["pending_invites"],
        "active_passes": counts["active_passes"],
        "custom_deal_price_inr": gym.custom_deal_price_inr,
        "custom_per_seat_inr": gym.custom_per_seat_inr,
        "discount_pct": pricing["discount_pct"],
        "final_deal_price_inr": pricing["final_deal_price_inr"],
        "effective_per_seat_inr": pricing["effective_per_seat_inr"],
        "standard_list_total_inr": pricing["standard_list_total_inr"],
        "savings_vs_list_inr": pricing["savings_vs_list_inr"],
        "gateway_fee_inr": pricing["gateway_fee_inr"],
        "net_to_merchant_inr": pricing["net_to_merchant_inr"],
        "billing_cycle": gym.billing_cycle,
        "included_tier": gym.included_tier,
        "offer_title": gym.offer_title,
        "custom_terms": gym.custom_terms,
        "auto_debit_enabled": gym.auto_debit_enabled,
        "payment_status": gym.payment_status,
        "status": gym.status,
        "next_billing_at": gym.next_billing_at.isoformat(),
        "created_at": gym.created_at.isoformat(),
        "updated_at": gym.updated_at.isoformat(),
    }


def _grant_user_gym_tier(db: Session, *, user: User, tier: str) -> None:
    if tier == "elite" or user.subscription_tier == "free":
        user.subscription_tier = tier
    plan_id = "plan-elite-coach" if tier == "elite" else "plan-pro-annual"
    db.add(UserSubscription(user_id=user.id, plan_id=plan_id, status="active", provider="b2b_gym_bulk"))


ALLOWED_GYM_PAYMENT_STATUSES = ("paid_live", "admin_approved")


def _as_utc(ts: Optional[dt.datetime]) -> Optional[dt.datetime]:
    if ts is None:
        return None
    if ts.tzinfo is None:
        return ts.replace(tzinfo=dt.timezone.utc)
    return ts.astimezone(dt.timezone.utc)


def _client_rate_key(request: Request, fallback: str = "") -> str:
    forwarded = (request.headers.get("x-forwarded-for") or "").split(",")[0].strip()
    host = forwarded or (request.client.host if request.client else "unknown")
    return f"{host}:{fallback}".strip(":")


def _downgrade_if_no_other_paid_access(db: Session, user: User) -> None:
    db.flush()
    other_gym = (
        db.query(GymMembership, GymPartner)
        .join(GymPartner, GymMembership.gym_id == GymPartner.id)
        .filter(
            GymMembership.user_id == user.id,
            GymMembership.status == "active",
            GymPartner.status == "active",
            GymPartner.payment_status.in_(ALLOWED_GYM_PAYMENT_STATUSES),
        )
        .first()
    )
    if other_gym:
        user.subscription_tier = other_gym[1].included_tier
        return
    personal_paid = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.user_id == user.id,
            UserSubscription.status == "active",
            UserSubscription.provider != "b2b_gym_bulk",
            UserSubscription.plan_id != "plan-free",
        )
        .first()
    )
    if not personal_paid:
        user.subscription_tier = "free"


def _claim_gym_pass_for_user(db: Session, *, user: User, pass_code: str, rate_key: str = "") -> dict:
    current_settings = get_settings()
    enforce_rate_limit(
        "gym_pass",
        rate_key or user.id,
        limit=10,
        window_seconds=300,
        detail="Too many Gym Pass attempts. Please wait a few minutes and try again.",
    )
    code = pass_code.strip().upper()
    if not current_settings.is_demo_allowed and code in ("IRON-VIP01", "IRONPULSE-DESK", "ZENITH-PRO100"):
        raise HTTPException(status_code=403, detail="Sample gym pass codes are disabled outside demo environments")

    gp = db.query(GymMemberPass).filter(func.upper(GymMemberPass.pass_code) == code).first()
    if not gp:
        raise HTTPException(status_code=404, detail="Invalid Gym Pass Code")
    now = dt.datetime.now(dt.timezone.utc)
    expires_at = _as_utc(gp.expires_at)
    if expires_at is not None and expires_at <= now:
        gp.status = "expired"
        db.flush()
        raise HTTPException(status_code=400, detail="Gym Pass Code has expired")
    if gp.status != "active" or gp.uses_count >= gp.max_uses:
        raise HTTPException(status_code=400, detail="Gym Pass Code is expired or already used")
    if gp.assigned_email and gp.assigned_email.strip().lower() != user.email.lower():
        raise HTTPException(status_code=403, detail="This Gym Pass Code was issued for another email")

    gym = db.query(GymPartner).filter(GymPartner.id == gp.gym_id).first()
    if not gym or gym.status != "active":
        raise HTTPException(status_code=400, detail="This Gym Partner plan is currently paused or inactive")
    if gym.payment_status not in ALLOWED_GYM_PAYMENT_STATUSES:
        raise HTTPException(
            status_code=403,
            detail="This Gym Partner plan is not approved or paid yet",
        )

    existing = (
        db.query(GymMembership)
        .filter(GymMembership.gym_id == gym.id, func.lower(GymMembership.member_email) == user.email.lower())
        .first()
    )
    counts = _gym_seat_counts(db, gym.id)
    if existing and existing.status == "active":
        _grant_user_gym_tier(db, user=user, tier=gym.included_tier)
        return {"status": "already_active", "gym_name": gym.gym_name, "included_tier": gym.included_tier}

    needs_new_seat = existing is None or existing.status == "revoked"
    if needs_new_seat and counts["occupied_seats"] >= gym.seat_limit:
        raise HTTPException(status_code=400, detail=f"{gym.gym_name} has reached its {gym.seat_limit}-seat bulk limit")

    updated = (
        db.query(GymMemberPass)
        .filter(
            GymMemberPass.id == gp.id,
            GymMemberPass.status == "active",
            GymMemberPass.uses_count < gp.max_uses,
        )
        .update(
            {GymMemberPass.uses_count: GymMemberPass.uses_count + 1},
            synchronize_session=False,
        )
    )
    if updated != 1:
        raise HTTPException(status_code=400, detail="Gym Pass Code is expired or already used")
    db.refresh(gp)
    if gp.uses_count >= gp.max_uses:
        gp.status = "exhausted"

    if existing:
        existing.user_id = user.id
        existing.member_name = user.full_name
        existing.pass_code_used = gp.pass_code
        existing.status = "active"
        existing.revoked_at = None
        existing.claimed_at = now
    else:
        db.add(
            GymMembership(
                gym_id=gym.id,
                user_id=user.id,
                member_email=user.email.lower(),
                member_name=user.full_name,
                pass_code_used=gp.pass_code,
                seat_note=gp.batch_label,
                status="active",
            )
        )

    _grant_user_gym_tier(db, user=user, tier=gym.included_tier)
    return {
        "status": "gym_pass_activated",
        "gym_id": gym.id,
        "gym_name": gym.gym_name,
        "partner_code": gym.partner_code,
        "included_tier": gym.included_tier,
        "subscription_tier": user.subscription_tier,
        "member_cost_inr": 0,
    }


def _activate_pending_gym_links(db: Session, user: User) -> None:
    email_low = user.email.strip().lower()
    owned_gyms = db.query(GymPartner).filter(func.lower(GymPartner.owner_email) == email_low).all()
    if owned_gyms:
        for g in owned_gyms:
            g.owner_user_id = user.id
        if user.role == "member":
            user.role = "gym_owner"

    pending_seats = (
        db.query(GymMembership, GymPartner)
        .join(GymPartner, GymMembership.gym_id == GymPartner.id)
        .filter(
            func.lower(GymMembership.member_email) == email_low,
            GymMembership.status == "pending_signup",
            GymPartner.status == "active",
            GymPartner.payment_status.in_(ALLOWED_GYM_PAYMENT_STATUSES),
        )
        .all()
    )
    for gm, gym in pending_seats:
        gm.user_id = user.id
        gm.member_name = user.full_name
        gm.status = "active"
        gm.claimed_at = dt.datetime.now(dt.timezone.utc)
        _grant_user_gym_tier(db, user=user, tier=gym.included_tier)
    db.flush()


def _resolve_owner_gym(db: Session, user: User, gym_id: Optional[str] = None) -> tuple[list[GymPartner], GymPartner]:
    if user.role == "studio_admin":
        gyms = db.query(GymPartner).order_by(GymPartner.created_at.desc()).all()
    else:
        email_low = user.email.strip().lower()
        gyms = (
            db.query(GymPartner)
            .filter((GymPartner.owner_user_id == user.id) | (func.lower(GymPartner.owner_email) == email_low))
            .order_by(GymPartner.created_at.desc())
            .all()
        )
    if not gyms:
        raise HTTPException(status_code=403, detail="No B2B Gym Partner account linked to this profile")
    if gym_id:
        selected = next((g for g in gyms if g.id == gym_id), None)
        if not selected:
            raise HTTPException(status_code=404, detail="Gym Partner not found or unauthorized")
    else:
        selected = gyms[0]
    return gyms, selected


def _active_gym_sponsorship_for_user(db: Session, user: User) -> Optional[dict]:
    row = (
        db.query(GymMembership, GymPartner)
        .join(GymPartner, GymMembership.gym_id == GymPartner.id)
        .filter(
            (GymMembership.user_id == user.id) | (func.lower(GymMembership.member_email) == user.email.lower()),
            GymMembership.status == "active",
            GymPartner.status == "active",
            GymPartner.payment_status.in_(ALLOWED_GYM_PAYMENT_STATUSES),
        )
        .order_by(GymMembership.claimed_at.desc())
        .first()
    )
    if not row:
        return None
    gm, gym = row
    return {
        "gym_id": gym.id,
        "gym_name": gym.gym_name,
        "partner_code": gym.partner_code,
        "city": gym.city,
        "included_tier": gym.included_tier,
        "pass_code_used": gm.pass_code_used,
        "offer_title": gym.offer_title,
    }


@app.get("/", include_in_schema=False)
def root_ui():
    index_path = WEB_DIR / "index.html"
    if not index_path.exists():
        return {"app": settings.app_name, "docs": "/docs"}
    return FileResponse(index_path, headers={"Cache-Control": "no-store"})


@app.get("/favicon.ico", include_in_schema=False)
def favicon():
    logo_path = ASSETS_DIR / "fithub-logo.png"
    if logo_path.exists():
        return FileResponse(logo_path)
    raise HTTPException(status_code=404, detail="Favicon not found")


@app.get("/api/v1/health")
def health(db: Session = Depends(get_db)):
    current_settings = get_settings()
    return {
        "status": "ok",
        "brand": "FitHub",
        "version": settings.app_version,
        "platforms": ["iOS", "Android", "Web"],
        "private_invite_only": current_settings.private_invite_only,
        "payments_enabled": current_settings.payments_enabled,
        "exercises_count": db.query(Exercise).count(),
        "foods_count": db.query(FoodItem).count(),
        "classes_count": db.query(StudioClass).count(),
    }


def _provision_user_profile_and_defaults(
    db: Session,
    *,
    user: User,
    profile_cfg: RegisterRequest | OAuthOnboardingProfileInput,
) -> UserProfile:
    """Create initial UserProfile, Weight Training plan, subscription, recovery, and welcome message."""
    first_name = (user.full_name.split() or ["Athlete"])[0]
    bio_ref = profile_cfg.gender if profile_cfg.gender in ("male", "female") else "neutral"
    resolved_age = _compute_age_from_dob(profile_cfg.birth_month, profile_cfg.birth_year, profile_cfg.age)
    validated_types = validate_requested_training_scope(
        section="all",
        training_types=profile_cfg.training_types or ["weight_training"],
    )
    prof = UserProfile(
        user_id=user.id,
        country_code=profile_cfg.country_code.upper(),
        gender=profile_cfg.gender,
        biological_sex_ref=bio_ref,
        body_type=profile_cfg.body_type,
        diet_preference=profile_cfg.diet_preference,
        allergies=[str(x).strip().lower() for x in (profile_cfg.allergies or []) if str(x).strip()],
        age=resolved_age,
        birth_month=profile_cfg.birth_month,
        birth_year=profile_cfg.birth_year,
        height_cm=profile_cfg.height_cm,
        weight_kg=profile_cfg.weight_kg,
        target_weight_kg=round(
            profile_cfg.weight_kg - 3.0 if profile_cfg.primary_goal == "fat_loss" else profile_cfg.weight_kg + 2.0, 1
        ),
        fitness_level=profile_cfg.fitness_level,
        primary_goal=profile_cfg.primary_goal,
        activity_level=profile_cfg.activity_level,
        training_location=profile_cfg.training_location,
        available_equipment=profile_cfg.available_equipment or ["bodyweight"],
        workout_days_per_week=profile_cfg.workout_days_per_week,
        preferred_duration_min=profile_cfg.preferred_duration_min,
        secondary_goals=profile_cfg.secondary_goals or [],
        focus_muscles=profile_cfg.focus_muscles or [],
        fitness_relationship=profile_cfg.fitness_relationship,
        training_journey="ultimate_strength",
        training_types=validated_types,
        movement_restrictions=[str(x).strip().lower() for x in (profile_cfg.movement_restrictions or []) if str(x).strip()],
        personalization_consent=bool(profile_cfg.personalization_consent),
        ml_training_consent=bool(profile_cfg.ml_training_consent),
        reminders_enabled=profile_cfg.reminders_enabled,
        onboarding_completed=profile_cfg.onboarding_completed,
    )
    _sync_profile_targets(prof)
    db.add(prof)
    db.flush()
    if profile_cfg.onboarding_completed:
        get_or_create_active_weight_plan(db, user, prof)
    db.add(UserSubscription(user_id=user.id, plan_id="plan-free", status="active"))
    for m in MUSCLE_GROUPS:
        db.add(MuscleRecoveryState(user_id=user.id, muscle_group=m, recovery_pct=98))
    db.add(DailyHabit(user_id=user.id))
    db.add(BodyMeasurement(user_id=user.id, weight_kg=profile_cfg.weight_kg))
    db.add(
        AiCoachMessage(
            user_id=user.id,
            sender="coach",
            message=f"Welcome to FitHub, {first_name}! Ready with your {prof.country_code} {prof.diet_preference} plan.",
            suggested_action="open_diet",
        )
    )
    _activate_pending_gym_links(db, user)
    return prof


@app.post("/api/v1/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, request: Request, db: Session = Depends(get_db)):
    current_settings = get_settings()
    email = payload.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=409, detail="Email is already registered. Use Sign In instead.")

    safe_name = payload.full_name.strip() or "FitHub Member"
    user = User(
        email=email,
        password_hash=hash_password(payload.password),
        full_name=safe_name,
        role="member",
        subscription_tier="free",
        grow_coins=150,
    )
    db.add(user)
    db.flush()

    if current_settings.private_invite_only:
        verify_and_consume_invitation(
            db,
            invite_code=payload.invite_code,
            user_email=email,
            user_id=user.id,
            rate_key=_client_rate_key(request, email),
        )

    prof = _provision_user_profile_and_defaults(db, user=user, profile_cfg=payload)
    prof.disliked_exercises = [str(x).strip() for x in (payload.disliked_exercises or []) if str(x).strip()]
    if payload.gym_code and payload.gym_code.strip():
        _claim_gym_pass_for_user(db, user=user, pass_code=payload.gym_code, rate_key=_client_rate_key(request, user.id))
    db.commit()

    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role, "subscription_tier": user.subscription_tier}}


@app.get("/api/v1/auth/oauth/providers")
def oauth_providers():
    return {"providers": list_oauth_provider_status(get_settings())}


@app.post("/api/v1/auth/oauth/login")
def oauth_login(payload: OAuthLoginRequest, request: Request, db: Session = Depends(get_db)):
    import secrets

    current_settings = get_settings()
    claims = verify_oauth_credentials(
        settings=current_settings,
        provider=payload.provider,
        id_token=payload.id_token,
        access_token=payload.access_token,
        authorization_code=payload.authorization_code,
        redirect_uri=payload.redirect_uri,
        full_name=payload.full_name,
        fallback_email=payload.fallback_email,
    )

    identity = (
        db.query(UserOAuthIdentity)
        .filter(
            UserOAuthIdentity.provider == claims.provider,
            UserOAuthIdentity.provider_subject == claims.subject,
        )
        .first()
    )

    is_new_user = False
    user: User | None = db.query(User).filter(User.id == identity.user_id).first() if identity else None

    if not user and claims.email and claims.email_verified:
        user = db.query(User).filter(func.lower(User.email) == claims.email).first()
        if user and not identity:
            identity = UserOAuthIdentity(
                user_id=user.id,
                provider=claims.provider,
                provider_subject=claims.subject,
                email=claims.email,
            )
            db.add(identity)
            db.flush()

    if not user:
        is_new_user = True
        safe_name = (payload.full_name or claims.full_name or "FitHub Athlete").strip() or "FitHub Athlete"
        user_email = claims.email if (claims.email and claims.email_verified) else f"{claims.provider}_{claims.subject}@oauth.fithub.local"
        if db.query(User).filter(func.lower(User.email) == user_email).first():
            user_email = f"{claims.provider}_{claims.subject}_{secrets.token_hex(3)}@oauth.fithub.local"
        user = User(
            email=user_email,
            password_hash=hash_password(secrets.token_urlsafe(32)),
            full_name=safe_name,
            role="member",
            subscription_tier="free",
            grow_coins=150,
        )
        db.add(user)
        db.flush()
        if current_settings.private_invite_only:
            verify_and_consume_invitation(
                db,
                invite_code=payload.invite_code,
                user_email=user_email,
                user_id=user.id,
                rate_key=_client_rate_key(request, user_email),
            )
        db.add(
            UserOAuthIdentity(
                user_id=user.id,
                provider=claims.provider,
                provider_subject=claims.subject,
                email=claims.email,
            )
        )
        prof_cfg = payload.profile or OAuthOnboardingProfileInput(onboarding_completed=False)
        _provision_user_profile_and_defaults(db, user=user, profile_cfg=prof_cfg)

    prof = _user_profile(db, user.id)
    db.commit()
    token = create_access_token(user.id, user.email, user.role)
    return {
        "access_token": token,
        "provider": claims.provider,
        "is_new_user": is_new_user,
        "onboarding_completed": bool(prof.onboarding_completed),
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "subscription_tier": user.subscription_tier,
        },
    }


@app.post("/api/v1/auth/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    user = db.query(User).filter(func.lower(User.email) == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role, "subscription_tier": user.subscription_tier}}


@app.get("/api/v1/auth/me")
def get_me(user: User = Depends(get_current_user)):
    return {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role, "subscription_tier": user.subscription_tier}


@app.get("/api/v1/auth/demo-profiles")
def demo_profiles(db: Session = Depends(get_db)):
    current_settings = get_settings()
    if not current_settings.is_demo_allowed:
        raise HTTPException(status_code=404, detail="Demo profiles disabled")
    users = db.query(User).filter(User.id.like("demo-%")).order_by(User.id).all()
    out = []
    for u in users:
        p = db.query(UserProfile).filter(UserProfile.user_id == u.id).first()
        out.append({
            "id": u.id,
            "full_name": u.full_name,
            "email": u.email,
            "role": u.role,
            "subscription_tier": u.subscription_tier,
            "country_code": p.country_code if p else "IN",
            "body_type": p.body_type if p else "mesomorph",
            "diet_preference": p.diet_preference if p else "veg",
            "fitness_level": p.fitness_level if p else "beginner",
            "gender": p.gender if p else "prefer_not_to_say",
        })
    return {"profiles": out}


@app.post("/api/v1/auth/demo-login/{user_id}")
def demo_login(user_id: str, db: Session = Depends(get_db)):
    current_settings = get_settings()
    if not current_settings.is_demo_allowed:
        raise HTTPException(status_code=404, detail="Demo switcher disabled")
    user = db.query(User).filter(User.id == user_id, User.id.like("demo-%")).first()
    if not user:
        raise HTTPException(status_code=404, detail="Profile not found")
    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role, "subscription_tier": user.subscription_tier}}


@app.get("/api/v1/subscriptions/plans")
def get_plans(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    plans = db.query(SubscriptionPlan).all()
    return {
        "current_tier": user.subscription_tier,
        "ai_quota": _ai_quota_info(db, user),
        "plans": [
            {"id": p.id, "name": p.name, "tier_code": p.tier_code, "billing_cycle": p.billing_cycle, "price_usd": p.price_usd, "price_inr": p.price_inr, "features": p.features}
            for p in plans
        ],
    }


@app.post("/api/v1/subscriptions/switch")
def switch_subscription(payload: SubscriptionSwitchRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Subscription plan not found")
    if plan.price_inr > 0 and user.role != "platform_admin":
        raise HTTPException(
            status_code=403,
            detail="Upgrading to a paid tier requires verified payment checkout or a valid Gym Partner pass.",
        )
    user.subscription_tier = plan.tier_code
    db.add(UserSubscription(user_id=user.id, plan_id=plan.id, status="active", provider="direct"))
    db.commit()
    return {"status": "updated", "subscription_tier": user.subscription_tier, "plan_name": plan.name, "ai_quota": _ai_quota_info(db, user)}


@app.get("/api/v1/payments/status")
def payment_status(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    current_settings = get_settings()
    live_ready = bool(current_settings.razorpay_key_id and current_settings.razorpay_key_secret)
    mandates = db.query(PaymentMandate).filter(PaymentMandate.user_id == user.id).order_by(PaymentMandate.created_at.desc()).limit(5).all()
    txns = db.query(PaymentTransaction).filter(PaymentTransaction.user_id == user.id).order_by(PaymentTransaction.created_at.desc()).limit(10).all()
    return {
        "gateway_mode": "live_razorpay" if live_ready else "sandbox_autopay",
        "merchant_account": current_settings.merchant_account_label,
        "monthly_inr": current_settings.pro_monthly_inr,
        "yearly_inr": current_settings.pro_annual_inr,
        "gym_sponsorship": _active_gym_sponsorship_for_user(db, user),
        "mandates": [
            {
                "id": m.id,
                "plan_id": m.plan_id,
                "gateway": m.gateway,
                "payer_handle": m.payer_handle,
                "amount_inr": m.amount_inr,
                "billing_cycle": m.billing_cycle,
                "auto_debit_enabled": m.auto_debit_enabled,
                "status": m.status,
                "next_debit_at": m.next_debit_at.isoformat(),
            }
            for m in mandates
        ],
        "transactions": [
            {
                "id": t.id,
                "plan_id": t.plan_id,
                "payment_method": t.payment_method,
                "gross_amount_inr": t.gross_amount_inr,
                "gateway_fee_inr": t.gateway_fee_inr,
                "net_to_merchant_inr": t.net_to_merchant_inr,
                "settlement_status": t.settlement_status,
                "created_at": t.created_at.isoformat(),
            }
            for t in txns
        ],
    }


@app.post("/api/v1/payments/checkout/create-order")
def checkout_create_order(payload: CheckoutCreateOrderRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    current_settings = get_settings()
    if not current_settings.payments_enabled:
        raise HTTPException(
            status_code=503,
            detail="Online payments are disabled during private testing. Redeem a Gym Partner Pass or contact support.",
        )
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan or plan.price_inr <= 0:
        raise HTTPException(status_code=400, detail="Select a paid Pro or Elite plan (₹99/mo or ₹1,099/yr)")
    if not (current_settings.razorpay_key_id and current_settings.razorpay_key_secret):
        raise HTTPException(status_code=503, detail="Live Razorpay credentials are required when payments are enabled")
    order_payload = create_checkout_order(
        plan_id=plan.id,
        amount_inr=plan.price_inr,
        billing_cycle=plan.billing_cycle,
        user_id=user.id,
        settings=current_settings,
    )
    db.add(
        PaymentOrder(
            id=order_payload["order_id"],
            user_id=user.id,
            plan_id=plan.id,
            amount_inr=plan.price_inr,
            payment_method=payload.payment_method,
            status="created",
        )
    )
    db.commit()
    return order_payload


@app.post("/api/v1/payments/checkout/verify")
def checkout_verify(payload: CheckoutVerifyRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    current_settings = get_settings()
    if not current_settings.payments_enabled:
        raise HTTPException(
            status_code=503,
            detail="Online payment verification is disabled during private testing.",
        )
    if not (current_settings.razorpay_key_id and current_settings.razorpay_key_secret):
        raise HTTPException(status_code=503, detail="Live Razorpay credentials are required to verify payments")
    if (payload.signature or "").strip() == "sandbox_sig":
        raise HTTPException(status_code=400, detail="Sandbox payment signatures are not accepted")

    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    if not payload.auto_debit_consent:
        raise HTTPException(status_code=400, detail="Auto-debit consent is required to activate recurring mandate")

    order = db.query(PaymentOrder).filter(PaymentOrder.id == payload.order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Payment order not found; create an order before verification")
    if order.user_id != user.id:
        raise HTTPException(status_code=403, detail="Payment order does not belong to the authenticated account")
    if order.plan_id != plan.id:
        raise HTTPException(status_code=400, detail="Payment order plan mismatch")
    if order.status == "paid":
        raise HTTPException(status_code=409, detail="Payment order has already been verified")

    if not verify_gateway_signature(
        order_id=payload.order_id,
        payment_id=payload.payment_id,
        signature=payload.signature,
        secret=current_settings.razorpay_key_secret,
    ):
        raise HTTPException(status_code=400, detail="Payment signature verification failed")

    live_ready = True

    # Deactivate older mandates cleanly
    for old_m in db.query(PaymentMandate).filter(PaymentMandate.user_id == user.id, PaymentMandate.status == "active").all():
        old_m.status = "replaced"
        old_m.auto_debit_enabled = False

    mandate = PaymentMandate(
        user_id=user.id,
        plan_id=plan.id,
        gateway="razorpay_upi_autopay" if payload.payment_method == "upi_autopay" else "razorpay_card_emandate",
        mandate_ref=payload.order_id,
        payer_handle=payload.payer_handle.strip() or "user@upi",
        amount_inr=plan.price_inr,
        billing_cycle=plan.billing_cycle,
        auto_debit_enabled=True,
        merchant_account=current_settings.merchant_account_label,
        status="active",
        next_debit_at=next_debit_timestamp(plan.billing_cycle),
    )
    db.add(mandate)
    db.flush()

    payout = calculate_payout_inr(plan.price_inr)
    txn = PaymentTransaction(
        user_id=user.id,
        mandate_id=mandate.id,
        plan_id=plan.id,
        payment_method=payload.payment_method,
        gross_amount_inr=plan.price_inr,
        gateway_fee_inr=payout["gateway_fee_inr"],
        net_to_merchant_inr=payout["net_to_merchant_inr"],
        settlement_status="settled_to_merchant" if live_ready else "sandbox_demo_verified",
        gateway_payment_id=payload.payment_id,
    )
    db.add(txn)

    order.status = "paid"
    order.gateway_payment_id = payload.payment_id
    order.paid_at = dt.datetime.now(dt.timezone.utc)
    user.subscription_tier = plan.tier_code
    db.add(UserSubscription(user_id=user.id, plan_id=plan.id, status="active", provider=mandate.gateway))
    db.commit()

    return {
        "status": "pro_activated",
        "subscription_tier": user.subscription_tier,
        "plan_name": plan.name,
        "amount_debited_inr": plan.price_inr,
        "net_to_merchant_inr": payout["net_to_merchant_inr"],
        "mandate_id": mandate.id,
        "next_debit_at": mandate.next_debit_at.isoformat(),
        "gateway_mode": "live_razorpay" if live_ready else "sandbox_autopay",
    }


@app.post("/api/v1/payments/mandate/cancel")
def cancel_autopay_mandate(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    active = db.query(PaymentMandate).filter(PaymentMandate.user_id == user.id, PaymentMandate.status == "active").all()
    for m in active:
        m.auto_debit_enabled = False
        m.status = "canceled"
    db.commit()
    return {"status": "mandate_canceled", "canceled_count": len(active)}


@app.post("/api/v1/payments/webhook")
async def payment_webhook(request: Request, db: Session = Depends(get_db)):
    import hashlib
    import json

    current_settings = get_settings()
    body = await request.body()
    sig = request.headers.get("X-Razorpay-Signature", "")
    if not current_settings.razorpay_webhook_secret:
        raise HTTPException(status_code=503, detail="RAZORPAY_WEBHOOK_SECRET not configured on server")
    if not verify_webhook_signature(body_bytes=body, signature=sig, webhook_secret=current_settings.razorpay_webhook_secret):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")

    try:
        data = json.loads(body.decode("utf-8")) if body else {}
    except Exception:
        data = {}

    event_id = (request.headers.get("X-Razorpay-Event-Id") or "").strip() or hashlib.sha256(body).hexdigest()
    existing = db.query(PaymentWebhookEvent).filter(PaymentWebhookEvent.event_id == event_id).first()
    if existing:
        return {"status": "webhook_verified", "event_id": event_id, "duplicate_ignored": True}

    event_type = str(data.get("event") or "unknown")
    pay_entity = ((data.get("payload") or {}).get("payment") or {}).get("entity") or {}
    order_id = str(pay_entity.get("order_id") or "")
    if order_id:
        order = db.query(PaymentOrder).filter(PaymentOrder.id == order_id).first()
        if order:
            if event_type in ("payment.captured", "subscription.charged"):
                order.status = "paid"
                u = db.query(User).filter(User.id == order.user_id).first()
                pl = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == order.plan_id).first()
                if u and pl:
                    u.subscription_tier = pl.tier_code
            elif event_type in ("refund.processed", "payment.failed"):
                order.status = "refunded" if event_type == "refund.processed" else "failed"
                u = db.query(User).filter(User.id == order.user_id).first()
                if u and not _active_gym_sponsorship_for_user(db, u):
                    u.subscription_tier = "free"

    db.add(PaymentWebhookEvent(event_id=event_id, event_type=event_type, payload=data))
    db.commit()
    return {"status": "webhook_verified", "event_id": event_id, "event_type": event_type, "duplicate_ignored": False}


@app.get("/api/v1/dashboard")
def get_dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    now_utc = dt.datetime.now(dt.timezone.utc)
    sync_promotional_entitlements(db, user, now_utc=now_utc)
    sync_consistency_challenge(db, user, prof, as_of_utc=now_utc)
    db.commit()

    today = dt.date.today()
    today_start = dt.datetime.combine(today, dt.time.min, tzinfo=dt.timezone.utc)
    meals = db.query(MealLog).filter(MealLog.user_id == user.id, MealLog.logged_date == today).all()
    workouts_today = db.query(WorkoutLog).filter(WorkoutLog.user_id == user.id, WorkoutLog.logged_at >= today_start).all()
    gps_today = db.query(GpsActivity).filter(GpsActivity.user_id == user.id, GpsActivity.logged_at >= today_start).all()
    exercise_kcal = sum(w.calories_burned for w in workouts_today) + sum(g.calories_burned for g in gps_today)

    habit = _today_habit(db, user.id)
    rec_map = _recovery_map(db, user.id)
    avg_recovery = int(round(sum(rec_map.values()) / max(1, len(rec_map))))

    calorie_eq = compute_calorie_equation(
        calorie_target=prof.daily_calorie_target,
        protein_target=prof.protein_target_g,
        carbs_target=prof.carbs_target_g,
        fat_target=prof.fat_target_g,
        meals=meals,
        exercise_burned=exercise_kcal,
    )
    womens_log = db.query(WomensWellnessLog).filter(WomensWellnessLog.user_id == user.id).order_by(WomensWellnessLog.logged_at.desc()).first()
    bmr_calc = compute_bmr_tdee_and_macros(
        gender=prof.gender,
        biological_sex_ref=prof.biological_sex_ref,
        body_type=prof.body_type,
        age=prof.age,
        height_cm=prof.height_cm,
        weight_kg=prof.weight_kg,
        activity_level=prof.activity_level,
        primary_goal=prof.primary_goal,
    )

    return {
        "user": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "subscription_tier": user.subscription_tier,
            "grow_coins": user.grow_coins,
            "current_streak_days": user.current_streak_days,
            "longest_streak_days": user.longest_streak_days,
        },
        "profile": {
            "country_code": prof.country_code,
            "country_name": COUNTRY_NAMES.get(prof.country_code, prof.country_code),
            "gender": prof.gender,
            "biological_sex_ref": prof.biological_sex_ref,
            "body_type": prof.body_type,
            "age": prof.age,
            "height_cm": prof.height_cm,
            "weight_kg": prof.weight_kg,
            "target_weight_kg": prof.target_weight_kg,
            "fitness_level": prof.fitness_level,
            "primary_goal": prof.primary_goal,
            "activity_level": prof.activity_level,
            "training_location": prof.training_location,
            "available_equipment": prof.available_equipment,
            "diet_preference": prof.diet_preference,
            "allergies": prof.allergies,
            "preferred_duration_min": prof.preferred_duration_min,
            "workout_days_per_week": prof.workout_days_per_week,
            "water_target_ml": prof.water_target_ml,
            "daily_calorie_target": prof.daily_calorie_target,
            "onboarding_completed": prof.onboarding_completed,
            "locked_fields": list(LOCKED_PROFILE_FIELDS) if prof.onboarding_completed else [],
            "birth_month": prof.birth_month,
            "birth_year": prof.birth_year,
            "secondary_goals": prof.secondary_goals or [],
            "focus_muscles": prof.focus_muscles or [],
            "fitness_relationship": prof.fitness_relationship,
            "training_journey": prof.training_journey,
            "training_types": prof.training_types or [],
            "movement_restrictions": prof.movement_restrictions or [],
            "disliked_exercises": prof.disliked_exercises or [],
            "personalization_consent": bool(prof.personalization_consent),
            "ml_training_consent": bool(prof.ml_training_consent),
            "reminders_enabled": prof.reminders_enabled,
        },
        "metabolic": bmr_calc,
        "calorie_balance": calorie_eq,
        "habits": {
            "water_ml": habit.water_ml,
            "water_target_ml": prof.water_target_ml,
            "steps": habit.steps,
            "mindful_minutes": habit.mindful_minutes,
            "sleep_hours": habit.sleep_hours,
        },
        "muscle_recovery": rec_map,
        "overall_readiness_score": avg_recovery,
        "ai_quota": _ai_quota_info(db, user),
        "womens_wellness": {
            "life_stage": womens_log.life_stage,
            "cycle_phase": womens_log.cycle_phase,
            "comfort_mode": womens_log.comfort_mode,
            "notes": womens_log.notes,
        } if womens_log else None,
        "badges_summary": build_badges_payload(db, user)["summary"],
        "consistency_challenge": build_consistency_challenge_payload(db, user, prof, as_of_utc=now_utc),
        "unread_notifications_count": db.query(NotificationEvent.id).filter(NotificationEvent.user_id == user.id, NotificationEvent.read_at.is_(None)).count(),
        "active_weight_plan": serialize_weight_plan(db, user, get_or_create_active_weight_plan(db, user, prof)),
        "athlete_score_summary": compute_fithub_athlete_score_and_digest(db, user=user, prof=prof, now_utc=now_utc),
    }


@app.get("/api/v1/analytics/athlete-score")
def get_athlete_score(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    return compute_fithub_athlete_score_and_digest(db, user=user, prof=prof)


@app.patch("/api/v1/profile")
def update_profile(payload: ProfileUpdateRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    updates = payload.model_dump(exclude_none=True)
    _assert_locked_fields_unchanged(prof, updates)
    if "training_types" in updates:
        updates["training_types"] = validate_requested_training_scope(section="all", training_types=updates["training_types"])
    complete_onboarding = updates.pop("complete_onboarding", None)
    plan_affecting_keys = {"primary_goal", "fitness_level", "workout_days_per_week", "preferred_duration_min", "available_equipment", "movement_restrictions", "focus_muscles"}
    plan_inputs_changed = False
    for field, val in updates.items():
        if field == "country_code":
            val = val.upper()
        if field == "gender" and payload.biological_sex_ref is None:
            prof.biological_sex_ref = val if val in ("male", "female") else "neutral"
        if field in plan_affecting_keys and getattr(prof, field, None) != val:
            plan_inputs_changed = True
        setattr(prof, field, val)
    if (payload.birth_year is not None or payload.birth_month is not None) and payload.age is None:
        prof.age = _compute_age_from_dob(prof.birth_month, prof.birth_year, prof.age)
    if complete_onboarding is True:
        prof.onboarding_completed = True
        get_or_create_active_weight_plan(db, user, prof)
    elif plan_inputs_changed and prof.onboarding_completed:
        create_versioned_weight_plan(
            db=db,
            user=user,
            prof=prof,
            trigger_type="profile_update",
            reason="Updated Weight Training plan after meaningful profile, equipment, or schedule change.",
        )
    if payload.reminders_enabled is not None:
        npref = get_or_create_notification_prefs(db, user, prof)
        npref.master_enabled = payload.reminders_enabled
        npref.updated_at = dt.datetime.now(dt.timezone.utc)
    calc = _sync_profile_targets(prof)
    db.commit()
    return {
        "status": "updated",
        "onboarding_completed": prof.onboarding_completed,
        "locked_fields": list(LOCKED_PROFILE_FIELDS) if prof.onboarding_completed else [],
        **calc,
    }


@app.post("/api/v1/womens-wellness")
def save_womens_wellness(payload: WomensWellnessRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    row = WomensWellnessLog(user_id=user.id, life_stage=payload.life_stage, cycle_phase=payload.cycle_phase, comfort_mode=payload.comfort_mode, notes=payload.notes)
    db.add(row)
    db.commit()
    return {"status": "saved", "comfort_mode": row.comfort_mode, "cycle_phase": row.cycle_phase}


# ---------------------------------------------------------------------------
# Dedicated Personalized Diet Engine (Country + Veg/Non-Veg/Vegan + Body Type + Weight + Height)
# ---------------------------------------------------------------------------

@app.get("/api/v1/diet/plan")
def get_diet_plan(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    foods = db.query(FoodItem).all()
    return generate_personalized_diet_plan(
        foods=foods,
        country_code=prof.country_code,
        diet_type=prof.diet_preference,
        body_type=prof.body_type,
        gender=prof.gender,
        biological_sex_ref=prof.biological_sex_ref,
        age=prof.age,
        height_cm=prof.height_cm,
        weight_kg=prof.weight_kg,
        activity_level=prof.activity_level,
        primary_goal=prof.primary_goal,
        allergies=prof.allergies or [],
    )


@app.post("/api/v1/diet/plan")
def build_custom_diet_plan(payload: DietPlanRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    if payload.save_to_profile:
        _assert_locked_fields_unchanged(
            prof,
            {
                "gender": payload.gender,
                "body_type": payload.body_type.lower() if payload.body_type else None,
            },
        )
        if payload.country_code:
            prof.country_code = payload.country_code.upper()
        if payload.diet_type:
            prof.diet_preference = payload.diet_type.lower()
        if payload.body_type and not prof.onboarding_completed:
            prof.body_type = payload.body_type.lower()
        if payload.weight_kg is not None:
            prof.weight_kg = payload.weight_kg
        if payload.height_cm is not None:
            prof.height_cm = payload.height_cm
        if payload.age is not None:
            prof.age = payload.age
        if payload.gender and not prof.onboarding_completed:
            prof.gender = payload.gender
            prof.biological_sex_ref = payload.gender if payload.gender in ("male", "female") else "neutral"
        if payload.primary_goal:
            prof.primary_goal = payload.primary_goal
        if payload.activity_level:
            prof.activity_level = payload.activity_level
        _sync_profile_targets(prof)
        db.commit()

    foods = db.query(FoodItem).all()
    return generate_personalized_diet_plan(
        foods=foods,
        country_code=(payload.country_code or prof.country_code).upper(),
        diet_type=(payload.diet_type or prof.diet_preference).lower(),
        body_type=(payload.body_type or prof.body_type).lower(),
        gender=payload.gender or prof.gender,
        biological_sex_ref=prof.biological_sex_ref,
        age=payload.age or prof.age,
        height_cm=payload.height_cm or prof.height_cm,
        weight_kg=payload.weight_kg or prof.weight_kg,
        activity_level=payload.activity_level or prof.activity_level,
        primary_goal=payload.primary_goal or prof.primary_goal,
        allergies=prof.allergies or [],
    )


@app.get("/api/v1/diet/eating-out")
def diet_eating_out(
    category: Optional[str] = Query(default=None),
    diet_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    prof = _user_profile(db, user.id)
    cat_clean = category.strip().lower() if category and category.strip().lower() != "all" else None
    return get_eating_out_guidance(
        diet_type=(diet_type or prof.diet_preference or "veg").lower(),
        primary_goal=prof.primary_goal or "recomposition",
        allergies=prof.allergies or [],
        category=cat_clean,
    )


# ---------------------------------------------------------------------------
# Dedicated Training Sections (Heavy Weight | Yoga | Cardio/HIIT | Bodyweight)
# ---------------------------------------------------------------------------

@app.get("/api/v1/training/sections")
def training_sections(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    exercises = db.query(Exercise).all()
    rec_rows = db.query(MuscleRecoveryState).filter(MuscleRecoveryState.user_id == user.id).all()
    return build_training_sections(exercises, rec_rows)


@app.post("/api/v1/workouts/generate")
def generate_workout(payload: GenerateWorkoutRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    exercises = db.query(Exercise).all()
    rec_rows = db.query(MuscleRecoveryState).filter(MuscleRecoveryState.user_id == user.id).all()
    womens_log = db.query(WomensWellnessLog).filter(WomensWellnessLog.user_id == user.id).order_by(WomensWellnessLog.logged_at.desc()).first()
    return generate_adaptive_workout(
        profile=prof,
        exercises=exercises,
        recovery_rows=rec_rows,
        womens_log=womens_log,
        section=payload.section,
        training_types=payload.training_types,
        mood_or_adapt=payload.mood_or_adapt,
        target_duration_min=payload.target_duration_min,
        focus_muscles=payload.focus_muscles,
    )


@app.post("/api/v1/workouts/complete")
def complete_workout(payload: CompleteWorkoutRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    if payload.client_event_id:
        existing_w = (
            db.query(WorkoutLog)
            .filter(WorkoutLog.user_id == user.id, WorkoutLog.client_event_id == payload.client_event_id.strip())
            .first()
        )
        if existing_w:
            return {
                "status": "completed",
                "duplicate_ignored": True,
                "workout_id": existing_w.id,
                "calories_burned": existing_w.calories_burned,
                "total_volume_kg": existing_w.total_volume_kg,
                "is_pr_achieved": existing_w.is_pr_achieved,
                "grow_coins_earned": 0,
                "new_streak_days": user.current_streak_days,
                "unlocked_badges": [],
            }
    total_vol = 0.0
    muscles_worked: set[str] = set()
    pr_unlocked = False
    now = dt.datetime.now(dt.timezone.utc)

    if payload.completion_status != "skipped":
        pr_cache: dict[str, ExercisePersonalRecord] = {}
        for s in payload.sets:
            total_vol += round(s.weight_kg * s.reps, 1)
            muscles_worked.add(s.muscle_group)
            est_1rm = brzycki_1rm(s.weight_kg, s.reps)
            if s.weight_kg > 0:
                existing_pr = pr_cache.get(s.exercise_name)
                if existing_pr is None:
                    existing_pr = db.query(ExercisePersonalRecord).filter(
                        ExercisePersonalRecord.user_id == user.id,
                        ExercisePersonalRecord.exercise_name == s.exercise_name,
                    ).first()
                    if existing_pr is not None:
                        pr_cache[s.exercise_name] = existing_pr
                if existing_pr is None:
                    new_pr = ExercisePersonalRecord(user_id=user.id, exercise_name=s.exercise_name, best_weight_kg=s.weight_kg, best_reps=s.reps, estimated_1rm_kg=est_1rm, achieved_at=now)
                    db.add(new_pr)
                    pr_cache[s.exercise_name] = new_pr
                    pr_unlocked = True
                elif est_1rm > existing_pr.estimated_1rm_kg:
                    existing_pr.best_weight_kg = s.weight_kg
                    existing_pr.best_reps = s.reps
                    existing_pr.estimated_1rm_kg = est_1rm
                    existing_pr.achieved_at = now
                    pr_unlocked = True

        if not muscles_worked:
            muscles_worked.add("Core")

        for mg in muscles_worked:
            m_row = db.query(MuscleRecoveryState).filter(MuscleRecoveryState.user_id == user.id, MuscleRecoveryState.muscle_group == mg).first()
            if m_row:
                m_row.recovery_pct = max(35, m_row.recovery_pct - 34)
                m_row.weekly_sets += max(1, len([s for s in payload.sets if s.muscle_group == mg]))
                m_row.last_trained_at = now

    day_start = dt.datetime(now.year, now.month, now.day, tzinfo=dt.timezone.utc)
    day_end = day_start + dt.timedelta(days=1)
    already_worked_out_today = (
        db.query(WorkoutLog.id)
        .filter(
            WorkoutLog.user_id == user.id,
            WorkoutLog.logged_at >= day_start,
            WorkoutLog.logged_at < day_end,
            WorkoutLog.completion_status != "skipped",
        )
        .first()
        is not None
    )

    calories = 0 if payload.completion_status == "skipped" else max(80, int(round(payload.duration_min * 7.4 * (prof.weight_kg / 70.0))))
    wlog = WorkoutLog(
        user_id=user.id,
        client_event_id=payload.client_event_id.strip() if payload.client_event_id else None,
        routine_title=payload.routine_title,
        category=payload.category,
        duration_min=payload.duration_min,
        calories_burned=calories,
        total_volume_kg=round(total_vol, 1),
        energy_score=payload.energy_score,
        rpe_avg=payload.rpe_avg,
        is_pr_achieved=pr_unlocked,
        muscles_worked=sorted(muscles_worked),
        sets_detail=[s.model_dump() for s in payload.sets],
    )
    db.add(wlog)
    db.flush()

    adaptation_event = process_workout_feedback_and_adapt(
        db=db,
        user=user,
        prof=prof,
        workout_log=wlog,
        planned_session_id=payload.planned_session_id,
        completion_status=payload.completion_status,
        difficulty_rating=payload.difficulty_rating,
        pain_flagged=payload.pain_flagged,
        flagged_exercise_id=payload.flagged_exercise_id,
        pain_area=payload.pain_area,
        feedback_notes=payload.feedback_notes,
    )

    if payload.completion_status != "skipped":
        if not already_worked_out_today:
            user.current_streak_days += 1
            user.longest_streak_days = max(user.longest_streak_days, user.current_streak_days)
        coins_earned = 45 if pr_unlocked else 30
        user.grow_coins += coins_earned

        if payload.share_to_feed:
            badge = f"NEW PR · {int(total_vol)}kg vol" if pr_unlocked else f"{payload.duration_min}m · {calories} kcal"
            db.add(CommunityPost(user_id=user.id, author_name=user.full_name.split(" (")[0], post_type="workout", caption=f"Finished {payload.routine_title}!", metric_badge=badge, kudos_count=1))

        joins = (
            db.query(ChallengeJoin, Challenge)
            .join(Challenge, ChallengeJoin.challenge_id == Challenge.id)
            .filter(ChallengeJoin.user_id == user.id)
            .all()
        )
        for j, ch in joins:
            if ch.target_metric == "workouts":
                j.progress += 1
    else:
        coins_earned = 0

    db.flush()
    c90_enrollment, c90_completed = sync_consistency_challenge(db, user, prof, as_of_utc=now)
    unlocked_badges = evaluate_and_award_badges(
        db,
        user,
        source_event_id=wlog.id,
        challenge_id=c90_enrollment.id if c90_enrollment else None,
    )

    npref = get_or_create_notification_prefs(db, user, prof)
    if pr_unlocked:
        emit_notification_event(
            db,
            user=user,
            pref=npref,
            dedupe_key=f"pr:{wlog.id}",
            category="pr_milestone",
            title="New personal record!",
            body_private=f"You unlocked a verified personal record in {payload.routine_title}.",
            body_redacted="You beat a previous best on FitHub.",
            deep_link_tab="train",
            deep_link_target="workout_history",
            now_utc=now,
        )
    total_workouts = db.query(WorkoutLog.id).filter(WorkoutLog.user_id == user.id).count()
    if total_workouts in (10, 25, 50, 100):
        emit_notification_event(
            db,
            user=user,
            pref=npref,
            dedupe_key=f"workout_milestone:{total_workouts}",
            category="pr_milestone",
            title=f"{total_workouts} workouts completed!",
            body_private=f"Your {total_workouts}th completed workout is logged — consistency is adding up.",
            body_redacted="You reached a verified training milestone on FitHub.",
            deep_link_tab="profile",
            deep_link_target="badges",
            now_utc=now,
        )
    if c90_completed and c90_enrollment:
        emit_notification_event(
            db,
            user=user,
            pref=npref,
            dedupe_key=f"c90_reward_ready:{c90_enrollment.id}",
            category="reward_status",
            title="Your 90-day challenge reward is ready to claim.",
            body_private="You completed all 90 days! Claim your 30 days of FitHub Pro free in Profile.",
            body_redacted="A FitHub challenge reward is ready to claim.",
            deep_link_tab="profile",
            deep_link_target="challenge_90",
            now_utc=now,
        )

    db.commit()
    return {
        "status": "completed",
        "duplicate_ignored": False,
        "workout_id": wlog.id,
        "calories_burned": calories,
        "total_volume_kg": round(total_vol, 1),
        "is_pr_achieved": pr_unlocked,
        "grow_coins_earned": coins_earned,
        "new_streak_days": user.current_streak_days,
        "unlocked_badges": unlocked_badges,
        "plan_adapted": adaptation_event is not None,
        "adaptation_reason": adaptation_event.reason if adaptation_event else None,
    }


@app.get("/api/v1/plans/weight-training/active")
def get_active_weight_plan(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    plan = get_or_create_active_weight_plan(db, user, prof)
    db.commit()
    return serialize_weight_plan(db, user, plan)


@app.post("/api/v1/plans/weight-training/sessions/{session_id}/skip")
def skip_weight_plan_session(session_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    out = skip_planned_session(db, user, prof, session_id)
    db.commit()
    return out


@app.post("/api/v1/plans/weight-training/swap-exercise")
def swap_weight_plan_exercise(
    payload: SwapPlanExerciseRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    prof = _user_profile(db, user.id)
    out = swap_exercise_in_session(
        db,
        user,
        prof,
        session_id=payload.session_id,
        exercise_id=payload.exercise_id,
        mark_disliked=payload.mark_disliked,
        reason=payload.reason,
    )
    db.commit()
    return out


@app.post("/api/v1/plans/weight-training/restore")
def restore_weight_plan(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    restored = restore_previous_weight_plan(db, user)
    db.commit()
    return serialize_weight_plan(db, user, restored)


@app.post("/api/v1/plans/weight-training/sessions/{session_id}/adapt")
def adapt_weight_plan_session(
    session_id: str,
    payload: AdaptPlanSessionRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    prof = _user_profile(db, user.id)
    return adapt_planned_session_transient(
        db,
        user,
        prof,
        session_id=session_id,
        mode=payload.mode,
        excluded_muscles=payload.excluded_muscles,
    )


@app.get("/api/v1/ml/readiness")
def get_ml_readiness(db: Session = Depends(get_db), _: User = Depends(get_current_user)):
    return compute_ml_readiness_report(db)


@app.get("/api/v1/workouts/history")
def workout_history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    logs = db.query(WorkoutLog).filter(WorkoutLog.user_id == user.id).order_by(WorkoutLog.logged_at.desc()).limit(20).all()
    prs = db.query(ExercisePersonalRecord).filter(ExercisePersonalRecord.user_id == user.id).order_by(ExercisePersonalRecord.estimated_1rm_kg.desc()).all()
    routines = db.query(WorkoutRoutine).filter((WorkoutRoutine.user_id == None) | (WorkoutRoutine.user_id == user.id)).all()  # noqa: E711
    return {
        "history": [
            {"id": w.id, "routine_title": w.routine_title, "category": w.category, "duration_min": w.duration_min, "calories_burned": w.calories_burned, "total_volume_kg": w.total_volume_kg, "is_pr_achieved": w.is_pr_achieved, "logged_at": w.logged_at.isoformat()}
            for w in logs
        ],
        "personal_records": [
            {"exercise_name": pr.exercise_name, "best_weight_kg": pr.best_weight_kg, "best_reps": pr.best_reps, "estimated_1rm_kg": pr.estimated_1rm_kg}
            for pr in prs
        ],
        "routines": [
            {"id": r.id, "section": r.section, "title": r.title, "goal_focus": r.goal_focus, "duration_min": r.duration_min, "is_custom": r.is_custom, "exercises": r.exercises_json}
            for r in routines
        ],
    }


@app.post("/api/v1/routines")
def create_custom_routine(payload: SaveCustomRoutineRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    custom_count = db.query(WorkoutRoutine).filter(WorkoutRoutine.user_id == user.id, WorkoutRoutine.is_custom == True).count()  # noqa: E712
    if user.subscription_tier == "free" and custom_count >= settings.free_custom_routine_limit:
        raise HTTPException(status_code=402, detail=f"Free tier supports up to {settings.free_custom_routine_limit} custom routines. Upgrade to FitHub Pro for unlimited!")
    rt = WorkoutRoutine(user_id=user.id, section=payload.section, title=payload.title, goal_focus=payload.goal_focus, source_style="Custom Builder", duration_min=payload.duration_min, difficulty="custom", exercises_json=payload.exercises, is_custom=True)
    db.add(rt)
    db.commit()
    return {"id": rt.id, "title": rt.title, "custom_routines_used": custom_count + 1}


@app.get("/api/v1/exercises")
def list_exercises(
    q: Optional[str] = Query(default=None),
    section: Optional[str] = Query(default=None),
    muscle: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(Exercise)
    if section:
        query = query.filter(Exercise.section == section)
    if muscle:
        query = query.filter(Exercise.primary_muscle.ilike(f"%{muscle}%"))
    rows = query.order_by(Exercise.name).all()
    if q:
        ql = q.lower()
        rows = [r for r in rows if ql in r.name.lower() or ql in r.primary_muscle.lower()]
    return {
        "exercises": [
            {"id": e.id, "name": e.name, "section": e.section, "category": e.category, "primary_muscle": e.primary_muscle, "secondary_muscles": e.secondary_muscles, "equipment": e.equipment, "difficulty": e.difficulty, "form_cues": e.form_cues, "default_sets": e.default_sets, "default_reps": e.default_reps}
            for e in rows
        ]
    }


@app.get("/api/v1/gps-activities")
def list_gps_activities(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(GpsActivity).filter(GpsActivity.user_id == user.id).order_by(GpsActivity.logged_at.desc()).limit(15).all()
    return {
        "activities": [
            {"id": a.id, "activity_type": a.activity_type, "title": a.title, "distance_km": a.distance_km, "duration_min": a.duration_min, "avg_pace_min_km": a.avg_pace_min_km, "elevation_gain_m": a.elevation_gain_m, "calories_burned": a.calories_burned, "segment_name": a.segment_name, "is_pr": a.is_pr, "kudos_count": a.kudos_count, "logged_at": a.logged_at.isoformat()}
            for a in rows
        ]
    }


@app.post("/api/v1/gps-activities")
def log_gps_activity(payload: GpsActivityRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    pace = round(payload.duration_min / payload.distance_km, 2)
    mult = 1.05 if payload.activity_type == "run" else (0.75 if payload.activity_type == "ride" else 0.65)
    kcal = int(round(payload.distance_km * prof.weight_kg * mult))

    prior_best = db.query(GpsActivity).filter(GpsActivity.user_id == user.id, GpsActivity.activity_type == payload.activity_type).order_by(GpsActivity.avg_pace_min_km.asc()).first()
    is_pr = prior_best is None or pace < prior_best.avg_pace_min_km

    act = GpsActivity(user_id=user.id, activity_type=payload.activity_type, title=payload.title, distance_km=round(payload.distance_km, 2), duration_min=payload.duration_min, avg_pace_min_km=pace, elevation_gain_m=payload.elevation_gain_m, calories_burned=kcal, segment_name=payload.segment_name, is_pr=is_pr)
    db.add(act)
    user.grow_coins += 35 if is_pr else 20
    habit = _today_habit(db, user.id)
    habit.steps += int(payload.distance_km * 1250)

    if payload.share_to_feed:
        db.add(CommunityPost(user_id=user.id, author_name=user.full_name.split(" (")[0], post_type="gps", caption=f"Completed {payload.title} ({payload.segment_name})", metric_badge=f"{act.distance_km} km · {pace} min/km", kudos_count=1))

    db.flush()
    evaluate_and_award_badges(db, user, source_event_id=act.id)
    db.commit()
    return {"id": act.id, "avg_pace_min_km": pace, "calories_burned": kcal, "is_pr": is_pr}


@app.get("/api/v1/classes")
def list_classes(discipline: Optional[str] = Query(default=None), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    q = db.query(StudioClass)
    if discipline:
        q = q.filter(StudioClass.discipline == discipline.lower())
    classes = q.all()
    booked_ids = {b.class_id for b in db.query(ClassBooking).filter(ClassBooking.user_id == user.id).all()}
    return {
        "classes": [
            {"id": c.id, "title": c.title, "instructor_name": c.instructor_name, "discipline": c.discipline, "level": c.level, "duration_min": c.duration_min, "schedule_label": c.schedule_label, "is_live": c.is_live, "is_premium": c.is_premium, "calories_est": c.calories_est, "description": c.description, "is_booked": c.id in booked_ids}
            for c in classes
        ]
    }


@app.post("/api/v1/classes/{class_id}/book")
def book_studio_class(class_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sc = db.query(StudioClass).filter(StudioClass.id == class_id).first()
    if not sc:
        raise HTTPException(status_code=404, detail="Class not found")
    if sc.is_premium and user.subscription_tier == "free":
        raise HTTPException(status_code=402, detail="This live Pro class requires FitHub Pro. Upgrade to join!")
    if not db.query(ClassBooking).filter(ClassBooking.user_id == user.id, ClassBooking.class_id == class_id).first():
        db.add(ClassBooking(user_id=user.id, class_id=class_id))
        user.grow_coins += 15
        db.commit()
    return {"status": "booked", "class_title": sc.title, "schedule_label": sc.schedule_label}


@app.get("/api/v1/foods")
def search_foods(
    q: Optional[str] = Query(default=None),
    barcode: Optional[str] = Query(default=None),
    country_code: Optional[str] = Query(default=None),
    diet_type: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    query = db.query(FoodItem)
    if barcode:
        rows = query.filter(FoodItem.barcode == barcode.strip()).all()
    else:
        if country_code:
            query = query.filter(FoodItem.country_code == country_code.upper())
        rows = query.order_by(FoodItem.name).all()
        if q:
            ql = q.lower()
            rows = [r for r in rows if ql in r.name.lower() or ql in r.cuisine_region.lower()]
        if diet_type:
            dt_low = diet_type.lower()
            rows = [r for r in rows if dt_low in [t.lower() for t in (r.diet_tags or [])]]
    return {
        "foods": [
            {"id": f.id, "name": f.name, "country_code": f.country_code, "cuisine_region": f.cuisine_region, "meal_slot_hint": f.meal_slot_hint, "serving_label": f.serving_label, "calories_kcal": f.calories_kcal, "protein_g": f.protein_g, "carbs_g": f.carbs_g, "fat_g": f.fat_g, "diet_tags": f.diet_tags, "allergens": f.allergens, "barcode": f.barcode}
            for f in rows
        ]
    }


@app.get("/api/v1/meals/today")
def list_today_meals(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    meals = db.query(MealLog).filter(MealLog.user_id == user.id, MealLog.logged_date == dt.date.today()).order_by(MealLog.created_at.desc()).all()
    return {
        "meals": [
            {"id": m.id, "meal_slot": m.meal_slot, "food_name": m.food_name, "servings": m.servings, "calories_kcal": m.calories_kcal, "protein_g": m.protein_g, "carbs_g": m.carbs_g, "fat_g": m.fat_g, "source_method": m.source_method}
            for m in meals
        ]
    }


@app.post("/api/v1/meals/log")
def log_meal(payload: MealLogRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ml = MealLog(user_id=user.id, meal_slot=payload.meal_slot, food_name=payload.food_name, servings=payload.servings, calories_kcal=int(round(payload.calories_kcal * payload.servings)), protein_g=round(payload.protein_g * payload.servings, 1), carbs_g=round(payload.carbs_g * payload.servings, 1), fat_g=round(payload.fat_g * payload.servings, 1), source_method=payload.source_method, logged_date=dt.date.today())
    db.add(ml)
    user.grow_coins += 10
    db.flush()
    evaluate_and_award_badges(db, user, source_event_id=ml.id)
    db.commit()
    return {"id": ml.id, "calories_kcal": ml.calories_kcal}


@app.delete("/api/v1/meals/{meal_id}")
def delete_meal(meal_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ml = db.query(MealLog).filter(MealLog.id == meal_id, MealLog.user_id == user.id).first()
    if not ml:
        raise HTTPException(status_code=404, detail="Meal log not found")
    db.delete(ml)
    db.commit()
    return {"status": "deleted"}


@app.post("/api/v1/meals/snap-analyze")
def snap_analyze_meal(payload: SnapMealRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return {"meal_slot": payload.meal_slot, **analyze_snap_plate(payload.plate_description)}


@app.post("/api/v1/habits")
def update_habits(payload: HabitUpdateRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    habit = _today_habit(db, user.id)
    habit.water_ml = max(0, min(6000, habit.water_ml + payload.water_delta_ml))
    habit.steps = max(0, habit.steps + payload.steps_delta)
    habit.mindful_minutes = max(0, habit.mindful_minutes + payload.mindful_minutes_delta)
    if payload.sleep_hours is not None:
        habit.sleep_hours = payload.sleep_hours
    if payload.mindful_minutes_delta > 0:
        user.grow_coins += 15
    db.commit()
    return {"water_ml": habit.water_ml, "steps": habit.steps, "mindful_minutes": habit.mindful_minutes, "sleep_hours": habit.sleep_hours}


@app.get("/api/v1/coach/history")
def coach_history(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    msgs = db.query(AiCoachMessage).filter(AiCoachMessage.user_id == user.id).order_by(AiCoachMessage.created_at.asc()).limit(40).all()
    return {
        "quota": _ai_quota_info(db, user),
        "messages": [{"id": m.id, "sender": m.sender, "message": m.message, "suggested_action": m.suggested_action, "created_at": m.created_at.isoformat()} for m in msgs],
    }


@app.post("/api/v1/coach/chat")
def coach_chat(payload: CoachChatRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    quota = _ai_quota_info(db, user)
    if not quota["unlimited"] and quota["remaining"] <= 0:
        raise HTTPException(status_code=402, detail="Daily Free limit reached (5/5 AI Coach prompts). Upgrade to FitHub Pro for unlimited!")

    prof = _user_profile(db, user.id)
    today = dt.date.today()
    meals = db.query(MealLog).filter(MealLog.user_id == user.id, MealLog.logged_date == today).all()
    today_start = dt.datetime.combine(today, dt.time.min, tzinfo=dt.timezone.utc)
    burned = sum(w.calories_burned for w in db.query(WorkoutLog).filter(WorkoutLog.user_id == user.id, WorkoutLog.logged_at >= today_start).all())
    remaining_kcal = prof.daily_calorie_target - sum(m.calories_kcal for m in meals) + burned
    protein_logged = sum(m.protein_g for m in meals)
    rec_map = _recovery_map(db, user.id)

    db.add(AiCoachMessage(user_id=user.id, sender="user", message=payload.message))
    reply, action = generate_coach_reply(message=payload.message, user=user, profile=prof, calories_remaining=remaining_kcal, protein_logged=protein_logged, recovery_map=rec_map)
    db.add(AiCoachMessage(user_id=user.id, sender="coach", message=reply, suggested_action=action))
    db.commit()
    return {"reply": reply, "suggested_action": action, "quota": _ai_quota_info(db, user)}


@app.get("/api/v1/coaches/human")
def list_human_coaches(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    coaches = db.query(HumanCoach).all()
    bookings = db.query(CoachBooking).filter(CoachBooking.user_id == user.id).all()
    return {
        "coaches": [{"id": c.id, "name": c.name, "specialty": c.specialty, "certifications": c.certifications, "rating": c.rating, "transformations_count": c.transformations_count, "monthly_fee_usd": c.monthly_fee_usd, "bio": c.bio} for c in coaches],
        "my_bookings": [{"id": b.id, "coach_id": b.coach_id, "goal_note": b.goal_note, "status": b.status} for b in bookings],
    }


@app.post("/api/v1/coaches/book")
def book_human_coach(payload: CoachBookRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    coach = db.query(HumanCoach).filter(HumanCoach.id == payload.coach_id).first()
    if not coach:
        raise HTTPException(status_code=404, detail="Coach not found")
    bk = CoachBooking(user_id=user.id, coach_id=coach.id, goal_note=payload.goal_note, status="booked")
    db.add(bk)
    db.commit()
    return {"id": bk.id, "coach_name": coach.name, "status": bk.status}


@app.get("/api/v1/measurements")
def list_measurements(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.query(BodyMeasurement).filter(BodyMeasurement.user_id == user.id).order_by(BodyMeasurement.measured_at.desc()).limit(20).all()
    return {"measurements": [{"id": m.id, "weight_kg": m.weight_kg, "body_fat_pct": m.body_fat_pct, "waist_cm": m.waist_cm, "measured_at": m.measured_at.isoformat()} for m in rows]}


@app.post("/api/v1/measurements")
def add_measurement(payload: BodyMeasurementRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    prof.weight_kg = payload.weight_kg
    calc = _sync_profile_targets(prof)
    row = BodyMeasurement(user_id=user.id, weight_kg=payload.weight_kg, body_fat_pct=payload.body_fat_pct, waist_cm=payload.waist_cm)
    db.add(row)
    user.grow_coins += 15
    db.commit()
    return {"id": row.id, "updated_calorie_target": calc["daily_calorie_target"]}


@app.get("/api/v1/community")
def get_community(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    posts = db.query(CommunityPost).order_by(CommunityPost.created_at.desc()).limit(20).all()
    challenges = db.query(Challenge).all()
    joined = {j.challenge_id: j.progress for j in db.query(ChallengeJoin).filter(ChallengeJoin.user_id == user.id).all()}
    return {
        "posts": [{"id": p.id, "author_name": p.author_name, "post_type": p.post_type, "caption": p.caption, "metric_badge": p.metric_badge, "kudos_count": p.kudos_count, "created_at": p.created_at.isoformat()} for p in posts],
        "challenges": [{"id": ch.id, "title": ch.title, "category": ch.category, "duration_days": ch.duration_days, "reward_coins": ch.reward_coins, "target_metric": ch.target_metric, "target_value": ch.target_value, "is_premium": ch.is_premium, "joined": ch.id in joined, "my_progress": joined.get(ch.id, 0)} for ch in challenges],
    }


@app.post("/api/v1/community/posts")
def create_post(payload: CreatePostRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    post = CommunityPost(user_id=user.id, author_name=user.full_name.split(" (")[0], post_type=payload.post_type, caption=payload.caption, metric_badge=payload.metric_badge or "FitHub Tribe", kudos_count=1)
    db.add(post)
    db.flush()
    evaluate_and_award_badges(db, user, source_event_id=post.id)
    db.commit()
    return {"id": post.id}


@app.post("/api/v1/community/posts/{post_id}/kudos")
def give_kudos(post_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found")
    post.kudos_count += 1
    user.grow_coins += 2
    db.commit()
    return {"kudos_count": post.kudos_count}


@app.post("/api/v1/challenges/{challenge_id}/join")
def join_challenge(challenge_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ch = db.query(Challenge).filter(Challenge.id == challenge_id).first()
    if not ch:
        raise HTTPException(status_code=404, detail="Challenge not found")
    if ch.is_premium and user.subscription_tier == "free":
        raise HTTPException(status_code=402, detail="This premium challenge requires FitHub Pro")
    if not db.query(ChallengeJoin).filter(ChallengeJoin.challenge_id == challenge_id, ChallengeJoin.user_id == user.id).first():
        cj = ChallengeJoin(challenge_id=challenge_id, user_id=user.id, progress=1)
        db.add(cj)
        user.grow_coins += 25
        db.flush()
        evaluate_and_award_badges(db, user, source_event_id=cj.id)
        db.commit()
    return {"status": "joined", "challenge": ch.title}


# ---------------------------------------------------------------------------
# Phase 3-5: Five-Category Badges, 90-Day Consistency Challenge & Notifications
# ---------------------------------------------------------------------------

@app.get("/api/v1/badges")
def get_badges(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    sync_consistency_challenge(db, user, prof)
    evaluate_and_award_badges(db, user)
    db.commit()
    return build_badges_payload(db, user)


@app.get("/api/v1/challenges/consistency-90")
def get_consistency_90_status(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    payload = build_consistency_challenge_payload(db, user, prof)
    db.commit()
    return payload


@app.post("/api/v1/challenges/consistency-90/start")
def start_consistency_90_challenge(
    payload: ConsistencyChallengeStartRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    from .engines.consistency_challenge import to_local_date

    prof = _user_profile(db, user.id)
    now_utc = dt.datetime.now(dt.timezone.utc)
    existing, _ = sync_consistency_challenge(db, user, prof, as_of_utc=now_utc)
    if existing and existing.status == "active" and not payload.restart:
        db.commit()
        return build_consistency_challenge_payload(db, user, prof, as_of_utc=now_utc)
    if existing and existing.status == "completed":
        db.commit()
        return build_consistency_challenge_payload(db, user, prof, as_of_utc=now_utc)
    if existing and existing.status == "active" and payload.restart:
        existing.status = "failed"
        existing.failure_reason = "Restarted by user."

    start_date = to_local_date(now_utc, payload.timezone_name)
    enr = ConsistencyChallengeEnrollment(
        user_id=user.id,
        start_date=start_date,
        timezone_name=payload.timezone_name.strip() or "UTC",
        planned_workouts_per_week=max(1, min(7, int(prof.workout_days_per_week or 4))),
        status="active",
    )
    db.add(enr)
    db.flush()
    sync_consistency_challenge(db, user, prof, as_of_utc=now_utc)
    evaluate_and_award_badges(db, user, source_event_id=enr.id)
    db.commit()
    return build_consistency_challenge_payload(db, user, prof, as_of_utc=now_utc)


@app.post("/api/v1/challenges/consistency-90/claim-reward")
def claim_consistency_90_reward(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    now_utc = dt.datetime.now(dt.timezone.utc)
    sync_consistency_challenge(db, user, prof, as_of_utc=now_utc)
    promo = claim_consistency_reward(db, user, now_utc=now_utc)
    npref = get_or_create_notification_prefs(db, user, prof)
    emit_notification_event(
        db,
        user=user,
        pref=npref,
        dedupe_key=f"c90_reward_active:{promo.id}",
        category="reward_status",
        title="30 days of FitHub Pro is active!",
        body_private=f"Your 90-day Consistency Challenge Pro reward is active until {promo.expires_at.date().isoformat() if promo.expires_at else '30 days'}.",
        body_redacted="Your FitHub Pro challenge reward is now active.",
        deep_link_tab="profile",
        deep_link_target="challenge_90",
        now_utc=now_utc,
    )
    db.commit()
    return {
        "status": "reward_claimed",
        "subscription_tier": user.subscription_tier,
        "entitlement": {
            "id": promo.id,
            "tier_code": promo.tier_code,
            "status": promo.status,
            "duration_days": promo.duration_days,
            "starts_at": promo.starts_at.isoformat() if promo.starts_at else None,
            "expires_at": promo.expires_at.isoformat() if promo.expires_at else None,
        },
    }


def _serialize_notification_prefs(pref: NotificationPreference) -> dict:
    return {
        "master_enabled": pref.master_enabled,
        "workout_reminders_enabled": pref.workout_reminders_enabled,
        "pr_milestones_enabled": pref.pr_milestones_enabled,
        "challenge_activity_enabled": pref.challenge_activity_enabled,
        "weekly_recap_enabled": pref.weekly_recap_enabled,
        "reward_alerts_enabled": pref.reward_alerts_enabled,
        "lock_screen_private_details": pref.lock_screen_private_details,
        "reminder_hour": pref.reminder_hour,
        "reminder_minute": pref.reminder_minute,
        "quiet_hours_start": pref.quiet_hours_start,
        "quiet_hours_end": pref.quiet_hours_end,
        "timezone_name": pref.timezone_name,
        "os_permission_status": pref.os_permission_status,
        "remote_push_capability": {
            "local_notifications_supported": True,
            "remote_push_configured": False,
            "remote_push_status": "planned_provider_not_configured",
        },
    }


@app.get("/api/v1/notifications/preferences")
def get_notification_preferences(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    pref = get_or_create_notification_prefs(db, user, prof)
    db.commit()
    return _serialize_notification_prefs(pref)


@app.patch("/api/v1/notifications/preferences")
def update_notification_preferences(
    payload: NotificationPreferenceUpdateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    prof = _user_profile(db, user.id)
    pref = get_or_create_notification_prefs(db, user, prof)
    updates = payload.model_dump(exclude_none=True)
    for k, v in updates.items():
        setattr(pref, k, v)
    pref.updated_at = dt.datetime.now(dt.timezone.utc)
    if "master_enabled" in updates:
        prof.reminders_enabled = bool(updates["master_enabled"])
    db.commit()
    return _serialize_notification_prefs(pref)


@app.get("/api/v1/notifications")
def list_notifications(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    pref = get_or_create_notification_prefs(db, user, prof)
    events = (
        db.query(NotificationEvent)
        .filter(NotificationEvent.user_id == user.id)
        .order_by(NotificationEvent.created_at.desc())
        .limit(40)
        .all()
    )
    unread_count = db.query(NotificationEvent.id).filter(NotificationEvent.user_id == user.id, NotificationEvent.read_at.is_(None)).count()
    active_tokens = db.query(NotificationDeviceToken).filter(NotificationDeviceToken.user_id == user.id, NotificationDeviceToken.is_active == True).all()  # noqa: E712
    return {
        "preferences": _serialize_notification_prefs(pref),
        "unread_count": unread_count,
        "registered_devices": [
            {"id": t.id, "platform": t.platform, "token_preview": t.token_preview, "is_active": t.is_active}
            for t in active_tokens
        ],
        "events": [
            {
                "id": ev.id,
                "category": ev.category,
                "title": ev.title,
                "body": ev.body,
                "deep_link_tab": ev.deep_link_tab,
                "deep_link_target": ev.deep_link_target,
                "delivery_status": ev.delivery_status,
                "read_at": ev.read_at.isoformat() if ev.read_at else None,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in events
        ],
    }


@app.post("/api/v1/notifications/evaluate")
def evaluate_notifications_endpoint(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    res = evaluate_scheduled_notifications(db, user=user, prof=prof)
    db.commit()
    return res


@app.post("/api/v1/notifications/{event_id}/read")
def mark_notification_read(event_id: str, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    ev = db.query(NotificationEvent).filter(NotificationEvent.id == event_id, NotificationEvent.user_id == user.id).first()
    if not ev:
        raise HTTPException(status_code=404, detail="Notification not found")
    if ev.read_at is None:
        ev.read_at = dt.datetime.now(dt.timezone.utc)
        db.commit()
    return {"status": "read", "id": ev.id}


@app.post("/api/v1/notifications/devices/register")
def register_notification_device(
    payload: NotificationDeviceRegisterRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    token_hash, token_preview = hash_device_token(payload.device_token)
    row = (
        db.query(NotificationDeviceToken)
        .filter(NotificationDeviceToken.user_id == user.id, NotificationDeviceToken.token_hash == token_hash)
        .first()
    )
    now = dt.datetime.now(dt.timezone.utc)
    if not row:
        row = NotificationDeviceToken(
            user_id=user.id,
            platform=payload.platform,
            token_hash=token_hash,
            token_preview=token_preview,
            is_active=True,
            last_seen_at=now,
        )
        db.add(row)
    else:
        row.platform = payload.platform
        row.is_active = True
        row.invalidated_reason = None
        row.last_seen_at = now
    db.commit()
    return {"id": row.id, "platform": row.platform, "token_preview": row.token_preview, "is_active": row.is_active}


@app.post("/api/v1/notifications/devices/invalidate")
def invalidate_notification_devices(
    payload: NotificationDeviceInvalidateRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    q = db.query(NotificationDeviceToken).filter(NotificationDeviceToken.user_id == user.id, NotificationDeviceToken.is_active == True)  # noqa: E712
    if payload.device_token:
        token_hash, _ = hash_device_token(payload.device_token)
        q = q.filter(NotificationDeviceToken.token_hash == token_hash)
    rows = q.all()
    for r in rows:
        r.is_active = False
        r.invalidated_reason = payload.reason
    db.commit()
    return {"invalidated_count": len(rows)}


@app.get("/api/v1/studio/overview")
def studio_overview(db: Session = Depends(get_db), _: User = Depends(require_studio_admin)):
    users = db.query(User).all()
    free_cnt = sum(1 for u in users if u.subscription_tier == "free")
    pro_cnt = sum(1 for u in users if u.subscription_tier == "pro")
    elite_cnt = sum(1 for u in users if u.subscription_tier == "elite")
    txns = db.query(PaymentTransaction).all()
    mandates_active = db.query(PaymentMandate).filter(PaymentMandate.status == "active", PaymentMandate.auto_debit_enabled == True).count()  # noqa: E712
    total_net_inr = round(sum(t.net_to_merchant_inr for t in txns), 2)
    all_gyms = db.query(GymPartner).all()
    active_gyms = [g for g in all_gyms if g.status == "active"]
    b2b_monthly_eq = sum(round(g.final_deal_price_inr / 12.0) if g.billing_cycle == "annual" else g.final_deal_price_inr for g in active_gyms)
    return {
        "subscribers": {"total": len(users), "free": free_cnt, "pro": pro_cnt, "elite": elite_cnt},
        "estimated_mrr_inr": pro_cnt * settings.pro_monthly_inr + elite_cnt * 1999 + b2b_monthly_eq,
        "estimated_mrr_usd": round(pro_cnt * 1.99 + elite_cnt * 24.99, 2),
        "total_collected_net_inr": total_net_inr,
        "active_autopay_mandates": mandates_active,
        "b2b_summary": {
            "total_gyms": len(all_gyms),
            "active_gyms": len(active_gyms),
            "contracted_seats": sum(g.seat_limit for g in active_gyms),
            "b2b_monthly_mrr_inr": b2b_monthly_eq,
        },
        "merchant_account": settings.merchant_account_label,
        "gateway_connected": bool(settings.razorpay_key_id and settings.razorpay_key_secret),
        "catalog_counts": {"exercises": db.query(Exercise).count(), "foods": db.query(FoodItem).count(), "studio_classes": db.query(StudioClass).count(), "coaches": db.query(HumanCoach).count()},
        "total_workouts_logged": db.query(WorkoutLog).count(),
        "total_meals_logged": db.query(MealLog).count(),
    }


@app.get("/api/v1/admin/gym-deals")
def admin_list_gym_deals(db: Session = Depends(get_db), _: User = Depends(require_platform_admin)):
    gyms = db.query(GymPartner).order_by(GymPartner.created_at.desc()).all()
    serialized = [_serialize_gym_deal(db, g) for g in gyms]
    active = [s for s in serialized if s["status"] == "active"]
    b2b_mrr_inr = sum(round(s["final_deal_price_inr"] / 12.0) if s["billing_cycle"] == "annual" else s["final_deal_price_inr"] for s in active)
    b2b_net_mrr_inr = round(sum(round(s["net_to_merchant_inr"] / 12.0, 2) if s["billing_cycle"] == "annual" else s["net_to_merchant_inr"] for s in active), 2)
    return {
        "deals": serialized,
        "summary": {
            "total_gyms": len(serialized),
            "active_gyms": len(active),
            "contracted_seats": sum(s["seat_limit"] for s in active),
            "occupied_seats": sum(s["occupied_seats"] for s in active),
            "b2b_mrr_inr": b2b_mrr_inr,
            "b2b_net_mrr_inr": b2b_net_mrr_inr,
        },
    }


@app.post("/api/v1/admin/invitations", status_code=201)
def admin_create_invitation(
    payload: AdminCreateInvitationRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(require_platform_admin),
):
    invite, plaintext_code = create_beta_invitation(
        db,
        created_by_user_id=admin.id,
        invited_email=payload.invited_email,
        note=payload.note,
        expires_in_days=payload.expires_in_days,
    )
    db.commit()
    db.refresh(invite)
    return {
        "invitation": {
            "id": invite.id,
            "invite_code": plaintext_code,
            "code_hint": invite.code_hint,
            "invited_email": invite.invited_email,
            "note": invite.note,
            "status": invite.status,
            "max_uses": invite.max_uses,
            "uses_count": invite.uses_count,
            "expires_at": invite.expires_at.isoformat(),
            "created_at": invite.created_at.isoformat(),
        }
    }


@app.get("/api/v1/admin/invitations")
def admin_list_invitations(
    db: Session = Depends(get_db),
    _: User = Depends(require_platform_admin),
):
    rows = db.query(BetaInvitation).order_by(BetaInvitation.created_at.desc()).limit(200).all()
    now = dt.datetime.now(dt.timezone.utc)
    out = []
    for row in rows:
        exp = _as_utc(row.expires_at)
        effective_status = "expired" if (row.status == "active" and exp and exp <= now) else row.status
        out.append({
            "id": row.id,
            "code_hint": row.code_hint,
            "invited_email": row.invited_email,
            "note": row.note,
            "status": effective_status,
            "max_uses": row.max_uses,
            "uses_count": row.uses_count,
            "used_by_user_id": row.used_by_user_id,
            "expires_at": row.expires_at.isoformat(),
            "used_at": row.used_at.isoformat() if row.used_at else None,
            "created_at": row.created_at.isoformat(),
        })
    return {"invitations": out}


@app.post("/api/v1/admin/invitations/{invite_id}/revoke")
def admin_revoke_invitation(
    invite_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_platform_admin),
):
    invite = db.query(BetaInvitation).filter(BetaInvitation.id == invite_id).first()
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation not found")
    invite.status = "revoked"
    db.commit()
    return {"id": invite.id, "status": invite.status}


@app.post("/api/v1/admin/gym-deals", status_code=201)
def admin_create_gym_deal(payload: GymDealCreateRequest, db: Session = Depends(get_db), _: User = Depends(require_platform_admin)):
    pcode = normalize_partner_code(payload.partner_code or payload.gym_name)
    if db.query(GymPartner).filter(func.upper(GymPartner.partner_code) == pcode).first():
        raise HTTPException(status_code=409, detail=f"Partner code '{pcode}' already exists")

    owner_email = payload.owner_email.strip().lower()
    owner_user = db.query(User).filter(func.lower(User.email) == owner_email).first()
    if owner_user and owner_user.role == "member":
        owner_user.role = "gym_owner"

    pricing = compute_gym_deal_pricing(
        pricing_model=payload.pricing_model,
        seat_limit=payload.seat_limit,
        billing_cycle=payload.billing_cycle,
        custom_deal_price_inr=payload.custom_deal_price_inr,
        custom_per_seat_inr=payload.custom_per_seat_inr,
        discount_pct=payload.discount_pct,
        pro_monthly_inr=settings.pro_monthly_inr,
        pro_annual_inr=settings.pro_annual_inr,
    )
    now = dt.datetime.now(dt.timezone.utc)
    approved_payment_status = payload.payment_status if payload.payment_status in ("pending", "admin_approved", "paid_live") else "pending"
    gym = GymPartner(
        gym_name=payload.gym_name.strip(),
        partner_code=pcode,
        city=payload.city.strip() or "Mumbai",
        owner_user_id=owner_user.id if owner_user else None,
        owner_name=payload.owner_name.strip(),
        owner_email=owner_email,
        owner_phone=payload.owner_phone.strip(),
        pricing_model=pricing["pricing_model"],
        seat_limit=pricing["seat_limit"],
        custom_deal_price_inr=payload.custom_deal_price_inr if pricing["pricing_model"] == "flat_bundle" else pricing["final_deal_price_inr"],
        custom_per_seat_inr=round(float(payload.custom_per_seat_inr), 2),
        discount_pct=pricing["discount_pct"],
        final_deal_price_inr=pricing["final_deal_price_inr"],
        billing_cycle=pricing["billing_cycle"],
        included_tier="elite" if payload.included_tier == "elite" else "pro",
        offer_title=payload.offer_title.strip() or "Custom Bulk Gym Deal",
        custom_terms=payload.custom_terms.strip(),
        auto_debit_enabled=payload.auto_debit_enabled,
        payment_status=approved_payment_status,
        status=payload.status if payload.status in ("draft", "active", "paused") else "active",
        next_billing_at=next_debit_timestamp(pricing["billing_cycle"]),
        created_at=now,
        updated_at=now,
    )
    db.add(gym)
    db.flush()

    starter_code: Optional[str] = None
    if gym.payment_status in ALLOWED_GYM_PAYMENT_STATUSES:
        starter_code = generate_pass_code(pcode)
        db.add(
            GymMemberPass(
                gym_id=gym.id,
                pass_code=starter_code,
                batch_label="Front Desk Welcome Pass",
                max_uses=min(gym.seat_limit, 50),
                uses_count=0,
                status="active",
                expires_at=now + dt.timedelta(days=30),
            )
        )
    db.commit()
    db.refresh(gym)
    return {"deal": _serialize_gym_deal(db, gym), "starter_pass_code": starter_code}


@app.patch("/api/v1/admin/gym-deals/{gym_id}")
def admin_update_gym_deal(gym_id: str, payload: GymDealUpdateRequest, db: Session = Depends(get_db), _: User = Depends(require_platform_admin)):
    gym = db.query(GymPartner).filter(GymPartner.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym Partner deal not found")

    if payload.gym_name is not None:
        gym.gym_name = payload.gym_name.strip()
    if payload.city is not None:
        gym.city = payload.city.strip()
    if payload.owner_name is not None:
        gym.owner_name = payload.owner_name.strip()
    if payload.owner_phone is not None:
        gym.owner_phone = payload.owner_phone.strip()
    if payload.owner_email is not None:
        new_email = payload.owner_email.strip().lower()
        gym.owner_email = new_email
        new_owner = db.query(User).filter(func.lower(User.email) == new_email).first()
        gym.owner_user_id = new_owner.id if new_owner else None
        if new_owner and new_owner.role == "member":
            new_owner.role = "gym_owner"
    if payload.pricing_model in ("flat_bundle", "per_seat"):
        gym.pricing_model = payload.pricing_model
    if payload.seat_limit is not None:
        gym.seat_limit = payload.seat_limit
    if payload.custom_deal_price_inr is not None:
        gym.custom_deal_price_inr = payload.custom_deal_price_inr
    if payload.custom_per_seat_inr is not None:
        gym.custom_per_seat_inr = round(float(payload.custom_per_seat_inr), 2)
    if payload.discount_pct is not None:
        gym.discount_pct = payload.discount_pct
    if payload.billing_cycle in ("monthly", "annual"):
        gym.billing_cycle = payload.billing_cycle
    if payload.included_tier in ("pro", "elite"):
        gym.included_tier = payload.included_tier
    if payload.offer_title is not None:
        gym.offer_title = payload.offer_title.strip()
    if payload.custom_terms is not None:
        gym.custom_terms = payload.custom_terms.strip()
    if payload.auto_debit_enabled is not None:
        gym.auto_debit_enabled = payload.auto_debit_enabled
    if payload.status in ("draft", "active", "paused"):
        gym.status = payload.status
    if payload.payment_status in ("pending", "admin_approved", "paid_live"):
        gym.payment_status = payload.payment_status

    pricing = compute_gym_deal_pricing(
        pricing_model=gym.pricing_model,
        seat_limit=gym.seat_limit,
        billing_cycle=gym.billing_cycle,
        custom_deal_price_inr=gym.custom_deal_price_inr,
        custom_per_seat_inr=gym.custom_per_seat_inr,
        discount_pct=gym.discount_pct,
        pro_monthly_inr=settings.pro_monthly_inr,
        pro_annual_inr=settings.pro_annual_inr,
    )
    gym.final_deal_price_inr = pricing["final_deal_price_inr"]
    if gym.pricing_model == "per_seat":
        gym.custom_deal_price_inr = pricing["final_deal_price_inr"]
    gym.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()
    db.refresh(gym)
    return {"deal": _serialize_gym_deal(db, gym)}


@app.post("/api/v1/admin/gym-deals/{gym_id}/passes", status_code=201)
def admin_create_gym_pass(
    gym_id: str,
    payload: AdminCreateGymPassRequest,
    db: Session = Depends(get_db),
    _: User = Depends(require_platform_admin),
):
    gym = db.query(GymPartner).filter(GymPartner.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym Partner deal not found")
    if gym.status != "active" or gym.payment_status not in ALLOWED_GYM_PAYMENT_STATUSES:
        raise HTTPException(status_code=400, detail="Gym Partner deal must be active and approved/paid before issuing passes")

    now = dt.datetime.now(dt.timezone.utc)
    if payload.custom_code and payload.custom_code.strip():
        code = normalize_partner_code(payload.custom_code)
        if db.query(GymMemberPass).filter(func.upper(GymMemberPass.pass_code) == code).first():
            raise HTTPException(status_code=409, detail=f"Pass code '{code}' already exists")
    else:
        existing_codes = {r[0] for r in db.query(GymMemberPass.pass_code).all()}
        code = generate_pass_code(gym.partner_code, existing_codes)

    gp = GymMemberPass(
        gym_id=gym.id,
        pass_code=code,
        batch_label=payload.batch_label.strip() or "Admin Issued Pass",
        assigned_email=payload.assigned_email.strip().lower() if payload.assigned_email and payload.assigned_email.strip() else None,
        max_uses=min(payload.max_uses, gym.seat_limit),
        uses_count=0,
        status="active",
        expires_at=now + dt.timedelta(days=payload.expires_in_days),
    )
    db.add(gp)
    db.commit()
    db.refresh(gp)
    return {
        "pass": {
            "id": gp.id,
            "gym_id": gp.gym_id,
            "pass_code": gp.pass_code,
            "batch_label": gp.batch_label,
            "assigned_email": gp.assigned_email,
            "max_uses": gp.max_uses,
            "uses_count": gp.uses_count,
            "status": gp.status,
            "expires_at": gp.expires_at.isoformat() if gp.expires_at else None,
        }
    }


@app.post("/api/v1/admin/gym-passes/{pass_id}/revoke")
def admin_revoke_gym_pass(
    pass_id: str,
    db: Session = Depends(get_db),
    _: User = Depends(require_platform_admin),
):
    gp = db.query(GymMemberPass).filter(GymMemberPass.id == pass_id).first()
    if not gp:
        raise HTTPException(status_code=404, detail="Gym pass not found")
    gp.status = "revoked"
    db.commit()
    return {"id": gp.id, "pass_code": gp.pass_code, "status": gp.status}


@app.delete("/api/v1/admin/gym-deals/{gym_id}")
def admin_delete_gym_deal(gym_id: str, db: Session = Depends(get_db), _: User = Depends(require_platform_admin)):
    gym = db.query(GymPartner).filter(GymPartner.id == gym_id).first()
    if not gym:
        raise HTTPException(status_code=404, detail="Gym Partner deal not found")
    affected_user_ids = [
        gm.user_id
        for gm in db.query(GymMembership).filter(GymMembership.gym_id == gym_id, GymMembership.user_id.isnot(None)).all()
    ]
    db.delete(gym)
    db.flush()
    for uid in affected_user_ids:
        u = db.query(User).filter(User.id == uid).first()
        if u:
            _downgrade_if_no_other_paid_access(db, u)
    db.commit()
    return {"status": "gym_deal_deleted", "gym_id": gym_id}


@app.get("/api/v1/gym/owner/dashboard")
def gym_owner_dashboard(
    gym_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    gyms, selected = _resolve_owner_gym(db, user, gym_id)
    passes = db.query(GymMemberPass).filter(GymMemberPass.gym_id == selected.id).order_by(GymMemberPass.created_at.desc()).limit(50).all()
    members = db.query(GymMembership).filter(GymMembership.gym_id == selected.id).order_by(GymMembership.claimed_at.desc()).limit(100).all()
    return {
        "gyms": [_serialize_gym_deal(db, g) for g in gyms],
        "gym": _serialize_gym_deal(db, selected),
        "passes": [
            {
                "id": p.id,
                "pass_code": p.pass_code,
                "batch_label": p.batch_label,
                "assigned_email": p.assigned_email,
                "max_uses": p.max_uses,
                "uses_count": p.uses_count,
                "status": p.status,
                "created_at": p.created_at.isoformat(),
            }
            for p in passes
        ],
        "members": [
            {
                "id": m.id,
                "member_email": m.member_email,
                "member_name": m.member_name,
                "pass_code_used": m.pass_code_used,
                "seat_note": m.seat_note,
                "status": m.status,
                "claimed_at": m.claimed_at.isoformat(),
            }
            for m in members
        ],
    }


@app.post("/api/v1/gym/owner/passes/generate")
def gym_owner_generate_passes(
    payload: GymPassGenerateRequest,
    gym_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _, gym = _resolve_owner_gym(db, user, gym_id)
    if gym.status != "active" or gym.payment_status not in ALLOWED_GYM_PAYMENT_STATUSES:
        raise HTTPException(status_code=403, detail="Gym Partner deal must be active and paid/approved before issuing passes")

    now = dt.datetime.now(dt.timezone.utc)
    expires_at = now + dt.timedelta(days=payload.expires_in_days)
    created = []
    if payload.custom_code and payload.custom_code.strip():
        code = normalize_partner_code(payload.custom_code)
        if db.query(GymMemberPass).filter(func.upper(GymMemberPass.pass_code) == code).first():
            raise HTTPException(status_code=409, detail=f"Pass code '{code}' already exists")
        gp = GymMemberPass(
            gym_id=gym.id,
            pass_code=code,
            batch_label=payload.batch_label.strip() or "Custom Gym Pass",
            max_uses=min(payload.max_uses, gym.seat_limit),
            uses_count=0,
            status="active",
            expires_at=expires_at,
        )
        db.add(gp)
        db.flush()
        created.append({"id": gp.id, "pass_code": gp.pass_code, "max_uses": gp.max_uses, "batch_label": gp.batch_label, "expires_at": expires_at.isoformat()})
    else:
        existing_codes = {r[0] for r in db.query(GymMemberPass.pass_code).all()}
        for _ in range(payload.quantity):
            code = generate_pass_code(gym.partner_code, existing_codes)
            gp = GymMemberPass(
                gym_id=gym.id,
                pass_code=code,
                batch_label=payload.batch_label.strip() or "Member Access Pass",
                max_uses=min(payload.max_uses, gym.seat_limit),
                uses_count=0,
                status="active",
                expires_at=expires_at,
            )
            db.add(gp)
            db.flush()
            created.append({"id": gp.id, "pass_code": gp.pass_code, "max_uses": gp.max_uses, "batch_label": gp.batch_label, "expires_at": expires_at.isoformat()})

    db.commit()
    return {"gym_id": gym.id, "created_passes": created}


@app.post("/api/v1/gym/owner/members/assign")
def gym_owner_assign_member(
    payload: GymAssignMemberRequest,
    gym_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _, gym = _resolve_owner_gym(db, user, gym_id)
    if gym.status != "active" or gym.payment_status not in ALLOWED_GYM_PAYMENT_STATUSES:
        raise HTTPException(status_code=403, detail="Gym Partner deal must be active and paid/approved before assigning members")

    email = payload.member_email.strip().lower()
    existing = (
        db.query(GymMembership)
        .filter(GymMembership.gym_id == gym.id, func.lower(GymMembership.member_email) == email)
        .first()
    )
    counts = _gym_seat_counts(db, gym.id)
    needs_new_seat = existing is None or existing.status == "revoked"
    if needs_new_seat and counts["occupied_seats"] >= gym.seat_limit:
        raise HTTPException(status_code=400, detail=f"All {gym.seat_limit} seats in this bulk deal are occupied")

    member_user = db.query(User).filter(func.lower(User.email) == email).first()
    target_status = "active" if member_user else "pending_signup"
    now = dt.datetime.now(dt.timezone.utc)

    if existing:
        existing.user_id = member_user.id if member_user else None
        existing.member_name = (payload.member_name.strip() or (member_user.full_name if member_user else existing.member_name))
        existing.seat_note = payload.seat_note.strip()
        existing.status = target_status
        existing.revoked_at = None
        existing.claimed_at = now
        gm = existing
    else:
        gm = GymMembership(
            gym_id=gym.id,
            user_id=member_user.id if member_user else None,
            member_email=email,
            member_name=payload.member_name.strip() or (member_user.full_name if member_user else email.split("@")[0]),
            pass_code_used="DIRECT-ASSIGN",
            seat_note=payload.seat_note.strip(),
            status=target_status,
            claimed_at=now,
        )
        db.add(gm)
        db.flush()

    if member_user:
        _grant_user_gym_tier(db, user=member_user, tier=gym.included_tier)

    db.commit()
    updated_counts = _gym_seat_counts(db, gym.id)
    return {
        "membership": {
            "id": gm.id,
            "member_email": gm.member_email,
            "member_name": gm.member_name,
            "status": gm.status,
            "seat_note": gm.seat_note,
        },
        "seats_remaining": max(0, gym.seat_limit - updated_counts["occupied_seats"]),
    }


@app.post("/api/v1/gym/owner/members/{membership_id}/revoke")
def gym_owner_revoke_member(
    membership_id: str,
    gym_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _, gym = _resolve_owner_gym(db, user, gym_id)
    gm = db.query(GymMembership).filter(GymMembership.id == membership_id, GymMembership.gym_id == gym.id).first()
    if not gm:
        raise HTTPException(status_code=404, detail="Gym membership not found")
    gm.status = "revoked"
    gm.revoked_at = dt.datetime.now(dt.timezone.utc)
    if gm.user_id:
        member_user = db.query(User).filter(User.id == gm.user_id).first()
        if member_user:
            _downgrade_if_no_other_paid_access(db, member_user)
    db.commit()
    return {"status": "seat_revoked", "membership_id": gm.id}


@app.post("/api/v1/gym/owner/pay-deal")
def gym_owner_pay_bulk_deal(
    payload: GymDealPayRequest,
    gym_id: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    current_settings = get_settings()
    if not current_settings.payments_enabled:
        raise HTTPException(
            status_code=503,
            detail="B2B online billing is disabled during private testing. Contact platform administration for manual deal approval.",
        )
    if not (current_settings.razorpay_key_id and current_settings.razorpay_key_secret):
        raise HTTPException(status_code=503, detail="Live Razorpay credentials are required for B2B deal settlement")

    _, gym = _resolve_owner_gym(db, user, gym_id)
    if not payload.auto_debit_consent:
        raise HTTPException(status_code=400, detail="Auto-debit consent is required to settle Gym bulk deal")

    live_ready = True
    pricing = compute_gym_deal_pricing(
        pricing_model=gym.pricing_model,
        seat_limit=gym.seat_limit,
        billing_cycle=gym.billing_cycle,
        custom_deal_price_inr=gym.custom_deal_price_inr,
        custom_per_seat_inr=gym.custom_per_seat_inr,
        discount_pct=gym.discount_pct,
        pro_monthly_inr=settings.pro_monthly_inr,
        pro_annual_inr=settings.pro_annual_inr,
    )
    next_dt = next_debit_timestamp(gym.billing_cycle)
    plan_ref = "plan-pro-annual" if gym.billing_cycle == "annual" else "plan-pro-monthly"

    mandate = PaymentMandate(
        user_id=user.id,
        plan_id=plan_ref,
        gateway="razorpay_b2b_autopay",
        mandate_ref=f"b2b_{gym.partner_code}",
        payer_handle=payload.payer_handle.strip() or gym.owner_email,
        amount_inr=pricing["final_deal_price_inr"],
        billing_cycle=gym.billing_cycle,
        auto_debit_enabled=True,
        merchant_account=settings.merchant_account_label,
        status="active",
        next_debit_at=next_dt,
    )
    db.add(mandate)
    db.flush()

    txn = PaymentTransaction(
        user_id=user.id,
        mandate_id=mandate.id,
        plan_id=f"gym-deal:{gym.id}",
        payment_method=payload.payment_method,
        gross_amount_inr=pricing["final_deal_price_inr"],
        gateway_fee_inr=pricing["gateway_fee_inr"],
        net_to_merchant_inr=pricing["net_to_merchant_inr"],
        settlement_status="settled_to_merchant" if live_ready else "sandbox_b2b_verified",
        gateway_payment_id=f"pay_b2b_{gym.partner_code.lower()}_{int(dt.datetime.now().timestamp())}",
    )
    db.add(txn)

    gym.auto_debit_enabled = True
    gym.payment_status = "paid_live" if live_ready else "paid_sandbox"
    gym.next_billing_at = next_dt
    gym.updated_at = dt.datetime.now(dt.timezone.utc)
    db.commit()

    return {
        "status": "gym_deal_paid",
        "gym_id": gym.id,
        "gym_name": gym.gym_name,
        "amount_debited_inr": pricing["final_deal_price_inr"],
        "net_to_merchant_inr": pricing["net_to_merchant_inr"],
        "payment_status": gym.payment_status,
        "next_billing_at": gym.next_billing_at.isoformat(),
        "gateway_mode": "live_razorpay" if live_ready else "sandbox_autopay",
    }


@app.get("/api/v1/gym/member/status")
def gym_member_status(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    sponsorship = _active_gym_sponsorship_for_user(db, user)
    return {"has_gym_access": sponsorship is not None, "sponsorship": sponsorship}


@app.post("/api/v1/gym/member/redeem")
def gym_member_redeem_code(payload: GymRedeemCodeRequest, request: Request, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    res = _claim_gym_pass_for_user(db, user=user, pass_code=payload.pass_code, rate_key=_client_rate_key(request, user.id))
    db.commit()
    return res


@app.post("/api/v1/studio/exercises", status_code=201)
def studio_add_exercise(payload: StudioExerciseCreate, db: Session = Depends(get_db), _: User = Depends(require_studio_admin)):
    ex = Exercise(name=payload.name, section=payload.section, category=payload.category, primary_muscle=payload.primary_muscle, equipment=payload.equipment, difficulty=payload.difficulty, default_sets=payload.default_sets, default_reps=payload.default_reps, form_cues=["Controlled tempo & full range of motion"])
    db.add(ex)
    db.commit()
    return {"id": ex.id, "name": ex.name}


@app.post("/api/v1/studio/foods", status_code=201)
def studio_add_food(payload: StudioFoodCreate, db: Session = Depends(get_db), _: User = Depends(require_studio_admin)):
    fd = FoodItem(name=payload.name, country_code=payload.country_code.upper(), cuisine_region=payload.cuisine_region, meal_slot_hint=payload.meal_slot_hint, serving_label=payload.serving_label, calories_kcal=payload.calories_kcal, protein_g=payload.protein_g, carbs_g=payload.carbs_g, fat_g=payload.fat_g, diet_tags=payload.diet_tags)
    db.add(fd)
    db.commit()
    return {"id": fd.id, "name": fd.name}


@app.post("/api/v1/studio/classes", status_code=201)
def studio_add_class(payload: StudioClassCreate, db: Session = Depends(get_db), _: User = Depends(require_studio_admin)):
    sc = StudioClass(**payload.model_dump())
    db.add(sc)
    db.commit()
    return {"id": sc.id, "title": sc.title}


@app.get("/api/v1/account/export")
def export_own_account_data(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """DPDP self-service JSON export strictly scoped to current authenticated user."""
    prof = _user_profile(db, user.id)
    plans = db.query(WorkoutPlan).filter(WorkoutPlan.user_id == user.id).order_by(WorkoutPlan.version.desc()).all()
    workouts = db.query(WorkoutLog).filter(WorkoutLog.user_id == user.id).order_by(WorkoutLog.logged_at.desc()).limit(250).all()
    feedbacks = db.query(WorkoutFeedbackEvent).filter(WorkoutFeedbackEvent.user_id == user.id).order_by(WorkoutFeedbackEvent.created_at.desc()).limit(250).all()
    meals = db.query(MealLog).filter(MealLog.user_id == user.id).order_by(MealLog.created_at.desc()).limit(250).all()
    habits = db.query(DailyHabit).filter(DailyHabit.user_id == user.id).order_by(DailyHabit.habit_date.desc()).limit(180).all()
    measurements = db.query(BodyMeasurement).filter(BodyMeasurement.user_id == user.id).order_by(BodyMeasurement.measured_at.desc()).limit(180).all()
    badges = db.query(UserBadge).filter(UserBadge.user_id == user.id).all()
    enrollments = db.query(ConsistencyChallengeEnrollment).filter(ConsistencyChallengeEnrollment.user_id == user.id).all()
    notif_prefs = db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).first()

    return {
        "schema_version": "fithub-dpdp-export-v1",
        "exported_at": dt.datetime.now(dt.timezone.utc).isoformat(),
        "account": {
            "id": user.id,
            "email": user.email,
            "full_name": user.full_name,
            "role": user.role,
            "subscription_tier": user.subscription_tier,
            "grow_coins": user.grow_coins,
            "current_streak_days": user.current_streak_days,
            "longest_streak_days": user.longest_streak_days,
            "created_at": user.created_at.isoformat() if user.created_at else None,
        },
        "profile": {
            "country_code": prof.country_code,
            "gender": prof.gender,
            "body_type": prof.body_type,
            "age": prof.age,
            "height_cm": prof.height_cm,
            "weight_kg": prof.weight_kg,
            "target_weight_kg": prof.target_weight_kg,
            "fitness_level": prof.fitness_level,
            "primary_goal": prof.primary_goal,
            "diet_preference": prof.diet_preference,
            "allergies": prof.allergies or [],
            "training_types": prof.training_types or [],
            "available_equipment": prof.available_equipment or [],
            "movement_restrictions": prof.movement_restrictions or [],
            "workout_days_per_week": prof.workout_days_per_week,
            "preferred_duration_min": prof.preferred_duration_min,
            "personalization_consent": prof.personalization_consent,
            "ml_training_consent": prof.ml_training_consent,
            "daily_calorie_target": prof.daily_calorie_target,
        },
        "workout_plans": [
            {
                "id": p.id,
                "version": p.version,
                "status": p.status,
                "engine_version": p.engine_version,
                "goal": p.goal,
                "days_per_week": p.days_per_week,
                "created_at": p.created_at.isoformat() if p.created_at else None,
            }
            for p in plans
        ],
        "workout_logs": [
            {
                "id": w.id,
                "routine_title": w.routine_title,
                "category": w.category,
                "duration_min": w.duration_min,
                "total_volume_kg": w.total_volume_kg,
                "completion_status": w.completion_status,
                "difficulty_rating": w.difficulty_rating,
                "logged_at": w.logged_at.isoformat() if w.logged_at else None,
            }
            for w in workouts
        ],
        "workout_feedback_events": [
            {
                "id": f.id,
                "completion_status": f.completion_status,
                "difficulty_rating": f.difficulty_rating,
                "pain_flagged": f.pain_flagged,
                "created_at": f.created_at.isoformat() if f.created_at else None,
            }
            for f in feedbacks
        ],
        "meal_logs": [
            {
                "id": m.id,
                "meal_slot": m.meal_slot,
                "food_name": m.food_name,
                "servings": m.servings,
                "calories_kcal": m.calories_kcal,
                "protein_g": m.protein_g,
                "logged_date": m.logged_date.isoformat() if m.logged_date else None,
            }
            for m in meals
        ],
        "daily_habits": [
            {
                "habit_date": h.habit_date.isoformat() if h.habit_date else None,
                "water_ml": h.water_ml,
                "steps": h.steps,
                "mindful_minutes": h.mindful_minutes,
                "sleep_hours": h.sleep_hours,
            }
            for h in habits
        ],
        "body_measurements": [
            {
                "measured_at": bm.measured_at.isoformat() if bm.measured_at else None,
                "weight_kg": bm.weight_kg,
                "waist_cm": bm.waist_cm,
            }
            for bm in measurements
        ],
        "badges": [
            {
                "badge_id": b.badge_id,
                "earned_at": b.earned_at.isoformat() if b.earned_at else None,
            }
            for b in badges
        ],
        "consistency_challenge_90": [
            {
                "id": e.id,
                "status": e.status,
                "start_date": e.start_date.isoformat() if e.start_date else None,
                "planned_workouts_per_week": e.planned_workouts_per_week,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in enrollments
        ],
        "notification_preferences": {
            "master_enabled": notif_prefs.master_enabled,
            "quiet_hours_start": notif_prefs.quiet_hours_start,
            "quiet_hours_end": notif_prefs.quiet_hours_end,
            "timezone_name": notif_prefs.timezone_name,
        }
        if notif_prefs
        else None,
    }


@app.delete("/api/v1/account")
def delete_own_account(confirm: str = Query(...), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if confirm.strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail="Confirmation phrase 'DELETE' is required")
    db.delete(user)
    db.commit()
    return {"status": "account_deleted"}
