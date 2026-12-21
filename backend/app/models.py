from __future__ import annotations

import datetime as dt
import uuid

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def _uid(prefix: str = "wg") -> str:
    return f"{prefix}-{uuid.uuid4().hex[:12]}"


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("usr"))
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[str] = mapped_column(String(32), default="member")  # member, coach, gym_owner, studio_admin
    subscription_tier: Mapped[str] = mapped_column(String(32), default="free")  # free, pro, elite
    grow_coins: Mapped[int] = mapped_column(Integer, default=120)
    current_streak_days: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak_days: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class UserProfile(Base):
    __tablename__ = "user_profiles"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    country_code: Mapped[str] = mapped_column(String(8), default="IN")
    gender: Mapped[str] = mapped_column(String(32), default="prefer_not_to_say")
    biological_sex_ref: Mapped[str] = mapped_column(String(32), default="neutral")
    body_type: Mapped[str] = mapped_column(String(32), default="mesomorph")  # ectomorph, mesomorph, endomorph
    age: Mapped[int] = mapped_column(Integer, default=28)
    height_cm: Mapped[float] = mapped_column(Float, default=170.0)
    weight_kg: Mapped[float] = mapped_column(Float, default=70.0)
    target_weight_kg: Mapped[float] = mapped_column(Float, default=68.0)
    fitness_level: Mapped[str] = mapped_column(String(32), default="beginner")  # beginner, intermediate, advanced
    primary_goal: Mapped[str] = mapped_column(String(64), default="recomposition")
    activity_level: Mapped[str] = mapped_column(String(32), default="moderate")
    training_location: Mapped[str] = mapped_column(String(32), default="home")
    available_equipment: Mapped[list] = mapped_column(JSON, default=lambda: ["bodyweight"])
    diet_preference: Mapped[str] = mapped_column(String(64), default="veg")
    allergies: Mapped[list] = mapped_column(JSON, default=list)
    workout_days_per_week: Mapped[int] = mapped_column(Integer, default=4)
    preferred_duration_min: Mapped[int] = mapped_column(Integer, default=35)
    onboarding_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    birth_month: Mapped[int | None] = mapped_column(Integer, nullable=True)
    birth_year: Mapped[int | None] = mapped_column(Integer, nullable=True)
    secondary_goals: Mapped[list] = mapped_column(JSON, default=list)
    focus_muscles: Mapped[list] = mapped_column(JSON, default=list)
    fitness_relationship: Mapped[str] = mapped_column(String(48), default="new")
    training_journey: Mapped[str] = mapped_column(String(64), default="ultimate_strength")
    training_types: Mapped[list] = mapped_column(JSON, default=lambda: ["weight_training"])
    movement_restrictions: Mapped[list] = mapped_column(JSON, default=list)
    disliked_exercises: Mapped[list] = mapped_column(JSON, default=list)
    personalization_consent: Mapped[bool] = mapped_column(Boolean, default=True)
    ml_training_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    daily_calorie_target: Mapped[int] = mapped_column(Integer, default=2100)
    protein_target_g: Mapped[int] = mapped_column(Integer, default=130)
    carbs_target_g: Mapped[int] = mapped_column(Integer, default=220)
    fat_target_g: Mapped[int] = mapped_column(Integer, default=65)
    water_target_ml: Mapped[int] = mapped_column(Integer, default=2500)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class SubscriptionPlan(Base):
    __tablename__ = "subscription_plans"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    tier_code: Mapped[str] = mapped_column(String(32), nullable=False)  # free, pro, elite
    billing_cycle: Mapped[str] = mapped_column(String(32), nullable=False)  # forever, monthly, annual
    price_usd: Mapped[float] = mapped_column(Float, default=0.0)
    price_inr: Mapped[int] = mapped_column(Integer, default=0)
    features: Mapped[list] = mapped_column(JSON, default=list)


