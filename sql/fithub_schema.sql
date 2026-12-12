-- ============================================================================
-- DEPRECATED REFERENCE ONLY (S0-05): Canonical schema is managed via
-- backend/app/models.py + backend/alembic migrations (String(64) PKs).
-- Do NOT mount directly into docker-entrypoint-initdb.d for ORM deployments.
-- FitHub Global AI Fitness, Nutrition, Yoga & Coaching Platform
-- Production PostgreSQL / Supabase Schema Reference
-- ============================================================================

create extension if not exists "pgcrypto";

create table if not exists public.users (
    id uuid primary key default gen_random_uuid(),
    email text unique not null,
    password_hash text not null,
    full_name text not null,
    role text not null default 'member' check (role in ('member', 'coach', 'gym_owner', 'studio_admin')),
    subscription_tier text not null default 'free' check (subscription_tier in ('free', 'pro', 'elite')),
    grow_coins integer not null default 120,
    current_streak_days integer not null default 0,
    longest_streak_days integer not null default 0,
    created_at timestamptz not null default now()
);

create table if not exists public.user_profiles (
    user_id uuid primary key references public.users(id) on delete cascade,
    country_code text not null default 'IN',
    gender text not null default 'prefer_not_to_say' check (gender in ('male', 'female', 'non_binary', 'prefer_not_to_say')),
    biological_sex_ref text not null default 'neutral' check (biological_sex_ref in ('male', 'female', 'neutral')),
    body_type text not null default 'mesomorph' check (body_type in ('ectomorph', 'mesomorph', 'endomorph')),
    age integer not null default 28 check (age between 13 and 110),
    height_cm numeric(5,1) not null default 170.0,
    weight_kg numeric(5,1) not null default 70.0,
    target_weight_kg numeric(5,1) not null default 68.0,
    fitness_level text not null default 'beginner' check (fitness_level in ('beginner', 'intermediate', 'advanced')),
    primary_goal text not null default 'recomposition' check (primary_goal in ('fat_loss', 'muscle_gain', 'endurance', 'flexibility', 'general_fitness', 'recomposition')),
    activity_level text not null default 'moderate' check (activity_level in ('sedentary', 'light', 'moderate', 'active', 'athlete')),
    training_location text not null default 'home' check (training_location in ('home', 'gym', 'outdoor', 'studio')),
    available_equipment jsonb not null default '["bodyweight"]'::jsonb,
    diet_preference text not null default 'veg' check (diet_preference in ('veg', 'non_veg', 'vegan', 'eggetarian', 'pescatarian', 'halal')),
    allergies jsonb not null default '[]'::jsonb,
    workout_days_per_week integer not null default 4 check (workout_days_per_week between 1 and 7),
    preferred_duration_min integer not null default 35,
    daily_calorie_target integer not null default 2100,
    protein_target_g integer not null default 130,
    carbs_target_g integer not null default 220,
    fat_target_g integer not null default 65,
    water_target_ml integer not null default 2500,
    updated_at timestamptz not null default now()
);

create table if not exists public.subscription_plans (
    id text primary key,
    name text not null,
    tier_code text not null check (tier_code in ('free', 'pro', 'elite')),
    billing_cycle text not null check (billing_cycle in ('forever', 'monthly', 'annual')),
    price_usd numeric(8,2) not null,
    price_inr integer not null,
    features jsonb not null default '[]'::jsonb
);

create table if not exists public.user_subscriptions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    plan_id text not null references public.subscription_plans(id),
    status text not null default 'active' check (status in ('active', 'trialing', 'canceled', 'expired')),
    provider text not null default 'razorpay_upi_autopay' check (provider in ('direct', 'razorpay_upi_autopay', 'cashfree_autopay', 'razorpay_b2b_autopay', 'b2b_gym_bulk', 'apple_iap', 'google_play', 'stripe')),
    started_at timestamptz not null default now(),
    expires_at timestamptz
);

create table if not exists public.payment_mandates (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    plan_id text not null references public.subscription_plans(id),
    gateway text not null default 'razorpay_upi_autopay',
    mandate_ref text not null,
    payer_handle text not null,
    amount_inr integer not null,
    billing_cycle text not null,
    auto_debit_enabled boolean not null default true,
    merchant_account text not null,
    status text not null default 'active',
    next_debit_at timestamptz not null,
    created_at timestamptz not null default now()
);

create table if not exists public.payment_transactions (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    mandate_id uuid references public.payment_mandates(id) on delete set null,
    plan_id text not null,
    payment_method text not null,
    gross_amount_inr integer not null,
    gateway_fee_inr numeric(8,2) not null default 0,
    net_to_merchant_inr numeric(8,2) not null,
    settlement_status text not null default 'sandbox_pending_kyc',
    gateway_payment_id text not null,
    created_at timestamptz not null default now()
);

create table if not exists public.muscle_recovery_states (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    muscle_group text not null,
    recovery_pct integer not null default 100 check (recovery_pct between 0 and 100),
    last_trained_at timestamptz,
    weekly_sets integer not null default 0,
    unique (user_id, muscle_group)
);

