from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=6, max_length=128)
    full_name: str = Field(min_length=2, max_length=100)
    country_code: str = Field(default="IN")
    gender: str = Field(default="prefer_not_to_say")
    body_type: str = Field(default="mesomorph")
    diet_preference: str = Field(default="veg")
    fitness_level: str = Field(default="beginner")
    primary_goal: str = Field(default="recomposition")
    age: int = Field(default=28, ge=13, le=100)
    height_cm: float = Field(default=170.0, ge=100, le=240)
    weight_kg: float = Field(default=70.0, ge=30, le=280)
    gym_code: Optional[str] = Field(default=None, max_length=48)


class LoginRequest(BaseModel):
    email: str
    password: str


class ProfileUpdateRequest(BaseModel):
    country_code: Optional[str] = None
    gender: Optional[str] = None
    biological_sex_ref: Optional[str] = None
    body_type: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=13, le=100)
    height_cm: Optional[float] = Field(default=None, ge=100, le=240)
    weight_kg: Optional[float] = Field(default=None, ge=30, le=280)
    target_weight_kg: Optional[float] = Field(default=None, ge=30, le=280)
    fitness_level: Optional[str] = None
    primary_goal: Optional[str] = None
    activity_level: Optional[str] = None
    training_location: Optional[str] = None
    available_equipment: Optional[List[str]] = None
    diet_preference: Optional[str] = None
    allergies: Optional[List[str]] = None
    workout_days_per_week: Optional[int] = Field(default=None, ge=1, le=7)
    preferred_duration_min: Optional[int] = Field(default=None, ge=10, le=120)


class DietPlanRequest(BaseModel):
    country_code: Optional[str] = None
    diet_type: Optional[str] = None  # veg, non_veg, vegan, eggetarian, pescatarian, halal
    body_type: Optional[str] = None  # ectomorph, mesomorph, endomorph
    weight_kg: Optional[float] = Field(default=None, ge=30, le=280)
    height_cm: Optional[float] = Field(default=None, ge=100, le=240)
    age: Optional[int] = Field(default=None, ge=13, le=100)
    gender: Optional[str] = None
    primary_goal: Optional[str] = None
    activity_level: Optional[str] = None
    save_to_profile: bool = True


class SubscriptionSwitchRequest(BaseModel):
    plan_id: str


class CheckoutCreateOrderRequest(BaseModel):
    plan_id: str = Field(default="plan-pro-monthly")
    payment_method: str = Field(default="upi_autopay")  # upi_autopay, card_emandate


class CheckoutVerifyRequest(BaseModel):
    plan_id: str
    order_id: str
    payment_id: str = Field(default="pay_sandbox_ok")
    signature: str = Field(default="sandbox_sig")
    payment_method: str = Field(default="upi_autopay")
    payer_handle: str = Field(default="user@upi", max_length=120)
    auto_debit_consent: bool = Field(default=True)


class GenerateWorkoutRequest(BaseModel):
    section: str = Field(default="all")  # all, heavy_weight, yoga, cardio_hiit, bodyweight_mobility
    mood_or_adapt: str = Field(default="standard")
    target_duration_min: Optional[int] = Field(default=None, ge=10, le=90)
    focus_muscles: Optional[List[str]] = None


class SetEntry(BaseModel):
    exercise_name: str
    muscle_group: str = "Chest"
    weight_kg: float = Field(default=0.0, ge=0.0, le=500.0)
    reps: int = Field(default=10, ge=1, le=100)
    rpe: float = Field(default=7.5, ge=1.0, le=10.0)


class CompleteWorkoutRequest(BaseModel):
    routine_title: str = Field(min_length=2, max_length=120)
    category: str = Field(default="strength")
    duration_min: int = Field(default=35, ge=5, le=180)
    rpe_avg: float = Field(default=7.5, ge=1.0, le=10.0)
    energy_score: int = Field(default=85, ge=10, le=100)
    sets: List[SetEntry] = Field(default_factory=list)
    share_to_feed: bool = True


class SaveCustomRoutineRequest(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    section: str = Field(default="heavy_weight")
    goal_focus: str = Field(default="Custom Split")
    duration_min: int = Field(default=40, ge=10, le=120)
    exercises: List[dict] = Field(default_factory=list)


class GpsActivityRequest(BaseModel):
    activity_type: str = Field(default="run")
    title: str = Field(min_length=2, max_length=120)
    distance_km: float = Field(gt=0.1, le=250.0)
    duration_min: int = Field(ge=1, le=720)
    elevation_gain_m: int = Field(default=40, ge=0, le=8000)
    segment_name: str = Field(default="FitHub Park Loop")
    share_to_feed: bool = True


class MealLogRequest(BaseModel):
    meal_slot: str = Field(default="lunch")
    food_name: str = Field(min_length=2, max_length=140)
    servings: float = Field(default=1.0, gt=0.1, le=10.0)
    calories_kcal: int = Field(ge=0, le=5000)
    protein_g: float = Field(ge=0, le=300)
    carbs_g: float = Field(ge=0, le=500)
    fat_g: float = Field(ge=0, le=250)
    source_method: str = Field(default="search")


class SnapMealRequest(BaseModel):
    plate_description: str = Field(min_length=2, max_length=300)
    meal_slot: str = Field(default="lunch")


class HabitUpdateRequest(BaseModel):
    water_delta_ml: int = Field(default=0, ge=-1000, le=2000)
    steps_delta: int = Field(default=0, ge=0, le=50000)
    mindful_minutes_delta: int = Field(default=0, ge=0, le=180)
    sleep_hours: Optional[float] = Field(default=None, ge=1.0, le=16.0)


class BodyMeasurementRequest(BaseModel):
    weight_kg: float = Field(gt=30, le=280)
    body_fat_pct: Optional[float] = Field(default=None, ge=3, le=65)
    waist_cm: Optional[float] = Field(default=None, ge=40, le=200)


class WomensWellnessRequest(BaseModel):
    life_stage: str = Field(default="reproductive")
    cycle_phase: str = Field(default="follicular")
    comfort_mode: bool = False
    notes: str = ""


class CoachChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1200)