class UserSubscription(Base):
    __tablename__ = "user_subscriptions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("sub"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    plan_id: Mapped[str] = mapped_column(ForeignKey("subscription_plans.id"))
    status: Mapped[str] = mapped_column(String(32), default="active")
    provider: Mapped[str] = mapped_column(String(32), default="razorpay_upi_autopay")
    started_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    expires_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PaymentMandate(Base):
    __tablename__ = "payment_mandates"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("mnd"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    plan_id: Mapped[str] = mapped_column(ForeignKey("subscription_plans.id"))
    gateway: Mapped[str] = mapped_column(String(48), default="razorpay_upi_autopay")
    mandate_ref: Mapped[str] = mapped_column(String(120), nullable=False)
    payer_handle: Mapped[str] = mapped_column(String(120), default="user@upi")
    amount_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    billing_cycle: Mapped[str] = mapped_column(String(24), nullable=False)
    auto_debit_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    merchant_account: Mapped[str] = mapped_column(String(140), default="FitHub Merchant Account")
    status: Mapped[str] = mapped_column(String(32), default="active")
    next_debit_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PaymentTransaction(Base):
    __tablename__ = "payment_transactions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("txn"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    mandate_id: Mapped[str | None] = mapped_column(ForeignKey("payment_mandates.id", ondelete="SET NULL"), nullable=True)
    plan_id: Mapped[str] = mapped_column(String(64), nullable=False)
    payment_method: Mapped[str] = mapped_column(String(48), default="upi_autopay")
    gross_amount_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    gateway_fee_inr: Mapped[float] = mapped_column(Float, default=0.0)
    net_to_merchant_inr: Mapped[float] = mapped_column(Float, nullable=False)
    settlement_status: Mapped[str] = mapped_column(String(48), default="sandbox_demo")
    gateway_payment_id: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class GymPartner(Base):
    """B2B / MSSP Gym Tenant with customized bulk deal pricing & seat quota."""

    __tablename__ = "gym_partners"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("gym"))
    gym_name: Mapped[str] = mapped_column(String(140), nullable=False)
    partner_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    city: Mapped[str] = mapped_column(String(80), default="Mumbai")
    owner_user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    owner_name: Mapped[str] = mapped_column(String(120), nullable=False)
    owner_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    owner_phone: Mapped[str] = mapped_column(String(40), default="")
    pricing_model: Mapped[str] = mapped_column(String(32), default="flat_bundle")  # flat_bundle, per_seat
    seat_limit: Mapped[int] = mapped_column(Integer, default=100)
    custom_deal_price_inr: Mapped[int] = mapped_column(Integer, default=4999)
    custom_per_seat_inr: Mapped[float] = mapped_column(Float, default=49.0)
    discount_pct: Mapped[float] = mapped_column(Float, default=0.0)
    final_deal_price_inr: Mapped[int] = mapped_column(Integer, default=4999)
    billing_cycle: Mapped[str] = mapped_column(String(24), default="monthly")  # monthly, annual
    included_tier: Mapped[str] = mapped_column(String(24), default="pro")  # pro, elite
    offer_title: Mapped[str] = mapped_column(String(160), default="Custom Bulk Gym Offer")
    custom_terms: Mapped[str] = mapped_column(Text, default="")
    auto_debit_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    payment_status: Mapped[str] = mapped_column(String(32), default="pending")  # pending, paid_sandbox, paid_live
    status: Mapped[str] = mapped_column(String(24), default="active")  # draft, active, paused
    next_billing_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class GymMemberPass(Base):
    """Redeemable bulk pass / invite codes issued by a Gym Owner to their members."""

    __tablename__ = "gym_member_passes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("gpass"))
    gym_id: Mapped[str] = mapped_column(ForeignKey("gym_partners.id", ondelete="CASCADE"), index=True)
    pass_code: Mapped[str] = mapped_column(String(48), unique=True, nullable=False, index=True)
    batch_label: Mapped[str] = mapped_column(String(80), default="Member Access Pass")
    assigned_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    max_uses: Mapped[int] = mapped_column(Integer, default=1)
    uses_count: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(24), default="active")  # active, exhausted, revoked
    expires_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class BetaInvitation(Base):
    """Hashed single-use expiring private-testing registration invitation."""

    __tablename__ = "beta_invitations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("inv"))
    code_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    code_hint: Mapped[str] = mapped_column(String(32), default="")
    invited_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    note: Mapped[str] = mapped_column(String(160), default="")
    max_uses: Mapped[int] = mapped_column(Integer, default=1)
    uses_count: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(24), default="active")  # active, used, expired, revoked
    created_by_user_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    used_by_user_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class GymMembership(Base):
    """Tracks individual member seats sponsored under a Gym Partner bulk deal."""

    __tablename__ = "gym_memberships"
    __table_args__ = (UniqueConstraint("gym_id", "member_email", name="uq_gym_member_email"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("gmem"))
    gym_id: Mapped[str] = mapped_column(ForeignKey("gym_partners.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    member_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    member_name: Mapped[str] = mapped_column(String(120), default="")
    pass_code_used: Mapped[str | None] = mapped_column(String(48), nullable=True)
    seat_note: Mapped[str] = mapped_column(String(120), default="")
    status: Mapped[str] = mapped_column(String(24), default="active")  # pending_signup, active, revoked
    claimed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    revoked_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class MuscleRecoveryState(Base):
    __tablename__ = "muscle_recovery_states"
    __table_args__ = (UniqueConstraint("user_id", "muscle_group", name="uq_user_muscle"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("rec"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    muscle_group: Mapped[str] = mapped_column(String(32), nullable=False)
    recovery_pct: Mapped[int] = mapped_column(Integer, default=100)
    weekly_sets: Mapped[int] = mapped_column(Integer, default=0)
    last_trained_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class Exercise(Base):
    __tablename__ = "exercises"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ex"))
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    section: Mapped[str] = mapped_column(String(32), default="heavy_weight")  # heavy_weight, yoga, cardio_hiit, bodyweight_mobility
    category: Mapped[str] = mapped_column(String(32), default="strength")
    primary_muscle: Mapped[str] = mapped_column(String(32), nullable=False)
    secondary_muscles: Mapped[list] = mapped_column(JSON, default=list)
    stabilizer_muscles: Mapped[list] = mapped_column(JSON, default=list)
    equipment: Mapped[str] = mapped_column(String(64), default="bodyweight")
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner")
    form_cues: Mapped[list] = mapped_column(JSON, default=list)
    how_to_perform: Mapped[list] = mapped_column(JSON, default=list)
    common_mistakes: Mapped[list] = mapped_column(JSON, default=list)
    weight_guidance: Mapped[dict] = mapped_column(JSON, default=dict)
    animation_type: Mapped[str] = mapped_column(String(32), default="press")
    met_value: Mapped[float] = mapped_column(Float, default=5.0)
    default_sets: Mapped[int] = mapped_column(Integer, default=3)
    default_reps: Mapped[int] = mapped_column(Integer, default=12)
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)


class WorkoutRoutine(Base):
    __tablename__ = "workout_routines"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("rt"))
    user_id: Mapped[str | None] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    section: Mapped[str] = mapped_column(String(32), default="heavy_weight")
    goal_focus: Mapped[str] = mapped_column(String(64), default="Full Body")
    source_style: Mapped[str] = mapped_column(String(64), default="Fitbod+NTC+Freeletics")
    duration_min: Mapped[int] = mapped_column(Integer, default=35)
    difficulty: Mapped[str] = mapped_column(String(32), default="beginner")
    exercises_json: Mapped[list] = mapped_column(JSON, default=list)
    is_custom: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class WorkoutLog(Base):
    __tablename__ = "workout_logs"
    __table_args__ = (UniqueConstraint("user_id", "client_event_id", name="uq_workout_client_event"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("wl"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    client_event_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    plan_version: Mapped[int | None] = mapped_column(Integer, nullable=True)
    completion_status: Mapped[str] = mapped_column(String(24), default="completed")  # completed, partial, skipped
    difficulty_rating: Mapped[str | None] = mapped_column(String(24), nullable=True)  # too_easy, appropriate, too_difficult
    routine_title: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(32), default="strength")
    duration_min: Mapped[int] = mapped_column(Integer, default=30)
    calories_burned: Mapped[int] = mapped_column(Integer, default=220)
    total_volume_kg: Mapped[float] = mapped_column(Float, default=0.0)
    energy_score: Mapped[int] = mapped_column(Integer, default=84)
    rpe_avg: Mapped[float] = mapped_column(Float, default=7.5)
    is_pr_achieved: Mapped[bool] = mapped_column(Boolean, default=False)
    muscles_worked: Mapped[list] = mapped_column(JSON, default=list)
    sets_detail: Mapped[list] = mapped_column(JSON, default=list)
    logged_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ExercisePersonalRecord(Base):
    __tablename__ = "exercise_personal_records"
    __table_args__ = (UniqueConstraint("user_id", "exercise_name", name="uq_user_ex_pr"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("pr"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    exercise_name: Mapped[str] = mapped_column(String(120), nullable=False)
    best_weight_kg: Mapped[float] = mapped_column(Float, default=0.0)
    best_reps: Mapped[int] = mapped_column(Integer, default=0)
    estimated_1rm_kg: Mapped[float] = mapped_column(Float, default=0.0)
    achieved_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class GpsActivity(Base):
    __tablename__ = "gps_activities"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("gps"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    activity_type: Mapped[str] = mapped_column(String(32), default="run")
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, nullable=False)
    duration_min: Mapped[int] = mapped_column(Integer, nullable=False)
    avg_pace_min_km: Mapped[float] = mapped_column(Float, nullable=False)
    elevation_gain_m: Mapped[int] = mapped_column(Integer, default=0)
    calories_burned: Mapped[int] = mapped_column(Integer, default=0)
    segment_name: Mapped[str] = mapped_column(String(120), default="Riverfront Loop")
    is_pr: Mapped[bool] = mapped_column(Boolean, default=False)
    kudos_count: Mapped[int] = mapped_column(Integer, default=0)
    logged_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class StudioClass(Base):
    __tablename__ = "studio_classes"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("cls"))
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    instructor_name: Mapped[str] = mapped_column(String(80), nullable=False)
    discipline: Mapped[str] = mapped_column(String(32), nullable=False)  # yoga, hiit, strength, dance, boxing, breathwork, pilates
    level: Mapped[str] = mapped_column(String(32), default="all_levels")
    duration_min: Mapped[int] = mapped_column(Integer, default=30)
    schedule_label: Mapped[str] = mapped_column(String(80), default="Live Daily · 07:00")
    is_live: Mapped[bool] = mapped_column(Boolean, default=False)
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)
    calories_est: Mapped[int] = mapped_column(Integer, default=220)
    description: Mapped[str] = mapped_column(Text, default="")


class ClassBooking(Base):
    __tablename__ = "class_bookings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("bk"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    class_id: Mapped[str] = mapped_column(ForeignKey("studio_classes.id", ondelete="CASCADE"))
    status: Mapped[str] = mapped_column(String(32), default="booked")
    booked_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class FoodItem(Base):
    __tablename__ = "foods"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("fd"))
    name: Mapped[str] = mapped_column(String(140), nullable=False, index=True)
    country_code: Mapped[str] = mapped_column(String(8), default="IN", index=True)
    cuisine_region: Mapped[str] = mapped_column(String(64), default="Global")
    meal_slot_hint: Mapped[str] = mapped_column(String(24), default="lunch")
    serving_label: Mapped[str] = mapped_column(String(80), default="1 serving")
    calories_kcal: Mapped[int] = mapped_column(Integer, nullable=False)
    protein_g: Mapped[float] = mapped_column(Float, nullable=False)
    carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    fiber_g: Mapped[float] = mapped_column(Float, default=2.0)
    diet_tags: Mapped[list] = mapped_column(JSON, default=lambda: ["omnivore"])
    allergens: Mapped[list] = mapped_column(JSON, default=list)
    barcode: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)


class MealLog(Base):
    __tablename__ = "meal_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ml"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    meal_slot: Mapped[str] = mapped_column(String(32), default="lunch")
    food_name: Mapped[str] = mapped_column(String(140), nullable=False)
    servings: Mapped[float] = mapped_column(Float, default=1.0)
    calories_kcal: Mapped[int] = mapped_column(Integer, nullable=False)
    protein_g: Mapped[float] = mapped_column(Float, nullable=False)
    carbs_g: Mapped[float] = mapped_column(Float, nullable=False)
    fat_g: Mapped[float] = mapped_column(Float, nullable=False)
    source_method: Mapped[str] = mapped_column(String(32), default="search")
    logged_date: Mapped[dt.date] = mapped_column(Date, default=lambda: dt.date.today())
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class DailyHabit(Base):
    __tablename__ = "daily_habits"
    __table_args__ = (UniqueConstraint("user_id", "habit_date", name="uq_user_habit_date"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("hb"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    habit_date: Mapped[dt.date] = mapped_column(Date, default=lambda: dt.date.today())
    water_ml: Mapped[int] = mapped_column(Integer, default=750)
    steps: Mapped[int] = mapped_column(Integer, default=4200)
    mindful_minutes: Mapped[int] = mapped_column(Integer, default=0)
    sleep_hours: Mapped[float] = mapped_column(Float, default=7.5)


class BodyMeasurement(Base):
    __tablename__ = "body_measurements"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("bm"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    body_fat_pct: Mapped[float | None] = mapped_column(Float, nullable=True)
    waist_cm: Mapped[float | None] = mapped_column(Float, nullable=True)
    measured_at: Mapped[dt.date] = mapped_column(Date, default=lambda: dt.date.today())


class WomensWellnessLog(Base):
    __tablename__ = "womens_wellness_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ww"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    life_stage: Mapped[str] = mapped_column(String(32), default="reproductive")
    cycle_phase: Mapped[str] = mapped_column(String(32), default="follicular")
    comfort_mode: Mapped[bool] = mapped_column(Boolean, default=False)
    notes: Mapped[str] = mapped_column(Text, default="")
    logged_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class AiCoachMessage(Base):
    __tablename__ = "ai_coach_messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("msg"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    sender: Mapped[str] = mapped_column(String(16), nullable=False)  # user, coach
    message: Mapped[str] = mapped_column(Text, nullable=False)
    suggested_action: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class HumanCoach(Base):
    __tablename__ = "human_coaches"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("hc"))
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    specialty: Mapped[str] = mapped_column(String(120), nullable=False)
    certifications: Mapped[str] = mapped_column(String(120), nullable=False)
    rating: Mapped[float] = mapped_column(Float, default=4.9)
    transformations_count: Mapped[int] = mapped_column(Integer, default=120)
    monthly_fee_usd: Mapped[int] = mapped_column(Integer, default=49)
    bio: Mapped[str] = mapped_column(Text, default="")


class CoachBooking(Base):
    __tablename__ = "coach_bookings"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("cb"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    coach_id: Mapped[str] = mapped_column(ForeignKey("human_coaches.id", ondelete="CASCADE"))
    goal_note: Mapped[str] = mapped_column(String(240), default="12-Week Transformation")
    status: Mapped[str] = mapped_column(String(32), default="requested")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class Challenge(Base):
    __tablename__ = "challenges"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ch"))
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    category: Mapped[str] = mapped_column(String(48), nullable=False)
    duration_days: Mapped[int] = mapped_column(Integer, default=21)
    reward_coins: Mapped[int] = mapped_column(Integer, default=250)
    target_metric: Mapped[str] = mapped_column(String(48), default="workouts")
    target_value: Mapped[int] = mapped_column(Integer, default=12)
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)


class ChallengeJoin(Base):
    __tablename__ = "challenge_joins"
    __table_args__ = (UniqueConstraint("challenge_id", "user_id", name="uq_ch_join"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("cj"))
    challenge_id: Mapped[str] = mapped_column(ForeignKey("challenges.id", ondelete="CASCADE"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    progress: Mapped[int] = mapped_column(Integer, default=0)
    joined_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CommunityPost(Base):
    __tablename__ = "community_posts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("pst"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    author_name: Mapped[str] = mapped_column(String(100), nullable=False)
    post_type: Mapped[str] = mapped_column(String(32), default="workout")
    caption: Mapped[str] = mapped_column(String(300), nullable=False)
    metric_badge: Mapped[str] = mapped_column(String(80), default="")
    kudos_count: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class BadgeDefinition(Base):
    """Five-category achievement catalog evaluated strictly from verified backend records."""

    __tablename__ = "badge_definitions"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)  # consistency, strength, endurance, nutrition, community
    name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(String(240), nullable=False)
    criteria_label: Mapped[str] = mapped_column(String(180), nullable=False)
    metric_key: Mapped[str] = mapped_column(String(64), nullable=False)
    target_value: Mapped[float] = mapped_column(Float, nullable=False)
    tier: Mapped[str] = mapped_column(String(24), default="bronze")  # bronze, silver, gold, platinum
    criteria_version: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class UserBadge(Base):
    """Idempotent earned badge record referencing trusted event provenance."""

    __tablename__ = "user_badges"
    __table_args__ = (UniqueConstraint("user_id", "badge_id", name="uq_user_badge"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ub"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    badge_id: Mapped[str] = mapped_column(ForeignKey("badge_definitions.id", ondelete="CASCADE"), index=True)
    category: Mapped[str] = mapped_column(String(32), nullable=False)
    progress_value: Mapped[float] = mapped_column(Float, default=0.0)
    target_value: Mapped[float] = mapped_column(Float, default=1.0)
    source_event_id: Mapped[str | None] = mapped_column(String(80), nullable=True)
    challenge_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    reward_status: Mapped[str] = mapped_column(String(32), default="none")  # none, coins_awarded, pro_entitled
    earned_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ConsistencyChallengeEnrollment(Base):
    """Server-authoritative 90-day Consistency Challenge enrollment."""

    __tablename__ = "consistency_challenge_enrollments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("c90"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    start_date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    timezone_name: Mapped[str] = mapped_column(String(64), default="UTC")
    planned_workouts_per_week: Mapped[int] = mapped_column(Integer, default=4)
    status: Mapped[str] = mapped_column(String(32), default="active")  # active, completed, failed
    failure_reason: Mapped[str | None] = mapped_column(String(240), nullable=True)
    completed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class ConsistencyChallengeDay(Base):
    """Per-day audit ledger for a 90-day Consistency Challenge enrollment."""

    __tablename__ = "consistency_challenge_days"
    __table_args__ = (
        UniqueConstraint("enrollment_id", "day_number", name="uq_c90_day_num"),
        UniqueConstraint("enrollment_id", "calendar_date", name="uq_c90_cal_date"),
    )

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("c90d"))
    enrollment_id: Mapped[str] = mapped_column(ForeignKey("consistency_challenge_enrollments.id", ondelete="CASCADE"), index=True)
    day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    calendar_date: Mapped[dt.date] = mapped_column(Date, nullable=False)
    day_status: Mapped[str] = mapped_column(String(24), nullable=False)  # workout_completed, planned_rest, missed
    source_workout_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    evaluated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PromotionalEntitlement(Base):
    """Auditable 30-day FitHub Pro reward entitlement (isolated from payment records)."""

    __tablename__ = "promotional_entitlements"
    __table_args__ = (UniqueConstraint("user_id", "source_type", "source_id", name="uq_promo_user_source"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("promo"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    tier_code: Mapped[str] = mapped_column(String(32), default="pro")
    source_type: Mapped[str] = mapped_column(String(48), default="consistency_90d")
    source_id: Mapped[str] = mapped_column(String(64), nullable=False)
    duration_days: Mapped[int] = mapped_column(Integer, default=30)
    status: Mapped[str] = mapped_column(String(32), default="available")  # available, active, expired, revoked
    starts_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    expires_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    claimed_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class NotificationPreference(Base):
    """User-controlled notification switches, reminder window, quiet hours & lock-screen privacy."""

    __tablename__ = "notification_preferences"

    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    master_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    workout_reminders_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    pr_milestones_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    challenge_activity_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    weekly_recap_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    reward_alerts_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    lock_screen_private_details: Mapped[bool] = mapped_column(Boolean, default=False)
    reminder_hour: Mapped[int] = mapped_column(Integer, default=18)
    reminder_minute: Mapped[int] = mapped_column(Integer, default=0)
    quiet_hours_start: Mapped[str] = mapped_column(String(8), default="22:00")
    quiet_hours_end: Mapped[str] = mapped_column(String(8), default="07:00")
    timezone_name: Mapped[str] = mapped_column(String(64), default="UTC")
    os_permission_status: Mapped[str] = mapped_column(String(24), default="undetermined")  # undetermined, granted, denied, revoked
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class NotificationDeviceToken(Base):
    """Hashed device push token registry (never stores/logs plaintext tokens)."""

    __tablename__ = "notification_device_tokens"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ndev"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    platform: Mapped[str] = mapped_column(String(16), default="android")
    token_hash: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    token_preview: Mapped[str] = mapped_column(String(24), default="")
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    invalidated_reason: Mapped[str | None] = mapped_column(String(120), nullable=True)
    last_seen_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class NotificationEvent(Base):
    """Idempotent persisted notification event record with honest delivery status."""

    __tablename__ = "notification_events"
    __table_args__ = (UniqueConstraint("user_id", "dedupe_key", name="uq_user_notif_dedupe"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("ntf"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    dedupe_key: Mapped[str] = mapped_column(String(120), nullable=False)
    category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(140), nullable=False)
    body: Mapped[str] = mapped_column(String(320), nullable=False)
    deep_link_tab: Mapped[str] = mapped_column(String(24), default="today")
    deep_link_target: Mapped[str] = mapped_column(String(48), default="dashboard")
    delivery_status: Mapped[str] = mapped_column(String(32), default="in_app_logged")
    read_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class WorkoutPlan(Base):
    """Persisted, versioned personalized Weight Training weekly/mesocycle plan."""

    __tablename__ = "workout_plans"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("wpl"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    previous_plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    training_category: Mapped[str] = mapped_column(String(32), default="weight_training")
    goal: Mapped[str] = mapped_column(String(64), default="recomposition")
    fitness_level: Mapped[str] = mapped_column(String(32), default="beginner")
    split_type: Mapped[str] = mapped_column(String(32), default="upper_lower")  # full_body, upper_lower, push_pull_legs
    days_per_week: Mapped[int] = mapped_column(Integer, default=4)
    session_duration_min: Mapped[int] = mapped_column(Integer, default=35)
    start_date: Mapped[dt.date] = mapped_column(Date, default=lambda: dt.date.today())
    review_date: Mapped[dt.date] = mapped_column(Date, default=lambda: dt.date.today() + dt.timedelta(days=28))
    status: Mapped[str] = mapped_column(String(24), default="active")  # active, superseded, restored
    engine_version: Mapped[str] = mapped_column(String(48), default="rules-wt-v1.0")
    ml_model_version: Mapped[str | None] = mapped_column(String(48), nullable=True)
    rationale_summary: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PlannedWorkoutSession(Base):
    """Day-by-day coherent session & rest-day schedule inside an active WorkoutPlan."""

    __tablename__ = "planned_workout_sessions"
    __table_args__ = (UniqueConstraint("plan_id", "day_index", name="uq_plan_day_idx"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("pws"))
    plan_id: Mapped[str] = mapped_column(ForeignKey("workout_plans.id", ondelete="CASCADE"), index=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    day_index: Mapped[int] = mapped_column(Integer, nullable=False)  # 1..7
    day_label: Mapped[str] = mapped_column(String(32), nullable=False)
    is_rest_day: Mapped[bool] = mapped_column(Boolean, default=False)
    focus_title: Mapped[str] = mapped_column(String(120), nullable=False)
    target_muscles: Mapped[list] = mapped_column(JSON, default=list)
    prescribed_exercises: Mapped[list] = mapped_column(JSON, default=list)
    status: Mapped[str] = mapped_column(String(24), default="pending")  # pending, completed, partial, skipped, rescheduled
    completed_workout_id: Mapped[str | None] = mapped_column(String(64), nullable=True)


class WorkoutFeedbackEvent(Base):
    """Structured user workout feedback & pain signal for safe adaptation & future ML readiness."""

    __tablename__ = "workout_feedback_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("wfb"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    workout_log_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    planned_session_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    completion_status: Mapped[str] = mapped_column(String(24), default="completed")
    difficulty_rating: Mapped[str] = mapped_column(String(24), default="appropriate")  # too_easy, appropriate, too_difficult
    pain_flagged: Mapped[bool] = mapped_column(Boolean, default=False)
    flagged_exercise_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    pain_area: Mapped[str | None] = mapped_column(String(64), nullable=True)
    notes: Mapped[str] = mapped_column(String(280), default="")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PlanAdaptationEvent(Base):
    """Transparent audit trail of why and how a user's WorkoutPlan adapted."""

    __tablename__ = "plan_adaptation_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("pae"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    from_plan_id: Mapped[str | None] = mapped_column(String(64), nullable=True)
    to_plan_id: Mapped[str] = mapped_column(String(64), nullable=False)
    trigger_type: Mapped[str] = mapped_column(String(32), nullable=False)  # initial, progression, deload, pain_substitution, miss_reschedule, equipment_swap, manual_restore
    reason: Mapped[str] = mapped_column(Text, nullable=False)
    changes_summary: Mapped[dict] = mapped_column(JSON, default=dict)
    evidence_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class UserOAuthIdentity(Base):
    """Verified external OAuth subject mapping for Google, Apple/iOS, Facebook, or Instagram Business."""

    __tablename__ = "user_oauth_identities"
    __table_args__ = (UniqueConstraint("provider", "provider_subject", name="uq_oauth_provider_sub"),)

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("oai"))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    provider: Mapped[str] = mapped_column(String(32), nullable=False)
    provider_subject: Mapped[str] = mapped_column(String(190), nullable=False)
    email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class PaymentOrder(Base):
    """Authoritative checkout order binding user_id + plan_id + amount before verification (S0-06)."""

    __tablename__ = "payment_orders"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)  # order_fh_* or Razorpay order_id
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    plan_id: Mapped[str] = mapped_column(String(64), nullable=False)
    amount_inr: Mapped[int] = mapped_column(Integer, nullable=False)
    payment_method: Mapped[str] = mapped_column(String(32), default="upi_autopay")
    status: Mapped[str] = mapped_column(String(24), default="created")  # created, paid, refunded, failed
    gateway_payment_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    paid_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class PaymentWebhookEvent(Base):
    """Idempotent ledger preventing duplicate Razorpay webhook processing (S0-06)."""

    __tablename__ = "payment_webhook_events"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: _uid("pwh"))
    event_id: Mapped[str] = mapped_column(String(120), unique=True, nullable=False, index=True)
    event_type: Mapped[str] = mapped_column(String(64), nullable=False)
    payload: Mapped[dict] = mapped_column(JSON, default=dict)
    processed_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