create table if not exists public.exercises (
    id text primary key,
    name text not null,
    section text not null default 'heavy_weight' check (section in ('heavy_weight', 'yoga', 'cardio_hiit', 'bodyweight_mobility')),
    category text not null check (category in ('strength', 'cardio', 'hiit', 'yoga', 'mobility', 'breathwork')),
    primary_muscle text not null,
    secondary_muscles jsonb not null default '[]'::jsonb,
    stabilizer_muscles jsonb not null default '[]'::jsonb,
    equipment text not null default 'bodyweight',
    difficulty text not null default 'beginner' check (difficulty in ('beginner', 'intermediate', 'advanced')),
    form_cues jsonb not null default '[]'::jsonb,
    how_to_perform jsonb not null default '[]'::jsonb,
    common_mistakes jsonb not null default '[]'::jsonb,
    weight_guidance jsonb not null default '{}'::jsonb,
    animation_type text not null default 'press',
    met_value numeric(4,1) not null default 5.0,
    default_sets integer not null default 3,
    default_reps integer not null default 12,
    is_premium boolean not null default false
);

create table if not exists public.workout_routines (
    id uuid primary key default gen_random_uuid(),
    user_id uuid references public.users(id) on delete cascade,
    title text not null,
    section text not null default 'heavy_weight',
    goal_focus text not null,
    source_style text not null default 'Fitbod+NTC+Freeletics',
    duration_min integer not null default 35,
    difficulty text not null default 'beginner',
    exercises_json jsonb not null default '[]'::jsonb,
    is_custom boolean not null default false,
    created_at timestamptz not null default now()
);

create table if not exists public.workout_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    routine_title text not null,
    category text not null default 'strength',
    duration_min integer not null,
    calories_burned integer not null,
    total_volume_kg numeric(10,1) not null default 0,
    energy_score integer not null default 82,
    rpe_avg numeric(3,1) not null default 7.5,
    is_pr_achieved boolean not null default false,
    muscles_worked jsonb not null default '[]'::jsonb,
    sets_detail jsonb not null default '[]'::jsonb,
    logged_at timestamptz not null default now()
);

create table if not exists public.exercise_personal_records (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    exercise_name text not null,
    best_weight_kg numeric(6,1) not null default 0,
    best_reps integer not null default 0,
    estimated_1rm_kg numeric(6,1) not null default 0,
    achieved_at timestamptz not null default now(),
    unique (user_id, exercise_name)
);

create table if not exists public.gps_activities (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    activity_type text not null check (activity_type in ('run', 'ride', 'walk', 'hike')),
    title text not null,
    distance_km numeric(6,2) not null,
    duration_min integer not null,
    avg_pace_min_km numeric(5,2) not null,
    elevation_gain_m integer not null default 0,
    calories_burned integer not null,
    segment_name text,
    is_pr boolean not null default false,
    kudos_count integer not null default 0,
    logged_at timestamptz not null default now()
);

create table if not exists public.studio_classes (
    id text primary key,
    title text not null,
    instructor_name text not null,
    discipline text not null check (discipline in ('yoga', 'hiit', 'strength', 'dance', 'boxing', 'breathwork', 'pilates')),
    level text not null check (level in ('beginner', 'intermediate', 'advanced', 'all_levels')),
    duration_min integer not null,
    schedule_label text not null,
    is_live boolean not null default false,
    is_premium boolean not null default false,
    calories_est integer not null default 220,
    description text not null
);

create table if not exists public.class_bookings (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    class_id text not null references public.studio_classes(id) on delete cascade,
    status text not null default 'booked' check (status in ('booked', 'completed', 'canceled')),
    booked_at timestamptz not null default now()
);

create table if not exists public.foods (
    id text primary key,
    name text not null,
    country_code text not null default 'IN',
    cuisine_region text not null default 'India',
    meal_slot_hint text not null default 'lunch',
    serving_label text not null,
    calories_kcal integer not null,
    protein_g numeric(5,1) not null,
    carbs_g numeric(5,1) not null,
    fat_g numeric(5,1) not null,
    fiber_g numeric(5,1) not null default 2.0,
    diet_tags jsonb not null default '["veg","non_veg"]'::jsonb,
    allergens jsonb not null default '[]'::jsonb,
    barcode text
);

create table if not exists public.meal_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    meal_slot text not null check (meal_slot in ('breakfast', 'lunch', 'dinner', 'snack')),
    food_name text not null,
    servings numeric(4,2) not null default 1.0,
    calories_kcal integer not null,
    protein_g numeric(5,1) not null,
    carbs_g numeric(5,1) not null,
    fat_g numeric(5,1) not null,
    source_method text not null default 'search' check (source_method in ('search', 'snap_ai', 'barcode', 'diet_plan')),
    logged_date date not null default current_date,
    created_at timestamptz not null default now()
);

create table if not exists public.daily_habits (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    habit_date date not null default current_date,
    water_ml integer not null default 0,
    steps integer not null default 4200,
    mindful_minutes integer not null default 0,
    sleep_hours numeric(3,1) not null default 7.5,
    unique (user_id, habit_date)
);

