from __future__ import annotations

from typing import Dict, List

from ..models import FoodItem
from .physiology import compute_bmr_tdee_and_macros


COUNTRY_NAMES = {
    "IN": "India",
    "US": "United States",
    "GB": "United Kingdom",
    "AE": "UAE / Middle East",
    "JP": "Japan",
    "FR": "France / Mediterranean",
    "AU": "Australia",
    "CA": "Canada",
}

DIET_COMPATIBILITY = {
    "veg": {"veg", "vegetarian", "vegan"},
    "vegetarian": {"veg", "vegetarian", "vegan"},
    "vegan": {"vegan"},
    "eggetarian": {"veg", "vegetarian", "vegan", "eggetarian"},
    "pescatarian": {"veg", "vegetarian", "vegan", "pescatarian", "eggetarian"},
    "non_veg": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "omnivore": {"veg", "vegetarian", "vegan", "eggetarian", "pescatarian", "non_veg", "omnivore"},
    "halal": {"veg", "vegetarian", "vegan", "halal"},
}

SNAP_FOOD_KNOWLEDGE = {
    "dal": {"name": "Yellow Dal Tadka (1 bowl)", "kcal": 195, "p": 11.0, "c": 26.0, "f": 5.0},
    "roti": {"name": "Whole Wheat Roti (2 pcs)", "kcal": 170, "p": 5.5, "c": 34.0, "f": 1.2},
    "chapati": {"name": "Whole Wheat Chapati (2 pcs)", "kcal": 170, "p": 5.5, "c": 34.0, "f": 1.2},
    "rice": {"name": "Steamed Basmati Rice (1 cup)", "kcal": 205, "p": 4.2, "c": 44.0, "f": 0.5},
    "paneer": {"name": "Grilled Paneer Tikka (150g)", "kcal": 295, "p": 21.0, "c": 7.0, "f": 20.0},
    "chicken": {"name": "Tandoori / Grilled Chicken Breast (150g)", "kcal": 245, "p": 39.0, "c": 3.0, "f": 8.0},
    "idli": {"name": "Steamed Idli & Sambar (3 pcs)", "kcal": 260, "p": 9.5, "c": 48.0, "f": 2.5},
    "egg": {"name": "Boiled / Scrambled Eggs (2 large)", "kcal": 155, "p": 13.0, "c": 1.2, "f": 11.0},
    "oats": {"name": "Protein Oats & Berries (1 bowl)", "kcal": 320, "p": 18.0, "c": 45.0, "f": 7.0},
    "salad": {"name": "Garden Crunch Protein Salad", "kcal": 180, "p": 9.0, "c": 16.0, "f": 8.5},
    "yogurt": {"name": "Greek Yogurt / Dahi Bowl (170g)", "kcal": 115, "p": 15.0, "c": 7.0, "f": 2.5},
    "salmon": {"name": "Grilled Salmon Fillet (150g)", "kcal": 310, "p": 34.0, "c": 0.0, "f": 18.5},
    "poha": {"name": "Kanda Poha (1 bowl)", "kcal": 250, "p": 6.5, "c": 41.0, "f": 6.5},
    "whey": {"name": "Protein Isolate Shake (1 scoop)", "kcal": 125, "p": 25.0, "c": 3.0, "f": 1.5},
    "tofu": {"name": "Sesame Tofu Stir-Fry (200g)", "kcal": 245, "p": 20.0, "c": 14.0, "f": 12.0},
}


def is_food_compatible(food: FoodItem, diet_type: str, allergies: List[str]) -> bool:
    allowed = DIET_COMPATIBILITY.get(diet_type.lower(), {"veg", "vegan", "non_veg", "omnivore"})
    food_tags = {str(t).lower() for t in (food.diet_tags or [])}
    if not (food_tags & allowed):
        return False
    user_allergens = {str(a).lower() for a in (allergies or [])}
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

    return {
        "country_code": cc,
        "country_name": COUNTRY_NAMES.get(cc, cc),
        "diet_type": diet_type,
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