class CoachBookRequest(BaseModel):
    coach_id: str
    goal_note: str = Field(default="12-Week Transformation & Macros", max_length=240)


class CreatePostRequest(BaseModel):
    caption: str = Field(min_length=2, max_length=300)
    post_type: str = Field(default="milestone")
    metric_badge: str = Field(default="")


class StudioExerciseCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    section: str = "heavy_weight"
    category: str = "strength"
    primary_muscle: str = "Chest"
    equipment: str = "dumbbell"
    difficulty: str = "beginner"
    default_sets: int = 3
    default_reps: int = 12


class StudioFoodCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    country_code: str = "IN"
    cuisine_region: str = "India"
    meal_slot_hint: str = "lunch"
    serving_label: str = "1 bowl"
    calories_kcal: int = Field(ge=10, le=3000)
    protein_g: float = Field(ge=0, le=200)
    carbs_g: float = Field(ge=0, le=300)
    fat_g: float = Field(ge=0, le=200)
    diet_tags: List[str] = Field(default_factory=lambda: ["veg", "non_veg"])


class StudioClassCreate(BaseModel):
    title: str = Field(min_length=2, max_length=120)
    instructor_name: str = Field(min_length=2, max_length=80)
    discipline: str = "yoga"
    level: str = "all_levels"
    duration_min: int = Field(default=30, ge=5, le=120)
    schedule_label: str = "On-Demand · Anytime"
    is_premium: bool = False
    calories_est: int = 180
    description: str = ""


class GymDealCreateRequest(BaseModel):
    gym_name: str = Field(min_length=2, max_length=140)
    partner_code: Optional[str] = Field(default=None, max_length=40)
    city: str = Field(default="Mumbai", max_length=80)
    owner_name: str = Field(min_length=2, max_length=120)
    owner_email: str = Field(min_length=4, max_length=255)
    owner_phone: str = Field(default="", max_length=40)
    pricing_model: str = Field(default="flat_bundle")  # flat_bundle, per_seat
    seat_limit: int = Field(default=100, ge=1, le=50000)
    custom_deal_price_inr: int = Field(default=4999, ge=0, le=50000000)
    custom_per_seat_inr: float = Field(default=49.0, ge=0.0, le=10000.0)
    discount_pct: float = Field(default=0.0, ge=0.0, le=95.0)
    billing_cycle: str = Field(default="monthly")  # monthly, annual
    included_tier: str = Field(default="pro")  # pro, elite
    offer_title: str = Field(default="Custom Bulk Gym Offer", max_length=160)
    custom_terms: str = Field(default="", max_length=1500)
    auto_debit_enabled: bool = True
    status: str = Field(default="active")  # draft, active, paused


class GymDealUpdateRequest(BaseModel):
    gym_name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    city: Optional[str] = Field(default=None, max_length=80)
    owner_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    owner_email: Optional[str] = Field(default=None, min_length=4, max_length=255)
    owner_phone: Optional[str] = Field(default=None, max_length=40)
    pricing_model: Optional[str] = None
    seat_limit: Optional[int] = Field(default=None, ge=1, le=50000)
    custom_deal_price_inr: Optional[int] = Field(default=None, ge=0, le=50000000)
    custom_per_seat_inr: Optional[float] = Field(default=None, ge=0.0, le=10000.0)
    discount_pct: Optional[float] = Field(default=None, ge=0.0, le=95.0)
    billing_cycle: Optional[str] = None
    included_tier: Optional[str] = None
    offer_title: Optional[str] = Field(default=None, max_length=160)
    custom_terms: Optional[str] = Field(default=None, max_length=1500)
    auto_debit_enabled: Optional[bool] = None
    status: Optional[str] = None
    payment_status: Optional[str] = None


class GymPassGenerateRequest(BaseModel):
    quantity: int = Field(default=5, ge=1, le=100)
    max_uses: int = Field(default=1, ge=1, le=5000)
    batch_label: str = Field(default="Member Access Pass", max_length=80)
    custom_code: Optional[str] = Field(default=None, max_length=48)


class GymAssignMemberRequest(BaseModel):
    member_email: str = Field(min_length=4, max_length=255)
    member_name: str = Field(default="", max_length=120)
    seat_note: str = Field(default="Direct Gym Desk Enrollment", max_length=120)


class GymRedeemCodeRequest(BaseModel):
    pass_code: str = Field(min_length=3, max_length=48)


class GymDealPayRequest(BaseModel):
    payment_method: str = Field(default="upi_autopay")
    payer_handle: str = Field(default="gymowner@upi", max_length=120)
    auto_debit_consent: bool = Field(default=True)