create table if not exists public.body_measurements (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    weight_kg numeric(5,1) not null,
    body_fat_pct numeric(4,1),
    waist_cm numeric(5,1),
    measured_at date not null default current_date
);

create table if not exists public.womens_wellness_logs (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    life_stage text not null default 'reproductive',
    cycle_phase text not null default 'follicular',
    comfort_mode boolean not null default false,
    notes text default '',
    logged_at timestamptz not null default now()
);

create table if not exists public.ai_coach_messages (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    sender text not null check (sender in ('user', 'coach')),
    message text not null,
    suggested_action text,
    created_at timestamptz not null default now()
);

create table if not exists public.human_coaches (
    id text primary key,
    name text not null,
    specialty text not null,
    certifications text not null,
    rating numeric(2,1) not null default 4.9,
    transformations_count integer not null default 120,
    monthly_fee_usd integer not null default 49,
    bio text not null
);

create table if not exists public.coach_bookings (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    coach_id text not null references public.human_coaches(id) on delete cascade,
    goal_note text not null,
    status text not null default 'requested',
    created_at timestamptz not null default now()
);

create table if not exists public.challenges (
    id text primary key,
    title text not null,
    category text not null,
    duration_days integer not null,
    reward_coins integer not null,
    target_metric text not null,
    target_value integer not null,
    is_premium boolean not null default false
);

create table if not exists public.challenge_joins (
    id uuid primary key default gen_random_uuid(),
    challenge_id text not null references public.challenges(id) on delete cascade,
    user_id uuid not null references public.users(id) on delete cascade,
    progress integer not null default 0,
    joined_at timestamptz not null default now(),
    unique (challenge_id, user_id)
);

create table if not exists public.community_posts (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    author_name text not null,
    post_type text not null default 'workout',
    caption text not null,
    metric_badge text not null default '',
    kudos_count integer not null default 0,
    created_at timestamptz not null default now()
);

create table if not exists public.gym_partners (
    id uuid primary key default gen_random_uuid(),
    gym_name text not null,
    partner_code text unique not null,
    city text not null default 'Mumbai',
    owner_user_id uuid references public.users(id) on delete set null,
    owner_name text not null,
    owner_email text not null,
    owner_phone text not null default '',
    pricing_model text not null default 'flat_bundle' check (pricing_model in ('flat_bundle', 'per_seat')),
    seat_limit integer not null default 100 check (seat_limit >= 1),
    custom_deal_price_inr integer not null default 4999 check (custom_deal_price_inr >= 0),
    custom_per_seat_inr numeric(8,2) not null default 49.0 check (custom_per_seat_inr >= 0),
    discount_pct numeric(5,2) not null default 0.0 check (discount_pct >= 0 and discount_pct <= 95),
    final_deal_price_inr integer not null default 4999 check (final_deal_price_inr >= 0),
    billing_cycle text not null default 'monthly' check (billing_cycle in ('monthly', 'annual')),
    included_tier text not null default 'pro' check (included_tier in ('pro', 'elite')),
    offer_title text not null default 'Custom Bulk Gym Offer',
    custom_terms text not null default '',
    auto_debit_enabled boolean not null default true,
    payment_status text not null default 'pending',
    status text not null default 'active' check (status in ('draft', 'active', 'paused')),
    next_billing_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create table if not exists public.gym_member_passes (
    id uuid primary key default gen_random_uuid(),
    gym_id uuid not null references public.gym_partners(id) on delete cascade,
    pass_code text unique not null,
    batch_label text not null default 'Member Access Pass',
    assigned_email text,
    max_uses integer not null default 1 check (max_uses >= 1),
    uses_count integer not null default 0,
    status text not null default 'active' check (status in ('active', 'exhausted', 'revoked')),
    created_at timestamptz not null default now()
);

create table if not exists public.gym_memberships (
    id uuid primary key default gen_random_uuid(),
    gym_id uuid not null references public.gym_partners(id) on delete cascade,
    user_id uuid references public.users(id) on delete set null,
    member_email text not null,
    member_name text not null default '',
    pass_code_used text,
    seat_note text not null default '',
    status text not null default 'active' check (status in ('pending_signup', 'active', 'revoked')),
    claimed_at timestamptz not null default now(),
    revoked_at timestamptz,
    unique (gym_id, member_email)
);

alter table public.users enable row level security;
alter table public.user_profiles enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.muscle_recovery_states enable row level security;
alter table public.workout_routines enable row level security;
alter table public.workout_logs enable row level security;
alter table public.exercise_personal_records enable row level security;
alter table public.gps_activities enable row level security;
alter table public.class_bookings enable row level security;
alter table public.meal_logs enable row level security;
alter table public.daily_habits enable row level security;
alter table public.body_measurements enable row level security;
alter table public.womens_wellness_logs enable row level security;
alter table public.ai_coach_messages enable row level security;
alter table public.coach_bookings enable row level security;
alter table public.challenge_joins enable row level security;
alter table public.community_posts enable row level security;
alter table public.gym_partners enable row level security;
alter table public.gym_member_passes enable row level security;
alter table public.gym_memberships enable row level security;
