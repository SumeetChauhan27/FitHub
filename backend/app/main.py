from __future__ import annotations

from contextlib import asynccontextmanager
import datetime as dt
from pathlib import Path
from typing import Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func
from sqlalchemy.orm import Session

from .config import get_settings
from .database import Base, SessionLocal, engine, get_db
from .engines.coach_ai import generate_coach_reply
from .engines.nutrition_ai import (
    COUNTRY_NAMES,
    analyze_snap_plate,
    compute_calorie_equation,
    generate_personalized_diet_plan,
)
from .engines.gym_deals import compute_gym_deal_pricing, generate_pass_code, normalize_partner_code
from .engines.payments import (
    calculate_payout_inr,
    create_checkout_order,
    next_debit_timestamp,
    verify_gateway_signature,
    verify_webhook_signature,
)
from .engines.physiology import MUSCLE_GROUPS, brzycki_1rm, compute_bmr_tdee_and_macros, compute_live_recovery_pct
from .engines.workout_ai import SECTION_LABELS, build_training_sections, generate_adaptive_workout
from .models import (
    AiCoachMessage,
    BodyMeasurement,
    Challenge,
    ChallengeJoin,
    ClassBooking,
    CoachBooking,
    CommunityPost,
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
    PaymentMandate,
    PaymentTransaction,
    StudioClass,
    SubscriptionPlan,
    User,
    UserProfile,
    UserSubscription,
    WomensWellnessLog,
    WorkoutLog,
    WorkoutRoutine,
)
from .schemas import (
    BodyMeasurementRequest,
    CheckoutCreateOrderRequest,
    CheckoutVerifyRequest,
    CoachBookRequest,
    CoachChatRequest,
    CompleteWorkoutRequest,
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
    ProfileUpdateRequest,
    RegisterRequest,
    SaveCustomRoutineRequest,
    SnapMealRequest,
    StudioClassCreate,
    StudioExerciseCreate,
    StudioFoodCreate,
    SubscriptionSwitchRequest,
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
from .seed import seed_fithub_if_empty

settings = get_settings()
WEB_DIR = Path(__file__).resolve().parent.parent / "web"
ASSETS_DIR = WEB_DIR / "assets"


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_settings()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_fithub_if_empty(db)
    finally:
        db.close()
    yield


app = FastAPI(title=settings.app_name, version=settings.app_version, lifespan=lifespan)
if ASSETS_DIR.exists():
    app.mount("/assets", StaticFiles(directory=str(ASSETS_DIR)), name="assets")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_standard_headers(request: Request, call_next):
    resp = await call_next(request)
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "SAMEORIGIN"
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return resp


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


def _downgrade_if_no_other_paid_access(db: Session, user: User) -> None:
    db.flush()
    other_gym = (
        db.query(GymMembership, GymPartner)
        .join(GymPartner, GymMembership.gym_id == GymPartner.id)
        .filter(
            GymMembership.user_id == user.id,
            GymMembership.status == "active",
            GymPartner.status == "active",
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


def _claim_gym_pass_for_user(db: Session, *, user: User, pass_code: str) -> dict:
    code = pass_code.strip().upper()
    gp = db.query(GymMemberPass).filter(func.upper(GymMemberPass.pass_code) == code).first()
    if not gp:
        raise HTTPException(status_code=404, detail="Invalid Gym Pass Code")
    if gp.status != "active" or gp.uses_count >= gp.max_uses:
        raise HTTPException(status_code=400, detail="Gym Pass Code is expired or already used")
    if gp.assigned_email and gp.assigned_email.strip().lower() != user.email.lower():
        raise HTTPException(status_code=403, detail="This Gym Pass Code was issued for another email")

    gym = db.query(GymPartner).filter(GymPartner.id == gp.gym_id).first()
    if not gym or gym.status != "active":
        raise HTTPException(status_code=400, detail="This Gym Partner plan is currently paused or inactive")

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

    gp.uses_count += 1
    if gp.uses_count >= gp.max_uses:
        gp.status = "exhausted"

    if existing:
        existing.user_id = user.id
        existing.member_name = user.full_name
        existing.pass_code_used = gp.pass_code
        existing.status = "active"
        existing.revoked_at = None
        existing.claimed_at = dt.datetime.now(dt.timezone.utc)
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
    return {
        "status": "ok",
        "brand": "FitHub",
        "version": settings.app_version,
        "platforms": ["iOS", "Android", "Web"],
        "exercises_count": db.query(Exercise).count(),
        "foods_count": db.query(FoodItem).count(),
        "classes_count": db.query(StudioClass).count(),
    }


@app.post("/api/v1/auth/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    email = payload.email.strip().lower()
    if db.query(User).filter(func.lower(User.email) == email).first():
        raise HTTPException(status_code=409, detail="Email is already registered. Use Sign In instead.")

    safe_name = payload.full_name.strip() or "FitHub Member"
    first_name = (safe_name.split() or ["Athlete"])[0]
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

    bio_ref = payload.gender if payload.gender in ("male", "female") else "neutral"
    prof = UserProfile(
        user_id=user.id,
        country_code=payload.country_code.upper(),
        gender=payload.gender,
        biological_sex_ref=bio_ref,
        body_type=payload.body_type,
        diet_preference=payload.diet_preference,
        age=payload.age,
        height_cm=payload.height_cm,
        weight_kg=payload.weight_kg,
        target_weight_kg=round(payload.weight_kg - 3.0 if payload.primary_goal == "fat_loss" else payload.weight_kg + 2.0, 1),
        fitness_level=payload.fitness_level,
        primary_goal=payload.primary_goal,
    )
    _sync_profile_targets(prof)
    db.add(prof)
    db.add(UserSubscription(user_id=user.id, plan_id="plan-free", status="active"))
    for m in MUSCLE_GROUPS:
        db.add(MuscleRecoveryState(user_id=user.id, muscle_group=m, recovery_pct=98))
    db.add(DailyHabit(user_id=user.id))
    db.add(BodyMeasurement(user_id=user.id, weight_kg=payload.weight_kg))
    db.add(AiCoachMessage(user_id=user.id, sender="coach", message=f"Welcome to FitHub, {first_name}! Ready with your {prof.country_code} {prof.diet_preference} plan.", suggested_action="open_diet"))
    _activate_pending_gym_links(db, user)
    if payload.gym_code and payload.gym_code.strip():
        _claim_gym_pass_for_user(db, user=user, pass_code=payload.gym_code)
    db.commit()

    token = create_access_token(user.id, user.email, user.role)
    return {"access_token": token, "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role, "subscription_tier": user.subscription_tier}}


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
    user.subscription_tier = plan.tier_code
    db.add(UserSubscription(user_id=user.id, plan_id=plan.id, status="active", provider="direct"))
    db.commit()
    return {"status": "updated", "subscription_tier": user.subscription_tier, "plan_name": plan.name, "ai_quota": _ai_quota_info(db, user)}


@app.get("/api/v1/payments/status")
def payment_status(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    live_ready = bool(settings.razorpay_key_id and settings.razorpay_key_secret)
    mandates = db.query(PaymentMandate).filter(PaymentMandate.user_id == user.id).order_by(PaymentMandate.created_at.desc()).limit(5).all()
    txns = db.query(PaymentTransaction).filter(PaymentTransaction.user_id == user.id).order_by(PaymentTransaction.created_at.desc()).limit(10).all()
    return {
        "gateway_mode": "live_razorpay" if live_ready else "sandbox_autopay",
        "merchant_account": settings.merchant_account_label,
        "monthly_inr": settings.pro_monthly_inr,
        "yearly_inr": settings.pro_annual_inr,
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
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan or plan.price_inr <= 0:
        raise HTTPException(status_code=400, detail="Select a paid Pro or Elite plan (₹99/mo or ₹1,099/yr)")
    return create_checkout_order(
        plan_id=plan.id,
        amount_inr=plan.price_inr,
        billing_cycle=plan.billing_cycle,
        user_id=user.id,
        settings=settings,
    )


@app.post("/api/v1/payments/checkout/verify")
def checkout_verify(payload: CheckoutVerifyRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    plan = db.query(SubscriptionPlan).filter(SubscriptionPlan.id == payload.plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    if not payload.auto_debit_consent:
        raise HTTPException(status_code=400, detail="Auto-debit consent is required to activate recurring mandate")
    if settings.razorpay_key_secret and not verify_gateway_signature(
        order_id=payload.order_id,
        payment_id=payload.payment_id,
        signature=payload.signature,
        secret=settings.razorpay_key_secret,
    ):
        raise HTTPException(status_code=400, detail="Payment signature verification failed")

    # Deactivate older mandates cleanly
    for old_m in db.query(PaymentMandate).filter(PaymentMandate.user_id == user.id, PaymentMandate.status == "active").all():
        old_m.status = "replaced"
        old_m.auto_debit_enabled = False

    live_ready = bool(settings.razorpay_key_id and settings.razorpay_key_secret)
    mandate = PaymentMandate(
        user_id=user.id,
        plan_id=plan.id,
        gateway="razorpay_upi_autopay" if payload.payment_method == "upi_autopay" else "razorpay_card_emandate",
        mandate_ref=payload.order_id,
        payer_handle=payload.payer_handle.strip() or "user@upi",
        amount_inr=plan.price_inr,
        billing_cycle=plan.billing_cycle,
        auto_debit_enabled=True,
        merchant_account=settings.merchant_account_label,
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
    body = await request.body()
    sig = request.headers.get("X-Razorpay-Signature", "")
    if not settings.razorpay_webhook_secret:
        raise HTTPException(status_code=503, detail="RAZORPAY_WEBHOOK_SECRET not configured on server")
    if not verify_webhook_signature(body_bytes=body, signature=sig, webhook_secret=settings.razorpay_webhook_secret):
        raise HTTPException(status_code=400, detail="Invalid webhook signature")
    return {"status": "webhook_verified"}


@app.get("/api/v1/dashboard")
def get_dashboard(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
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
            "water_target_ml": prof.water_target_ml,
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
    }


@app.patch("/api/v1/profile")
def update_profile(payload: ProfileUpdateRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    for field, val in payload.model_dump(exclude_none=True).items():
        if field == "country_code":
            val = val.upper()
        if field == "gender" and payload.biological_sex_ref is None:
            prof.biological_sex_ref = val if val in ("male", "female") else "neutral"
        setattr(prof, field, val)
    calc = _sync_profile_targets(prof)
    db.commit()
    return {"status": "updated", **calc}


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
        if payload.country_code:
            prof.country_code = payload.country_code.upper()
        if payload.diet_type:
            prof.diet_preference = payload.diet_type.lower()
        if payload.body_type:
            prof.body_type = payload.body_type.lower()
        if payload.weight_kg is not None:
            prof.weight_kg = payload.weight_kg
        if payload.height_cm is not None:
            prof.height_cm = payload.height_cm
        if payload.age is not None:
            prof.age = payload.age
        if payload.gender:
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
        mood_or_adapt=payload.mood_or_adapt,
        target_duration_min=payload.target_duration_min,
        focus_muscles=payload.focus_muscles,
    )


@app.post("/api/v1/workouts/complete")
def complete_workout(payload: CompleteWorkoutRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    prof = _user_profile(db, user.id)
    total_vol = 0.0
    muscles_worked: set[str] = set()
    pr_unlocked = False
    now = dt.datetime.now(dt.timezone.utc)

    for s in payload.sets:
        total_vol += round(s.weight_kg * s.reps, 1)
        muscles_worked.add(s.muscle_group)
        est_1rm = brzycki_1rm(s.weight_kg, s.reps)
        if s.weight_kg > 0:
            existing_pr = db.query(ExercisePersonalRecord).filter(
                ExercisePersonalRecord.user_id == user.id,
                ExercisePersonalRecord.exercise_name == s.exercise_name,
            ).first()
            if not existing_pr:
                db.add(ExercisePersonalRecord(user_id=user.id, exercise_name=s.exercise_name, best_weight_kg=s.weight_kg, best_reps=s.reps, estimated_1rm_kg=est_1rm))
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

    calories = max(80, int(round(payload.duration_min * 7.4 * (prof.weight_kg / 70.0))))
    wlog = WorkoutLog(
        user_id=user.id,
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
    user.current_streak_days += 1
    user.longest_streak_days = max(user.longest_streak_days, user.current_streak_days)
    coins_earned = 45 if pr_unlocked else 30
    user.grow_coins += coins_earned

    if payload.share_to_feed:
        badge = f"NEW PR · {int(total_vol)}kg vol" if pr_unlocked else f"{payload.duration_min}m · {calories} kcal"
        db.add(CommunityPost(user_id=user.id, author_name=user.full_name.split(" (")[0], post_type="workout", caption=f"Finished {payload.routine_title}!", metric_badge=badge, kudos_count=1))

    for j in db.query(ChallengeJoin).filter(ChallengeJoin.user_id == user.id).all():
        j.progress += 1

    db.commit()
    return {
        "status": "completed",
        "workout_id": wlog.id,
        "calories_burned": calories,
        "total_volume_kg": round(total_vol, 1),
        "is_pr_achieved": pr_unlocked,
        "grow_coins_earned": coins_earned,
        "new_streak_days": user.current_streak_days,
    }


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
        db.add(ChallengeJoin(challenge_id=challenge_id, user_id=user.id, progress=1))
        user.grow_coins += 25
        db.commit()
    return {"status": "joined", "challenge": ch.title}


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
        payment_status="pending",
        status=payload.status if payload.status in ("draft", "active", "paused") else "active",
        next_billing_at=next_debit_timestamp(pricing["billing_cycle"]),
        created_at=now,
        updated_at=now,
    )
    db.add(gym)
    db.flush()

    starter_code = f"{pcode}-DESK"
    if db.query(GymMemberPass).filter(func.upper(GymMemberPass.pass_code) == starter_code).first():
        starter_code = generate_pass_code(pcode)
    db.add(
        GymMemberPass(
            gym_id=gym.id,
            pass_code=starter_code,
            batch_label="Front Desk Welcome Pass",
            max_uses=min(gym.seat_limit, 50),
            uses_count=0,
            status="active",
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
    if payload.payment_status in ("pending", "paid_sandbox", "paid_live"):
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
    if gym.status != "active":
        raise HTTPException(status_code=400, detail="Gym Partner deal must be active to issue passes")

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
        )
        db.add(gp)
        db.flush()
        created.append({"id": gp.id, "pass_code": gp.pass_code, "max_uses": gp.max_uses, "batch_label": gp.batch_label})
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
            )
            db.add(gp)
            db.flush()
            created.append({"id": gp.id, "pass_code": gp.pass_code, "max_uses": gp.max_uses, "batch_label": gp.batch_label})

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
    if gym.status != "active":
        raise HTTPException(status_code=400, detail="Gym Partner deal is not active")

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
    _, gym = _resolve_owner_gym(db, user, gym_id)
    if not payload.auto_debit_consent:
        raise HTTPException(status_code=400, detail="Auto-debit consent is required to settle Gym bulk deal")

    live_ready = bool(settings.razorpay_key_id and settings.razorpay_key_secret)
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
def gym_member_redeem_code(payload: GymRedeemCodeRequest, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    res = _claim_gym_pass_for_user(db, user=user, pass_code=payload.pass_code)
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


@app.delete("/api/v1/account")
def delete_own_account(confirm: str = Query(...), db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    if confirm.strip().upper() != "DELETE":
        raise HTTPException(status_code=400, detail="Confirmation phrase 'DELETE' is required")
    db.delete(user)
    db.commit()
    return {"status": "account_deleted"}
