from __future__ import annotations

import datetime as dt

from sqlalchemy.orm import Session

from .engines.gym_deals import compute_gym_deal_pricing
from .engines.physiology import MUSCLE_GROUPS, compute_bmr_tdee_and_macros
from .models import (
    AiCoachMessage,
    BodyMeasurement,
    Challenge,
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
    StudioClass,
    SubscriptionPlan,
    User,
    UserProfile,
    UserSubscription,
    WomensWellnessLog,
    WorkoutLog,
    WorkoutRoutine,
)
from .security import hash_password


def seed_fithub_if_empty(db: Session) -> None:
    if db.query(SubscriptionPlan).count() > 0:
        return

    # 1. Subscription Plans
    plans = [
        SubscriptionPlan(
            id="plan-free",
            name="FitHub Free",
            tier_code="free",
            billing_cycle="forever",
            price_usd=0.0,
            price_inr=0,
            features=[
                "Unlimited workout & meal logging + Calorie Ring",
                "Organized Heavy Weight, Yoga, HIIT & Bodyweight sections",
                "Personalized Country & Body-Type Diet Planner",
                "Up to 3 custom saved routines & 5 AI Coach chats/day",
                "Challenges & GrowCoins community rewards",
            ],
        ),
        SubscriptionPlan(
            id="plan-pro-monthly",
            name="FitHub Pro Monthly",
            tier_code="pro",
            billing_cycle="monthly",
            price_usd=1.99,
            price_inr=99,
            features=[
                "Unlimited 24/7 FitHub AI Personal Coach",
                "Unlimited Snap AI Plate Meal Analyzer",
                "3D Kinesiology Common Mistakes & Muscle Recovery AI",
                "Unlimited Custom Routines & Live Studio Classes",
            ],
        ),
        SubscriptionPlan(
            id="plan-pro-annual",
            name="FitHub Pro Yearly (Save ₹89)",
            tier_code="pro",
            billing_cycle="annual",
            price_usd=14.99,
            price_inr=1099,
            features=[
                "Everything in FitHub Pro Monthly for 12 Months",
                "Best Value — Auto-Debits ₹1,099 Once Yearly",
                "Priority 12-Week Transformation Challenges",
            ],
        ),
        SubscriptionPlan(
            id="plan-elite-coach",
            name="FitHub Elite + Human Coach",
            tier_code="elite",
            billing_cycle="monthly",
            price_usd=24.99,
            price_inr=1999,
            features=[
                "Everything in FitHub Pro Yearly",
                "Dedicated Certified Human Coach",
                "Weekly Form Review & Custom Diet Resets",
            ],
        ),
    ]
    db.add_all(plans)

    # 2. Categorized Exercises (Heavy Weight | Yoga | Cardio & HIIT | Bodyweight & Mobility)
    exercises = [
        # Heavy Weight & Gym Strength
        Exercise(id="ex-bb-bench", name="Barbell Bench Press", section="heavy_weight", category="strength", primary_muscle="Chest", secondary_muscles=["Arms", "Shoulders"], stabilizer_muscles=["Core", "Back"], equipment="barbell", difficulty="intermediate", form_cues=["Retract shoulder blades into bench", "Lower bar cleanly to mid-chest"], how_to_perform=["Setup: Lie flat, plant feet firmly, arch upper back slightly, grip bar just outside shoulder width.", "Execution: Lower bar under control for 2s to mid-chest with elbows tucked ~45°.", "Drive & Breath: Exhale as you press straight up over shoulders without bouncing."], common_mistakes=[{"mistake": "Flaring elbows 90° out", "fix": "Tuck elbows to ~45° to protect shoulder rotator cuffs."}, {"mistake": "Bouncing bar off chest", "fix": "Pause lightly at chest for 0.5s before pressing."}], weight_guidance={"beginner": "Empty Bar (20 kg) – 30 kg", "intermediate": "45 – 75 kg", "advanced": "85 – 120+ kg"}, animation_type="press", met_value=6.5, default_sets=4, default_reps=8),
        Exercise(id="ex-bb-squat", name="Barbell Back Squat", section="heavy_weight", category="strength", primary_muscle="Quads", secondary_muscles=["Glutes", "Core"], stabilizer_muscles=["Back", "Hamstrings"], equipment="barbell", difficulty="advanced", form_cues=["Deep core brace before descent", "Drive smoothly through whole foot"], how_to_perform=["Setup: Rest bar across upper traps, feet shoulder-width, toes slightly out.", "Execution: Take a deep breath, sit hips back and down until thighs are parallel.", "Drive: Push evenly through mid-foot and heel, keeping chest proud."], common_mistakes=[{"mistake": "Knees caving inward (valgus)", "fix": "Actively push knees out in line with second toes."}, {"mistake": "Rounding lower back at bottom", "fix": "Brace abs hard and stop just above pelvic tuck."}], weight_guidance={"beginner": "Goblet/Empty Bar (15–30 kg)", "intermediate": "50 – 85 kg", "advanced": "95 – 150+ kg"}, animation_type="squat", met_value=7.8, default_sets=4, default_reps=6),
        Exercise(id="ex-bb-deadlift", name="Conventional / Trap Deadlift", section="heavy_weight", category="strength", primary_muscle="Hamstrings", secondary_muscles=["Back", "Glutes"], stabilizer_muscles=["Core", "Arms"], equipment="barbell", difficulty="advanced", form_cues=["Neutral spine, push floor away with legs"], how_to_perform=["Setup: Stand mid-foot under bar, hinge hips back, grip bar just outside knees.", "Execution: Pull slack out of bar, flatten lats, push the floor away with legs.", "Lockout: Drive hips smoothly into bar without hyperextending lower back."], common_mistakes=[{"mistake": "Rounding lumbar spine on liftoff", "fix": "Pack lats ('squeeze oranges in armpits') before pulling."}, {"mistake": "Jerking the bar off the floor", "fix": "Build steady tension first, then accelerate smoothly."}], weight_guidance={"beginner": "30 – 50 kg (RDL/Trap Bar)", "intermediate": "65 – 110 kg", "advanced": "120 – 190+ kg"}, animation_type="hinge", met_value=8.0, default_sets=3, default_reps=5),
        Exercise(id="ex-db-incline", name="Incline Dumbbell Press", section="heavy_weight", category="strength", primary_muscle="Chest", secondary_muscles=["Shoulders", "Arms"], stabilizer_muscles=["Core"], equipment="dumbbell", difficulty="intermediate", form_cues=["Bench at 30 deg, controlled 2s lower"], animation_type="press", met_value=6.2, default_sets=4, default_reps=10),
        Exercise(id="ex-db-ohp", name="Seated Dumbbell Shoulder Press", section="heavy_weight", category="strength", primary_muscle="Shoulders", secondary_muscles=["Arms"], stabilizer_muscles=["Core"], equipment="dumbbell", difficulty="beginner", form_cues=["Brace core without flaring ribs"], animation_type="press", met_value=5.8, default_sets=3, default_reps=10),
        Exercise(id="ex-db-row", name="One-Arm Dumbbell Row", section="heavy_weight", category="strength", primary_muscle="Back", secondary_muscles=["Arms"], stabilizer_muscles=["Core", "Shoulders"], equipment="dumbbell", difficulty="beginner", form_cues=["Pull elbow toward hip cleanly"], animation_type="row", met_value=6.0, default_sets=3, default_reps=12),
        Exercise(id="ex-goblet", name="Heavy Goblet Squat", section="heavy_weight", category="strength", primary_muscle="Quads", secondary_muscles=["Glutes", "Core"], stabilizer_muscles=["Back"], equipment="dumbbell", difficulty="beginner", form_cues=["Chest tall, knees track smoothly over toes"], animation_type="squat", met_value=6.4, default_sets=3, default_reps=12),
        Exercise(id="ex-rdl", name="Dumbbell Romanian Deadlift", section="heavy_weight", category="strength", primary_muscle="Hamstrings", secondary_muscles=["Glutes", "Back"], stabilizer_muscles=["Core"], equipment="dumbbell", difficulty="beginner", form_cues=["Hinge hips straight back, soft knees"], animation_type="hinge", met_value=6.2, default_sets=3, default_reps=10),
        Exercise(id="ex-curl", name="Dumbbell Bicep Curls", section="heavy_weight", category="strength", primary_muscle="Arms", secondary_muscles=[], stabilizer_muscles=["Core", "Shoulders"], equipment="dumbbell", difficulty="beginner", form_cues=["Keep elbows softly tucked by torso"], animation_type="curl", met_value=4.5, default_sets=3, default_reps=12),
        Exercise(id="ex-tricep", name="Overhead Tricep Extension", section="heavy_weight", category="strength", primary_muscle="Arms", secondary_muscles=[], stabilizer_muscles=["Core", "Shoulders"], equipment="dumbbell", difficulty="beginner", form_cues=["Full stretch behind head, controlled lock"], animation_type="press", met_value=4.6, default_sets=3, default_reps=12),

        # Yoga & Pranayama Breathwork
        Exercise(id="ex-surya", name="Surya Namaskar (Sun Salutation)", section="yoga", category="yoga", primary_muscle="Back", secondary_muscles=["Core", "Hamstrings", "Shoulders"], stabilizer_muscles=["Glutes"], equipment="mat", difficulty="beginner", form_cues=["Flow smoothly on slow nasal breaths"], how_to_perform=["Start: Stand tall in Pranamasana, inhale arms overhead.", "Flow: Exhale fold forward, step back to Plank, lower cleanly, lift to Cobra/Up-Dog.", "Reset: Exhale to Downward Dog for 3 deep breaths, step forward."], common_mistakes=[{"mistake": "Holding breath between poses", "fix": "Match each transition cleanly to one inhale or exhale."}], animation_type="yoga", met_value=3.8, default_sets=4, default_reps=5),
        Exercise(id="ex-warrior", name="Warrior II Flow & Hip Opener", section="yoga", category="yoga", primary_muscle="Quads", secondary_muscles=["Glutes", "Shoulders"], stabilizer_muscles=["Core"], equipment="mat", difficulty="beginner", form_cues=["Knee aligned over ankle, shoulders relaxed"], animation_type="yoga", met_value=3.3, default_sets=2, default_reps=8),
        Exercise(id="ex-cobra", name="Bhujangasana (Cobra Spine Lift)", section="yoga", category="yoga", primary_muscle="Back", secondary_muscles=["Core"], stabilizer_muscles=["Glutes"], equipment="mat", difficulty="beginner", form_cues=["Elbows tucked, open collarbones gently"], animation_type="yoga", met_value=2.8, default_sets=3, default_reps=8),
        Exercise(id="ex-boxbreath", name="Box Breathing (4-4-4-4)", section="yoga", category="breathwork", primary_muscle="Core", secondary_muscles=[], stabilizer_muscles=["Back"], equipment="mat", difficulty="beginner", form_cues=["4s Inhale · 4s Hold · 4s Exhale · 4s Rest"], animation_type="breath", met_value=1.5, default_sets=4, default_reps=4),
        Exercise(id="ex-anulom", name="Anulom Vilom Pranayama", section="yoga", category="breathwork", primary_muscle="Core", secondary_muscles=[], stabilizer_muscles=["Back"], equipment="mat", difficulty="beginner", form_cues=["Alternate nostril calm nasal rhythm"], animation_type="breath", met_value=1.5, default_sets=3, default_reps=6),

        # HIIT & Studio Conditioning
        Exercise(id="ex-kb-swing", name="Kettlebell Explosive Swing", section="cardio_hiit", category="hiit", primary_muscle="Glutes", secondary_muscles=["Hamstrings", "Core"], stabilizer_muscles=["Back", "Shoulders"], equipment="kettlebell", difficulty="intermediate", form_cues=["Crisp hip snap, arms guide bell"], animation_type="hinge", met_value=8.8, default_sets=4, default_reps=15),
        Exercise(id="ex-mclimber", name="Mountain Climbers", section="cardio_hiit", category="hiit", primary_muscle="Core", secondary_muscles=["Quads", "Shoulders"], stabilizer_muscles=["Chest"], equipment="bodyweight", difficulty="beginner", form_cues=["Shoulders stacked over wrists"], animation_type="hiit", met_value=8.5, default_sets=3, default_reps=30),
        Exercise(id="ex-burpee", name="Athletic Burpees", section="cardio_hiit", category="hiit", primary_muscle="Quads", secondary_muscles=["Chest", "Core"], stabilizer_muscles=["Shoulders"], equipment="bodyweight", difficulty="intermediate", form_cues=["Land lightly on balls of feet"], animation_type="hiit", met_value=9.5, default_sets=3, default_reps=12),
        Exercise(id="ex-shadowbox", name="Interval Shadowboxing Rounds", section="cardio_hiit", category="cardio", primary_muscle="Shoulders", secondary_muscles=["Core", "Arms"], stabilizer_muscles=["Quads"], equipment="bodyweight", difficulty="beginner", form_cues=["Keep guard high, rotate hips with hooks"], animation_type="hiit", met_value=7.8, default_sets=4, default_reps=20),

        # Bodyweight, Home & Mobility
        Exercise(id="ex-pushup", name="Controlled Push-Ups", section="bodyweight_mobility", category="strength", primary_muscle="Chest", secondary_muscles=["Arms", "Shoulders"], stabilizer_muscles=["Core"], equipment="bodyweight", difficulty="beginner", form_cues=["Plank line head to heels"], animation_type="press", met_value=6.0, default_sets=3, default_reps=12),
        Exercise(id="ex-pullup", name="Pull-Ups / Inverted Row", section="bodyweight_mobility", category="strength", primary_muscle="Back", secondary_muscles=["Arms"], stabilizer_muscles=["Core"], equipment="bodyweight", difficulty="intermediate", form_cues=["Draw chest toward bar cleanly"], animation_type="row", met_value=7.5, default_sets=3, default_reps=8),
        Exercise(id="ex-bw-squat", name="Bodyweight Tempo Squat", section="bodyweight_mobility", category="strength", primary_muscle="Quads", secondary_muscles=["Glutes"], stabilizer_muscles=["Core"], equipment="bodyweight", difficulty="beginner", form_cues=["Slow 2-second lower"], animation_type="squat", met_value=5.5, default_sets=3, default_reps=15),
        Exercise(id="ex-hipthrust", name="Glute Bridge Hold", section="bodyweight_mobility", category="strength", primary_muscle="Glutes", secondary_muscles=["Hamstrings"], stabilizer_muscles=["Core"], equipment="bodyweight", difficulty="beginner", form_cues=["Drive heels, squeeze glutes at peak"], animation_type="hinge", met_value=5.2, default_sets=3, default_reps=15),
        Exercise(id="ex-plank", name="Forearm Plank & Cat-Cow Flow", section="bodyweight_mobility", category="mobility", primary_muscle="Core", secondary_muscles=["Back"], stabilizer_muscles=["Shoulders"], equipment="bodyweight", difficulty="beginner", form_cues=["Brace ribs cleanly, breathe steadily"], animation_type="plank", met_value=4.0, default_sets=3, default_reps=40),
    ]
    db.add_all(exercises)

    # 3. Country-Specific Foods (Veg, Non-Veg, Vegan, Eggetarian, Pescatarian, Halal)
    foods = [
        # INDIA (IN)
        FoodItem(id="fd-in-poha", name="Kanda Poha with Peas", country_code="IN", cuisine_region="India", meal_slot_hint="breakfast", serving_label="1 bowl (220g)", calories_kcal=250, protein_g=6.5, carbs_g=43.0, fat_g=5.5, diet_tags=["veg", "vegan", "non_veg", "halal"], barcode="8901001004"),
        FoodItem(id="fd-in-besan", name="Besan Paneer Chilla (2 pcs)", country_code="IN", cuisine_region="India", meal_slot_hint="breakfast", serving_label="2 medium chillas", calories_kcal=285, protein_g=16.5, carbs_g=29.0, fat_g=10.5, diet_tags=["veg", "non_veg", "halal"], allergens=["dairy"], barcode="8901001005"),
        FoodItem(id="fd-in-idli", name="Steamed Idli & Sambar", country_code="IN", cuisine_region="India", meal_slot_hint="breakfast", serving_label="3 idlis + bowl", calories_kcal=260, protein_g=9.5, carbs_g=48.0, fat_g=2.5, diet_tags=["veg", "vegan", "non_veg", "halal"], barcode="8901001003"),
        FoodItem(id="fd-in-eggbhurji", name="Masala Egg Bhurji & 2 Rotis", country_code="IN", cuisine_region="India", meal_slot_hint="breakfast", serving_label="3 eggs + 2 rotis", calories_kcal=390, protein_g=24.0, carbs_g=36.0, fat_g=16.0, diet_tags=["eggetarian", "non_veg", "halal"]),
        FoodItem(id="fd-in-dalroti", name="Yellow Dal Tadka + 2 Phulkas", country_code="IN", cuisine_region="India", meal_slot_hint="lunch", serving_label="1 bowl + 2 rotis", calories_kcal=365, protein_g=16.5, carbs_g=60.0, fat_g=6.2, diet_tags=["veg", "vegan", "non_veg", "halal"], allergens=["gluten"], barcode="8901001001"),
        FoodItem(id="fd-in-paneer", name="Grilled Paneer Tikka & Salad", country_code="IN", cuisine_region="India", meal_slot_hint="dinner", serving_label="180g + veggies", calories_kcal=335, protein_g=24.0, carbs_g=10.0, fat_g=22.0, diet_tags=["veg", "non_veg"], allergens=["dairy"], barcode="8901001002"),
        FoodItem(id="fd-in-rajma", name="Rajma Masala & Brown Rice", country_code="IN", cuisine_region="India", meal_slot_hint="lunch", serving_label="1 bowl (300g)", calories_kcal=390, protein_g=15.0, carbs_g=66.0, fat_g=6.5, diet_tags=["veg", "vegan", "non_veg", "halal"]),
        FoodItem(id="fd-in-tandoori", name="Tandoori Chicken & Mint Chutney", country_code="IN", cuisine_region="India", meal_slot_hint="lunch", serving_label="200g + greens", calories_kcal=320, protein_g=44.0, carbs_g=6.0, fat_g=11.0, diet_tags=["non_veg", "halal"], barcode="8901001007"),
        FoodItem(id="fd-in-sprouts", name="Moong Sprouts Masala Chaat", country_code="IN", cuisine_region="India", meal_slot_hint="snack", serving_label="1 bowl (150g)", calories_kcal=165, protein_g=11.5, carbs_g=24.0, fat_g=2.0, diet_tags=["veg", "vegan", "non_veg", "halal"], barcode="8901001009"),
        FoodItem(id="fd-in-soya", name="High-Protein Soya Chunk Bhurji", country_code="IN", cuisine_region="India", meal_slot_hint="dinner", serving_label="180g cooked", calories_kcal=290, protein_g=32.0, carbs_g=22.0, fat_g=7.0, diet_tags=["veg", "vegan", "non_veg", "halal"], allergens=["soy"]),

        # USA (US)
        FoodItem(id="fd-us-oats", name="Steel-Cut Oats, Berries & Chia", country_code="US", cuisine_region="United States", meal_slot_hint="breakfast", serving_label="1 large bowl", calories_kcal=310, protein_g=11.0, carbs_g=49.0, fat_g=7.5, diet_tags=["veg", "vegan", "non_veg", "halal"], barcode="8901002001"),
        FoodItem(id="fd-us-chicken", name="Grilled Chicken Quinoa Power Bowl", country_code="US", cuisine_region="United States", meal_slot_hint="lunch", serving_label="320g bowl", calories_kcal=440, protein_g=43.0, carbs_g=38.0, fat_g=12.0, diet_tags=["non_veg", "halal"]),
        FoodItem(id="fd-us-tofu", name="Roasted Black Bean & Tofu Burrito Bowl", country_code="US", cuisine_region="United States", meal_slot_hint="lunch", serving_label="320g bowl", calories_kcal=390, protein_g=24.0, carbs_g=48.0, fat_g=11.0, diet_tags=["veg", "vegan", "non_veg", "halal"], allergens=["soy"]),
        FoodItem(id="fd-us-greek", name="Greek Yogurt Parfait & Almonds", country_code="US", cuisine_region="United States", meal_slot_hint="snack", serving_label="200g cup", calories_kcal=210, protein_g=20.0, carbs_g=16.0, fat_g=7.0, diet_tags=["veg", "non_veg"], allergens=["dairy"], barcode="8901002002"),
        FoodItem(id="fd-us-salmon", name="Baked Atlantic Salmon & Asparagus", country_code="US", cuisine_region="United States", meal_slot_hint="dinner", serving_label="180g + greens", calories_kcal=370, protein_g=36.0, carbs_g=10.0, fat_g=20.0, diet_tags=["pescatarian", "non_veg", "halal"], allergens=["fish"]),

        # UK (GB)
        FoodItem(id="fd-gb-porridge", name="Scottish Oat Porridge & Flax", country_code="GB", cuisine_region="United Kingdom", meal_slot_hint="breakfast", serving_label="1 bowl", calories_kcal=290, protein_g=10.0, carbs_g=48.0, fat_g=6.0, diet_tags=["veg", "vegan", "non_veg"]),
        FoodItem(id="fd-gb-cod", name="Baked Cod, Peas & New Potatoes", country_code="GB", cuisine_region="United Kingdom", meal_slot_hint="dinner", serving_label="1 plate", calories_kcal=360, protein_g=34.0, carbs_g=36.0, fat_g=8.0, diet_tags=["pescatarian", "non_veg"], allergens=["fish"]),
        FoodItem(id="fd-gb-lentil", name="British Roast Vegetable & Lentil Cottage Pie", country_code="GB", cuisine_region="United Kingdom", meal_slot_hint="lunch", serving_label="1 serving", calories_kcal=350, protein_g=16.0, carbs_g=52.0, fat_g=8.0, diet_tags=["veg", "vegan", "non_veg"]),

        # UAE / Middle East (AE)
        FoodItem(id="fd-ae-shakshuka", name="Poached Egg Shakshuka & Pita", country_code="AE", cuisine_region="UAE / Middle East", meal_slot_hint="breakfast", serving_label="2 eggs + sauce", calories_kcal=310, protein_g=17.0, carbs_g=28.0, fat_g=14.0, diet_tags=["eggetarian", "veg", "non_veg", "halal"], allergens=["egg"]),
        FoodItem(id="fd-ae-chicken", name="Halal Chicken Shawarma Salad & Hummus", country_code="AE", cuisine_region="UAE / Middle East", meal_slot_hint="lunch", serving_label="1 bowl", calories_kcal=410, protein_g=38.0, carbs_g=26.0, fat_g=16.0, diet_tags=["non_veg", "halal"]),
        FoodItem(id="fd-ae-falafel", name="Baked Chickpea Falafel & Tabbouleh Bowl", country_code="AE", cuisine_region="UAE / Middle East", meal_slot_hint="dinner", serving_label="1 bowl", calories_kcal=360, protein_g=15.0, carbs_g=48.0, fat_g=12.0, diet_tags=["veg", "vegan", "non_veg", "halal"]),

        # JAPAN (JP)
        FoodItem(id="fd-jp-miso", name="Tofu Miso Soup, Edamame & Rice", country_code="JP", cuisine_region="Japan", meal_slot_hint="breakfast", serving_label="1 set", calories_kcal=310, protein_g=18.0, carbs_g=44.0, fat_g=6.5, diet_tags=["veg", "vegan", "pescatarian", "non_veg"], allergens=["soy"]),
        FoodItem(id="fd-jp-teriyaki", name="Grilled Salmon Teriyaki & Steamed Broccoli", country_code="JP", cuisine_region="Japan", meal_slot_hint="dinner", serving_label="1 bento", calories_kcal=420, protein_g=35.0, carbs_g=32.0, fat_g=16.0, diet_tags=["pescatarian", "non_veg"], allergens=["fish", "soy"]),

        # FRANCE / MEDITERRANEAN (FR)
        FoodItem(id="fd-fr-medbowl", name="Mediterranean Chickpea Ratatouille & Farro", country_code="FR", cuisine_region="France / Mediterranean", meal_slot_hint="lunch", serving_label="1 bowl", calories_kcal=370, protein_g=15.0, carbs_g=54.0, fat_g=10.5, diet_tags=["veg", "vegan", "non_veg"]),
        FoodItem(id="fd-fr-omelette", name="Herb Fines Omelette & Sourdough Toast", country_code="FR", cuisine_region="France / Mediterranean", meal_slot_hint="breakfast", serving_label="2 eggs + slice", calories_kcal=295, protein_g=16.5, carbs_g=24.0, fat_g=14.0, diet_tags=["eggetarian", "veg", "non_veg"], allergens=["egg", "gluten"]),

        # GLOBAL SNACKS & SHAKES
        FoodItem(id="fd-glb-whey", name="FitHub Isolate Protein Scoop", country_code="GLOBAL", cuisine_region="Global", meal_slot_hint="snack", serving_label="1 scoop (32g)", calories_kcal=125, protein_g=25.0, carbs_g=2.5, fat_g=1.5, diet_tags=["veg", "non_veg", "halal"], allergens=["dairy"], barcode="8901234567890"),
        FoodItem(id="fd-glb-plantshake", name="Pea & Hemp Vegan Protein Shake + Banana", country_code="GLOBAL", cuisine_region="Global", meal_slot_hint="snack", serving_label="350 ml", calories_kcal=225, protein_g=24.0, carbs_g=26.0, fat_g=3.0, diet_tags=["veg", "vegan", "non_veg", "halal"], barcode="8909876543210"),
    ]
    db.add_all(foods)

    # 4. Studio Classes
    classes = [
        StudioClass(id="cls-hiit", title="cult.fit Energy HIIT Burn", instructor_name="Coach Kabir", discipline="hiit", level="all_levels", duration_min=30, schedule_label="Live Daily · 07:00 & 19:00", is_live=True, is_premium=False, calories_est=340, description="High-energy intervals with live Energy Score."),
        StudioClass(id="cls-surya", title="Daily Yoga Sunrise Surya Flow", instructor_name="Aarti Menon", discipline="yoga", level="beginner", duration_min=25, schedule_label="Live & On-Demand · 06:30", is_live=True, is_premium=False, calories_est=130, description="Sun salutations & spine flexibility."),
        StudioClass(id="cls-heavy", title="Barbell Club Strength Foundations", instructor_name="Jordan Blake", discipline="strength", level="intermediate", duration_min=45, schedule_label="On-Demand · Gym Split", is_live=False, is_premium=False, calories_est=310, description="Progressive barbell & dumbbell strength."),
        StudioClass(id="cls-dance", title="FitOn Dance Sweat Fiesta", instructor_name="Elena Cruz", discipline="dance", level="all_levels", duration_min=30, schedule_label="On-Demand · Rhythm Cardio", is_live=False, is_premium=False, calories_est=280, description="Uplifting full-body cardio groove."),
        StudioClass(id="cls-prana", title="Daily Yoga Pranayama & Sleep Calm", instructor_name="Aarti Menon", discipline="breathwork", level="all_levels", duration_min=15, schedule_label="Evening Relax · 21:30", is_live=False, is_premium=False, calories_est=45, description="Anulom Vilom & Box Breathing recovery."),
        StudioClass(id="cls-boxing", title="Pro Power Boxing & Conditioning", instructor_name="Coach Kabir", discipline="boxing", level="advanced", duration_min=35, schedule_label="Live Pro Arena · 18:30", is_live=True, is_premium=True, calories_est=410, description="Explosive boxing rounds + core shred."),
    ]
    db.add_all(classes)

    # 5. Coaches & Challenges
    db.add_all([
        HumanCoach(id="hc-rohan", name="Rohan Kulkarni (INFS Gold)", specialty="Indian Vegetarian Fat Loss & Body Recomposition", certifications="INFS Certified · ACE Nutrition", rating=4.9, transformations_count=410, monthly_fee_usd=39, bio="400+ client transformations using home-cooked veg/non-veg macros."),
        HumanCoach(id="hc-elena", name="Elena Rostova (CSCS)", specialty="Heavy Weight Strength & Women's Fitness", certifications="NSCA-CSCS", rating=5.0, transformations_count=290, monthly_fee_usd=49, bio="Barbell strength & cycle-synced recovery plans."),
        HumanCoach(id="hc-meera", name="Meera Iyer (RYT-500)", specialty="Daily Yoga, Back Pain & Pranayama", certifications="Yoga Alliance RYT-500", rating=4.9, transformations_count=520, monthly_fee_usd=29, bio="Flexibility, posture & stress-relief yoga flows."),
    ])
    db.add_all([
        Challenge(id="ch-12wk", title="FitHub 12-Week Transformation Cup", category="transformation", duration_days=84, reward_coins=2000, target_metric="workouts", target_value=48, is_premium=False),
        Challenge(id="ch-yoga21", title="Daily Yoga 21-Day Flexibility & Breath", category="yoga", duration_days=21, reward_coins=600, target_metric="mindful_sessions", target_value=21, is_premium=False),
        Challenge(id="ch-run50", title="50km Monthly Outdoor GPS Challenge", category="endurance", duration_days=30, reward_coins=800, target_metric="distance_km", target_value=50, is_premium=False),
    ])

    db.add_all([
        WorkoutRoutine(id="rt-heavy-push", section="heavy_weight", title="Heavy Push Compound Split", goal_focus="Chest & Shoulders", duration_min=45, difficulty="intermediate", exercises_json=[{"name": "Barbell Bench Press", "sets": 4, "reps": 8, "weight_kg": 70}, {"name": "Incline Dumbbell Press", "sets": 3, "reps": 10, "weight_kg": 22.5}, {"name": "Seated Dumbbell Shoulder Press", "sets": 3, "reps": 10, "weight_kg": 15}]),
        WorkoutRoutine(id="rt-yoga-morning", section="yoga", title="Morning Yoga & Spine Release", goal_focus="Flexibility & Calm", duration_min=25, difficulty="beginner", exercises_json=[{"name": "Surya Namaskar (Sun Salutation)", "sets": 4, "reps": 5, "weight_kg": 0}, {"name": "Warrior II Flow & Hip Opener", "sets": 2, "reps": 8, "weight_kg": 0}, {"name": "Box Breathing (4-4-4-4)", "sets": 4, "reps": 4, "weight_kg": 0}]),
    ])

    # 6. Demo Personas across India, USA, UK/Travel, Yoga & Studio
    pw_hash = hash_password("fithub123")
    now = dt.datetime.now(dt.timezone.utc)
    today = dt.date.today()

    demo_specs = [
        dict(id="demo-aarav", cc="IN", email="aarav@fithub.fit", name="Aarav Sharma (IN · Veg · Free)", role="member", tier="free", plan="plan-free", gender="male", bio_ref="male", bt="endomorph", age=27, h=175, w=80, tw=73, lvl="beginner", goal="fat_loss", act="light", loc="home", eq=["bodyweight", "mat"], diet="veg", allergies=[], days=4, dur=30, coins=240, streak=5),
        dict(id="demo-maya", cc="IN", email="maya@fithub.fit", name="Maya Verma (IN · Yoga & Strength · Pro)", role="member", tier="pro", plan="plan-pro-annual", gender="female", bio_ref="female", bt="mesomorph", age=31, h=163, w=61, tw=58, lvl="intermediate", goal="recomposition", act="moderate", loc="home", eq=["bodyweight", "dumbbell", "mat"], diet="veg", allergies=["peanut"], days=5, dur=35, coins=860, streak=14),
        dict(id="demo-liam", cc="US", email="liam@fithub.fit", name="Liam Carter (US · Non-Veg Heavy · Pro)", role="member", tier="pro", plan="plan-pro-monthly", gender="male", bio_ref="male", bt="ectomorph", age=29, h=183, w=76, tw=82, lvl="advanced", goal="muscle_gain", act="active", loc="gym", eq=["gym", "barbell", "dumbbell", "kettlebell"], diet="non_veg", allergies=[], days=5, dur=50, coins=1340, streak=21),
        dict(id="demo-jordan", cc="GB", email="jordan@fithub.fit", name="Jordan Lee (UK · Vegan Travel · Free)", role="member", tier="free", plan="plan-free", gender="non_binary", bio_ref="neutral", bt="mesomorph", age=25, h=172, w=68, tw=66, lvl="intermediate", goal="endurance", act="moderate", loc="outdoor", eq=["bodyweight"], diet="vegan", allergies=["dairy"], days=4, dur=25, coins=310, streak=7),
        dict(id="demo-creator", cc="IN", email="studio@fithub.fit", name="Coach Ananya (FitHub Platform Owner)", role="studio_admin", tier="elite", plan="plan-elite-coach", gender="female", bio_ref="female", bt="mesomorph", age=33, h=168, w=60, tw=60, lvl="advanced", goal="general_fitness", act="active", loc="studio", eq=["gym", "barbell", "dumbbell", "mat"], diet="non_veg", allergies=[], days=6, dur=45, coins=2500, streak=42),
        dict(id="demo-gym-owner", cc="IN", email="owner@ironpulse.gym", name="Vikram Nair (IronPulse Gym Owner)", role="gym_owner", tier="pro", plan="plan-pro-annual", gender="male", bio_ref="male", bt="mesomorph", age=36, h=178, w=81, tw=78, lvl="advanced", goal="recomposition", act="active", loc="gym", eq=["gym", "barbell", "dumbbell"], diet="non_veg", allergies=[], days=5, dur=45, coins=920, streak=18),
    ]

    for spec in demo_specs:
        db.add(User(id=spec["id"], email=spec["email"], password_hash=pw_hash, full_name=spec["name"], role=spec["role"], subscription_tier=spec["tier"], grow_coins=spec["coins"], current_streak_days=spec["streak"], longest_streak_days=spec["streak"] + 4))
        calc = compute_bmr_tdee_and_macros(gender=spec["gender"], biological_sex_ref=spec["bio_ref"], body_type=spec["bt"], age=spec["age"], height_cm=spec["h"], weight_kg=spec["w"], activity_level=spec["act"], primary_goal=spec["goal"])
        db.add(UserProfile(
            user_id=spec["id"], country_code=spec["cc"], gender=spec["gender"], biological_sex_ref=spec["bio_ref"], body_type=spec["bt"],
            age=spec["age"], height_cm=spec["h"], weight_kg=spec["w"], target_weight_kg=spec["tw"], fitness_level=spec["lvl"],
            primary_goal=spec["goal"], activity_level=spec["act"], training_location=spec["loc"], available_equipment=spec["eq"],
            diet_preference=spec["diet"], allergies=spec["allergies"], workout_days_per_week=spec["days"], preferred_duration_min=spec["dur"],
            daily_calorie_target=calc["daily_calorie_target"], protein_target_g=calc["protein_target_g"], carbs_target_g=calc["carbs_target_g"], fat_target_g=calc["fat_target_g"], water_target_ml=calc["water_target_ml"],
        ))
        db.add(UserSubscription(user_id=spec["id"], plan_id=spec["plan"], status="active", provider="direct"))
        for idx, muscle in enumerate(MUSCLE_GROUPS):
            pct = 62 if (spec["id"] == "demo-liam" and idx in (0, 2)) else (82 if idx in (3, 5) else 98)
            db.add(MuscleRecoveryState(user_id=spec["id"], muscle_group=muscle, recovery_pct=pct, weekly_sets=8 if pct < 85 else 2, last_trained_at=now - dt.timedelta(hours=16 if pct < 85 else 54)))
        db.add(DailyHabit(user_id=spec["id"], habit_date=today, water_ml=1250, steps=6400, mindful_minutes=10, sleep_hours=7.6))
        db.add(BodyMeasurement(user_id=spec["id"], weight_kg=spec["w"], body_fat_pct=19.5 if spec["gender"] == "male" else 24.0, waist_cm=82.0, measured_at=today))
        db.add(AiCoachMessage(user_id=spec["id"], sender="coach", message=f"Welcome to FitHub! Your {spec['cc']} ({spec['diet'].upper()}) {spec['bt']} diet plan & training sections are ready.", suggested_action="open_diet"))

    db.add(WomensWellnessLog(user_id="demo-maya", life_stage="reproductive", cycle_phase="follicular", comfort_mode=False, notes="Great day for Surya Flow + Dumbbell Strength"))
    db.add_all([
        MealLog(user_id="demo-aarav", meal_slot="breakfast", food_name="Kanda Poha with Peas", servings=1.0, calories_kcal=250, protein_g=6.5, carbs_g=43.0, fat_g=5.5, source_method="search", logged_date=today),
        MealLog(user_id="demo-liam", meal_slot="breakfast", food_name="Steel-Cut Oats, Berries & Chia + Whey", servings=1.0, calories_kcal=435, protein_g=36.0, carbs_g=51.5, fat_g=9.0, source_method="barcode", logged_date=today),
    ])
    db.add_all([
        WorkoutLog(user_id="demo-liam", routine_title="Heavy Bench Compound Split", category="strength", duration_min=48, calories_burned=380, total_volume_kg=4250.0, energy_score=91, rpe_avg=8.2, is_pr_achieved=True, muscles_worked=["Chest", "Shoulders", "Arms"], sets_detail=[{"exercise_name": "Barbell Bench Press", "weight_kg": 85, "reps": 6, "rpe": 8.5}]),
        ExercisePersonalRecord(user_id="demo-liam", exercise_name="Barbell Bench Press", best_weight_kg=85.0, best_reps=6, estimated_1rm_kg=98.7),
        GpsActivity(user_id="demo-liam", activity_type="run", title="Morning Tempo 5K", distance_km=5.2, duration_min=24, avg_pace_min_km=4.62, elevation_gain_m=48, calories_burned=365, segment_name="Park Loop", is_pr=True, kudos_count=14),
    ])
    db.add_all([
        CommunityPost(user_id="demo-liam", author_name="Liam Carter", post_type="pr", caption="Hit an 85kg x 6 Bench PR + 5.2km morning tempo run!", metric_badge="1RM: 98.7 kg", kudos_count=19),
        CommunityPost(user_id="demo-maya", author_name="Maya Verma", post_type="yoga", caption="14 days consistent on Sunrise Surya Yoga & Veg Nutrition!", metric_badge="14-Day Streak", kudos_count=15),
    ])

    # 7. B2B / MSSP Gym Partner Custom Bulk Deals & Seeded Passes
    calc_iron = compute_gym_deal_pricing(
        pricing_model="flat_bundle",
        seat_limit=100,
        billing_cycle="monthly",
        custom_deal_price_inr=4999,
        custom_per_seat_inr=49.99,
        discount_pct=0.0,
    )
    calc_zenith = compute_gym_deal_pricing(
        pricing_model="per_seat",
        seat_limit=250,
        billing_cycle="monthly",
        custom_deal_price_inr=10125,
        custom_per_seat_inr=45.0,
        discount_pct=10.0,
    )
    db.add_all([
        GymPartner(
            id="gym-ironpulse",
            gym_name="IronPulse Fitness Mumbai",
            partner_code="IRONPULSE",
            city="Mumbai",
            owner_user_id="demo-gym-owner",
            owner_name="Vikram Nair",
            owner_email="owner@ironpulse.gym",
            owner_phone="+91-98200-11223",
            pricing_model="flat_bundle",
            seat_limit=100,
            custom_deal_price_inr=4999,
            custom_per_seat_inr=49.99,
            discount_pct=0.0,
            final_deal_price_inr=calc_iron["final_deal_price_inr"],
            billing_cycle="monthly",
            included_tier="pro",
            offer_title="Founding Gym Bulk Offer · ₹4,999/mo for 100 Pro Seats",
            custom_terms="Custom flat bulk deal (₹49.99/seat vs ₹99 retail). Includes 3D Anatomy, Diet Builder & Member Passes.",
            auto_debit_enabled=True,
            payment_status="paid_sandbox",
            status="active",
            next_billing_at=now + dt.timedelta(days=30),
        ),
        GymPartner(
            id="gym-zenith",
            gym_name="Zenith Strength Studio Bengaluru",
            partner_code="ZENITHBLR",
            city="Bengaluru",
            owner_user_id=None,
            owner_name="Meera Deshmukh",
            owner_email="owner@zenithfit.in",
            owner_phone="+91-98450-33445",
            pricing_model="per_seat",
            seat_limit=250,
            custom_deal_price_inr=calc_zenith["final_deal_price_inr"],
            custom_per_seat_inr=45.0,
            discount_pct=10.0,
            final_deal_price_inr=calc_zenith["final_deal_price_inr"],
            billing_cycle="monthly",
            included_tier="pro",
            offer_title="Per-Seat Custom Deal · ₹45/member - 10% Partner Discount",
            custom_terms="250 bulk Pro licenses billed monthly at ₹10,125 total net deal.",
            auto_debit_enabled=True,
            payment_status="pending",
            status="active",
            next_billing_at=now + dt.timedelta(days=30),
        ),
    ])
    db.add_all([
        GymMemberPass(id="gp-iron-vip", gym_id="gym-ironpulse", pass_code="IRON-VIP01", batch_label="VIP Single Member Pass", max_uses=1, uses_count=0, status="active"),
        GymMemberPass(id="gp-iron-desk", gym_id="gym-ironpulse", pass_code="IRONPULSE-DESK", batch_label="Reception Front Desk Pass (50 uses)", max_uses=50, uses_count=0, status="active"),
        GymMemberPass(id="gp-zenith-launch", gym_id="gym-zenith", pass_code="ZENITH-PRO100", batch_label="Launch Member Pass (50 uses)", max_uses=50, uses_count=0, status="active"),
    ])
    db.commit()
