from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List

from ..models import FoodItem
from .physiology import compute_bmr_tdee_and_macros


_COUNTRY_JSON_PATH = Path(__file__).resolve().parent.parent / "data" / "countries_en.json"
if _COUNTRY_JSON_PATH.exists():
    COUNTRY_NAMES: Dict[str, str] = json.loads(_COUNTRY_JSON_PATH.read_text(encoding="utf-8"))
else:
    COUNTRY_NAMES = {
        "IN": "India",
        "US": "United States of America",
        "GB": "United Kingdom",
        "AE": "United Arab Emirates",
        "JP": "Japan",
        "FR": "France",
        "AU": "Australia",
        "CA": "Canada",
    }

DIET_COMPATIBILITY = {
    "veg": {"veg", "vegetarian", "vegan", "jain", "sattvic"},
    "vegetarian": {"veg", "vegetarian", "vegan", "jain", "sattvic"},
    "lacto_vegetarian": {"veg", "vegetarian", "vegan", "jain", "sattvic"},
    "jain_vegetarian": {"jain", "sattvic", "vegan"},
    "vegan": {"vegan"},
    "plant_based": {"veg", "vegan", "jain", "sattvic"},
    "eggetarian": {"veg", "vegetarian", "vegan", "eggetarian", "jain", "sattvic"},
    "lacto_ovo_vegetarian": {"veg", "vegetarian", "vegan", "eggetarian", "jain", "sattvic"},
    "pescatarian": {"veg", "vegetarian", "vegan", "pescatarian", "eggetarian"},
    "flexitarian": {"veg", "vegetarian", "vegan", "pescatarian", "eggetarian", "non_veg", "omnivore"},
    "non_veg": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "omnivore": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "halal": {"veg", "vegetarian", "vegan", "halal"},
    "kosher": {"veg", "vegetarian", "vegan", "pescatarian", "eggetarian"},
    "mediterranean": {"veg", "vegetarian", "vegan", "pescatarian", "non_veg", "omnivore", "mediterranean"},
    "dash": {"veg", "vegetarian", "vegan", "pescatarian", "non_veg", "omnivore", "dash"},
    "ketogenic": {"veg", "non_veg", "omnivore", "keto"},
    "low_carb": {"veg", "non_veg", "omnivore", "keto", "low_carb"},
    "low_fat": {"veg", "vegetarian", "vegan", "low_fat"},
    "paleo": {"non_veg", "omnivore", "pescatarian", "paleo"},
    "whole_food": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "high_protein": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore", "high_protein"},
    "dairy_free": {"veg", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "gluten_free": {"veg", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
}

DIRECTLY_FILTERED_DIETS = set(DIET_COMPATIBILITY.keys())

HOUSEHOLD_PORTION_GUIDES = [
    {"unit": "1 katori", "metric": "150 ml", "examples": "Cooked dal, curd/dahi, rajma, raita, sabzi"},
    {"unit": "1 medium roti / phulka", "metric": "35 g atta (~85 kcal)", "examples": "2 rotis ≈ 170 kcal, 5.5g protein"},
    {"unit": "1 bowl", "metric": "250–300 ml", "examples": "Kanda poha, vegetable upma, khichdi, oats"},
    {"unit": "1 palm / deck portion", "metric": "120–150 g cooked", "examples": "Grilled paneer, tofu, chicken breast, fish fillet"},
]

EATING_OUT_SWAPS = [
    {
        "id": "eo-north-tandoori-paneer",
        "category": "north_indian",
        "category_label": "North Indian / Tandoor",
        "avoid_or_heavy": "Paneer Butter Masala + 2 Butter Naan (~890 kcal)",
        "smart_swap": "Tandoori Paneer Tikka (180g) + 2 Tandoori Roti + Mint Chutney",
        "serving_note": "Ask for no extra butter brush on rotis",
        "est_kcal": 495,
        "est_protein_g": 29.0,
        "why_better": "Cuts ~390 kcal of cream/refined flour while keeping protein high.",
        "diet_tags": ["veg", "vegetarian", "lacto_vegetarian", "halal", "high_protein"],
        "allergens": ["dairy", "gluten"],
    },
    {
        "id": "eo-north-dal-roti",
        "category": "north_indian",
        "category_label": "North Indian / Tandoor",
        "avoid_or_heavy": "Dal Makhani + Jeera Rice + Papad (~760 kcal)",
        "smart_swap": "Yellow Dal Tadka (1.5 katori) + 2 Plain Phulkas + Kachumber Salad",
        "serving_note": "Ask for light tempering (1 tsp ghee/oil max)",
        "est_kcal": 430,
        "est_protein_g": 18.5,
        "why_better": "Whole-grain rotis + plain dal boost fiber and cut heavy cream calories.",
        "diet_tags": ["veg", "vegetarian", "vegan", "plant_based", "jain", "sattvic", "halal"],
        "allergens": ["gluten"],
    },
    {
        "id": "eo-north-chicken",
        "category": "north_indian",
        "category_label": "North Indian / Tandoor",
        "avoid_or_heavy": "Butter Chicken + Garlic Naan (~920 kcal)",
        "smart_swap": "Half Tandoori Chicken + Green Salad + 1 Plain Tandoori Roti",
        "serving_note": "Choose chest/breast pieces & skip creamy gravy",
        "est_kcal": 465,
        "est_protein_g": 46.0,
        "why_better": "Nearly doubles lean protein-per-calorie ratio.",
        "diet_tags": ["non_veg", "omnivore", "halal", "high_protein", "low_carb"],
        "allergens": ["gluten"],
    },
    {
        "id": "eo-south-idli-dosa",
        "category": "south_indian",
        "category_label": "South Indian",
        "avoid_or_heavy": "Medu Vada + Ghee Roast Dosa (~710 kcal)",
        "smart_swap": "3 Steamed Idlis OR 1 Plain Sada Dosa + Extra Sambar (2 katoris)",
        "serving_note": "Go easy on coconut chutney (1 tbsp max)",
        "est_kcal": 340,
        "est_protein_g": 12.0,
        "why_better": "Steaming + lentil-rich sambar cuts deep-fried oil by ~70%.",
        "diet_tags": ["veg", "vegetarian", "vegan", "plant_based", "jain", "sattvic", "halal"],
        "allergens": [],
    },
    {
        "id": "eo-south-egg-appam",
        "category": "south_indian",
        "category_label": "South Indian",
        "avoid_or_heavy": "Parotta + Creamy Kurma (~690 kcal)",
        "smart_swap": "2 Appams / Kal Dosas + Boiled Egg Roast (2 eggs)",
        "serving_note": "Ask for roasted masala instead of coconut-oil fry",
        "est_kcal": 410,
        "est_protein_g": 18.0,
        "why_better": "Adds complete egg protein and lighter fermented batter carbs.",
        "diet_tags": ["eggetarian", "non_veg", "omnivore", "halal"],
        "allergens": ["egg"],
    },
    {
        "id": "eo-canteen-poha-sprouts",
        "category": "canteen_street",
        "category_label": "College / Office Canteen",
        "avoid_or_heavy": "2 Samosas + Sweet Masala Chai (~620 kcal)",
        "smart_swap": "Kanda Poha (1 bowl) OR Chana Masala Chaat + Unsweetened Chaas",
        "serving_note": "Skip sev/bhujia topping for extra peanut/chana crunch",
        "est_kcal": 295,
        "est_protein_g": 11.5,
        "why_better": "Avoids refined maida + trans fats while keeping afternoon energy steady.",
        "diet_tags": ["veg", "vegetarian", "vegan", "plant_based", "sattvic", "halal"],
        "allergens": ["peanut"],
    },
    {
        "id": "eo-canteen-egg-roll",
        "category": "canteen_street",
        "category_label": "College / Office Canteen",
        "avoid_or_heavy": "Double-Cheese Aloo Burger + Fries (~840 kcal)",
        "smart_swap": "Whole-Wheat Single Roti Roll (Paneer / Egg Bhurji, no mayo)",
        "serving_note": "Use mint-coriander chutney instead of creamy mayo",
        "est_kcal": 390,
        "est_protein_g": 21.0,
        "why_better": "Saves 400+ kcal and swaps empty sauces for bioavailable protein.",
        "diet_tags": ["eggetarian", "non_veg", "omnivore", "halal"],
        "allergens": ["egg", "gluten"],
    },
    {
        "id": "eo-cafe-bowl",
        "category": "cafe_bowls",
        "category_label": "Global Café & Bowls",
        "avoid_or_heavy": "Creamy Alfredo Pasta + Frappe (~960 kcal)",
        "smart_swap": "Grilled Tofu / Chicken Quinoa Salad (vinaigrette on side) + Americano",
        "serving_note": "Dressing on the side saves ~150 kcal automatically",
        "est_kcal": 410,
        "est_protein_g": 28.0,
        "why_better": "Balanced complex carbs, fiber, and lean protein without sugar crash.",
        "diet_tags": ["veg", "vegetarian", "vegan", "plant_based", "non_veg", "omnivore", "halal", "high_protein"],
        "allergens": ["soy"],
    },
]

SNAP_FOOD_KNOWLEDGE = {
    "dal": {"name": "Yellow Dal Tadka (1 katori / 150ml)", "kcal": 180, "p": 10.5, "c": 24.0, "f": 4.5},
    "roti": {"name": "Whole Wheat Roti (2 medium pcs)", "kcal": 170, "p": 5.5, "c": 34.0, "f": 1.2},
    "chapati": {"name": "Whole Wheat Chapati (2 medium pcs)", "kcal": 170, "p": 5.5, "c": 34.0, "f": 1.2},
    "rice": {"name": "Steamed Basmati Rice (1 bowl / 150g)", "kcal": 195, "p": 4.0, "c": 42.0, "f": 0.5},
    "paneer": {"name": "Grilled Paneer Tikka (150g)", "kcal": 295, "p": 21.0, "c": 7.0, "f": 20.0},
    "chicken": {"name": "Tandoori / Grilled Chicken Breast (150g)", "kcal": 245, "p": 39.0, "c": 3.0, "f": 8.0},
    "idli": {"name": "Steamed Idli & Sambar (3 pcs)", "kcal": 260, "p": 9.5, "c": 48.0, "f": 2.5},
    "dosa": {"name": "Plain Sada Dosa + Sambar (1 medium)", "kcal": 245, "p": 7.5, "c": 40.0, "f": 5.5},
    "khichdi": {"name": "Moong Dal Khichdi (1 bowl / 250g)", "kcal": 270, "p": 11.0, "c": 46.0, "f": 4.5},
    "upma": {"name": "Vegetable Suji Upma (1 bowl)", "kcal": 240, "p": 6.5, "c": 38.0, "f": 6.5},
    "chole": {"name": "Chole Masala (1 katori / 150g)", "kcal": 210, "p": 9.5, "c": 31.0, "f": 5.0},
    "rajma": {"name": "Rajma Masala (1 katori / 150g)", "kcal": 205, "p": 10.0, "c": 30.0, "f": 4.5},
    "sprouts": {"name": "Moong Sprouts Chaat (1 bowl / 150g)", "kcal": 165, "p": 11.5, "c": 24.0, "f": 2.0},
    "egg white": {"name": "Boiled Egg Whites (4 whites)", "kcal": 68, "p": 14.4, "c": 0.8, "f": 0.2},
    "egg": {"name": "Boiled / Scrambled Eggs (2 large)", "kcal": 155, "p": 13.0, "c": 1.2, "f": 11.0},
    "oats": {"name": "Protein Oats & Berries (1 bowl)", "kcal": 320, "p": 18.0, "c": 45.0, "f": 7.0},
    "salad": {"name": "Garden Crunch Protein Salad", "kcal": 180, "p": 9.0, "c": 16.0, "f": 8.5},
    "curd": {"name": "Plain Curd / Dahi (1 katori / 150g)", "kcal": 95, "p": 5.5, "c": 7.0, "f": 5.0},
    "dahi": {"name": "Plain Curd / Dahi (1 katori / 150g)", "kcal": 95, "p": 5.5, "c": 7.0, "f": 5.0},
    "chaas": {"name": "Spiced Buttermilk / Chaas (1 glass)", "kcal": 55, "p": 2.8, "c": 4.5, "f": 2.2},
    "yogurt": {"name": "Greek Yogurt / Hung Curd Bowl (170g)", "kcal": 115, "p": 15.0, "c": 7.0, "f": 2.5},
    "makhana": {"name": "Roasted Makhana (1 cup / 30g)", "kcal": 110, "p": 3.0, "c": 22.0, "f": 0.5},
    "soya": {"name": "Soya Chunks Masala (150g cooked)", "kcal": 235, "p": 26.0, "c": 18.0, "f": 5.5},
    "salmon": {"name": "Grilled Salmon Fillet (150g)", "kcal": 310, "p": 34.0, "c": 0.0, "f": 18.5},
    "poha": {"name": "Kanda Poha (1 bowl)", "kcal": 250, "p": 6.5, "c": 41.0, "f": 6.5},
    "whey": {"name": "Protein Isolate Shake (1 scoop)", "kcal": 125, "p": 25.0, "c": 3.0, "f": 1.5},
    "tofu": {"name": "Sesame Tofu Stir-Fry (200g)", "kcal": 245, "p": 20.0, "c": 14.0, "f": 12.0},
}


def is_food_compatible(food: FoodItem, diet_type: str, allergies: List[str]) -> bool:
    dt_clean = (diet_type or "veg").strip().lower()
    allowed = DIET_COMPATIBILITY.get(dt_clean, {"veg", "vegan", "non_veg", "omnivore"})
    food_tags = {str(t).lower() for t in (food.diet_tags or [])}
    if not (food_tags & allowed):
        return False
    user_allergens = {str(a).lower() for a in (allergies or [])}
    if dt_clean == "dairy_free":
        user_allergens.add("dairy")
    elif dt_clean == "gluten_free":
        user_allergens.add("gluten")
    food_allergens = {str(a).lower() for a in (food.allergens or [])}
    if user_allergens & food_allergens:
        return False
    return True


def generate_personalized_diet_plan(
    *,
    foods: List[FoodItem],
    country_code: str,
    diet_type: str,
    body_type: str,
    gender: str,
    biological_sex_ref: str,
    age: int,
    height_cm: float,
    weight_kg: float,
    activity_level: str,
    primary_goal: str,
    allergies: List[str],
) -> Dict:
    """Generates a complete daily diet plan tailored by Country, Veg/Non-Veg/Vegan, Body Type, Weight & Height."""
    calc = compute_bmr_tdee_and_macros(
        gender=gender,
        biological_sex_ref=biological_sex_ref,
        body_type=body_type,
        age=age,
        height_cm=height_cm,
        weight_kg=weight_kg,
        activity_level=activity_level,
        primary_goal=primary_goal,
    )

    compatible = [f for f in foods if is_food_compatible(f, diet_type, allergies)]
    if not compatible:
        compatible = [f for f in foods if "vegan" in [str(t).lower() for t in (f.diet_tags or [])]]

    cc = country_code.upper()
    regional = [f for f in compatible if f.country_code.upper() == cc]
    global_pool = [f for f in compatible if f.country_code.upper() in ("GLOBAL", "US", cc)]
    pool = regional + [f for f in compatible if f not in regional]

    slot_weights = [("breakfast", 0.25), ("lunch", 0.35), ("snack", 0.15), ("dinner", 0.25)]
    used_ids: set[str] = set()
    meals_out: List[Dict] = []

    for slot, ratio in slot_weights:
        slot_target = int(round(calc["daily_calorie_target"] * ratio))
        # Prefer regional match + matching meal slot
        ranked = sorted(
            [f for f in pool if f.id not in used_ids] or pool,
            key=lambda f: (
                2 if f.country_code.upper() == cc else (1 if f.country_code.upper() == "GLOBAL" else 0),
                2 if f.meal_slot_hint == slot else 0,
                f.protein_g if primary_goal in ("muscle_gain", "fat_loss", "recomposition") else f.calories_kcal,
            ),
            reverse=True,
        )
        chosen = ranked[0]
        used_ids.add(chosen.id)
        servings = round(max(0.75, min(2.5, slot_target / max(80, chosen.calories_kcal))), 2)
        # Round nicely to nearest 0.25
        servings = max(0.75, round(servings * 4) / 4.0)

        meals_out.append({
            "meal_slot": slot,
            "food_id": chosen.id,
            "food_name": chosen.name,
            "cuisine_region": chosen.cuisine_region,
            "country_code": chosen.country_code,
            "serving_label": chosen.serving_label,
            "servings": servings,
            "calories_kcal": int(round(chosen.calories_kcal * servings)),
            "protein_g": round(chosen.protein_g * servings, 1),
            "carbs_g": round(chosen.carbs_g * servings, 1),
            "fat_g": round(chosen.fat_g * servings, 1),
            "diet_tags": chosen.diet_tags,
        })

    dt_clean = (diet_type or "veg").strip().lower()
    if dt_clean.startswith("other:") or dt_clean == "other":
        filter_status = "custom_template_fallback"
        filter_note = "Custom diet saved to profile; recipe database uses balanced templates without custom filtering yet."
    elif dt_clean in DIRECTLY_FILTERED_DIETS:
        filter_status = "filtered_by_diet_tags"
        filter_note = "Meals filtered using catalog diet tags and excluded allergies. Verify ingredients for clinical allergies."
    else:
        filter_status = "template_only"
        filter_note = f"'{diet_type}' is stored on your profile; catalog currently serves balanced templates without specialty tags for this pattern."

    return {
        "country_code": cc,
        "country_name": COUNTRY_NAMES.get(cc, cc),
        "diet_type": diet_type,
        "diet_filter_status": filter_status,
        "diet_filter_note": filter_note,
        "metabolic_profile": calc,
        "total_planned_kcal": sum(m["calories_kcal"] for m in meals_out),
        "total_planned_protein_g": round(sum(m["protein_g"] for m in meals_out), 1),
        "meals": meals_out,
    }


def analyze_snap_plate(plate_description: str) -> Dict:
    text = plate_description.lower()
    detected = []
    for kw, item in SNAP_FOOD_KNOWLEDGE.items():
        if kw in text:
            detected.append(dict(item))
    if not detected:
        detected.append({"name": f"Balanced Meal ({plate_description[:40]})", "kcal": 380, "p": 22.0, "c": 44.0, "f": 12.0})

    total_kcal = sum(d["kcal"] for d in detected)
    total_p = round(sum(d["p"] for d in detected), 1)
    total_c = round(sum(d["c"] for d in detected), 1)
    total_f = round(sum(d["f"] for d in detected), 1)

    protein_ratio = (total_p * 4) / max(1, total_kcal)
    if protein_ratio >= 0.24 and total_kcal <= 650:
        grade, note = "A", "High-protein, well-balanced plate! Great for lean muscle and satiety."
    elif protein_ratio >= 0.16:
        grade, note = "B+", "Good balanced meal. Adding curd, egg whites, or sprouts boosts protein."
    else:
        grade, note = "B", "Higher carbs/fats — pair with dal, paneer, grilled lean protein, or salad."

    return {
        "detected_items": detected,
        "summary_name": " + ".join(d["name"].split(" (")[0] for d in detected[:3]),
        "calories_kcal": total_kcal,
        "protein_g": total_p,
        "carbs_g": total_c,
        "fat_g": total_f,
        "health_score": grade,
        "coach_tip": note,
    }


def compute_calorie_equation(
    *,
    calorie_target: int,
    protein_target: int,
    carbs_target: int,
    fat_target: int,
    meals: List,
    exercise_burned: int,
) -> Dict:
    food_kcal = sum(m.calories_kcal for m in meals)
    protein_g = round(sum(m.protein_g for m in meals), 1)
    carbs_g = round(sum(m.carbs_g for m in meals), 1)
    fat_g = round(sum(m.fat_g for m in meals), 1)
    remaining = calorie_target - food_kcal + exercise_burned

    return {
        "goal_kcal": calorie_target,
        "food_kcal": food_kcal,
        "exercise_kcal": exercise_burned,
        "remaining_kcal": remaining,
        "macros": {
            "protein_g": protein_g,
            "protein_target_g": protein_target,
            "carbs_g": carbs_g,
            "carbs_target_g": carbs_target,
            "fat_g": fat_g,
            "fat_target_g": fat_target,
        },
    }


def get_eating_out_guidance(
    *,
    diet_type: str,
    primary_goal: str,
    allergies: List[str],
    category: str | None = None,
) -> Dict:
    """Return Indian & global Eating Out smart swaps filtered by diet and allergen safety (NEW-05)."""
    dt_clean = (diet_type or "veg").strip().lower()
    allowed = DIET_COMPATIBILITY.get(dt_clean, {"veg", "vegan", "non_veg", "omnivore"})
    user_allergens = {str(a).strip().lower() for a in (allergies or []) if str(a).strip()}
    if dt_clean == "dairy_free":
        user_allergens.add("dairy")
    elif dt_clean == "gluten_free":
        user_allergens.add("gluten")

    swaps: List[Dict] = []
    for row in EATING_OUT_SWAPS:
        if category and row["category"] != category:
            continue
        if not (set(row["diet_tags"]) & allowed):
            continue
        if user_allergens & set(row["allergens"]):
            continue
        # For vegan users, block any dairy/egg allergen items cleanly even if tagged broadly
        if dt_clean == "vegan" and ({"dairy", "egg", "fish"} & set(row["allergens"])):
            continue
        swaps.append({
            "id": row["id"],
            "category": row["category"],
            "category_label": row["category_label"],
            "avoid_or_heavy": row["avoid_or_heavy"],
            "smart_swap": row["smart_swap"],
            "serving_note": row["serving_note"],
            "est_kcal": row["est_kcal"],
            "est_protein_g": row["est_protein_g"],
            "why_better": row["why_better"],
        })

    return {
        "diet_type": diet_type,
        "primary_goal": primary_goal,
        "disclaimer": "Estimates are general reference values for standard restaurant servings; oil/ghee quantities vary by kitchen.",
        "household_portions": HOUSEHOLD_PORTION_GUIDES,
        "categories": [
            {"id": "all", "label": "All"},
            {"id": "north_indian", "label": "North Indian / Tandoor"},
            {"id": "south_indian", "label": "South Indian"},
            {"id": "canteen_street", "label": "College / Canteen"},
            {"id": "cafe_bowls", "label": "Global Café & Bowls"},
        ],
        "swaps": swaps,
    }
