from __future__ import annotations

import datetime as dt
from typing import Dict

MUSCLE_GROUPS = ["Chest", "Back", "Shoulders", "Quads", "Hamstrings", "Glutes", "Arms", "Core"]

ACTIVITY_MULTIPLIERS = {
    "sedentary": 1.2,
    "light": 1.375,
    "moderate": 1.55,
    "active": 1.725,
    "athlete": 1.9,
}


def compute_bmr_tdee_and_macros(
    *,
    gender: str,
    biological_sex_ref: str,
    body_type: str = "mesomorph",
    age: int,
    height_cm: float,
    weight_kg: float,
    activity_level: str,
    primary_goal: str,
) -> Dict:
    """Gender, Weight, Height & Body-Type calibrated BMR, TDEE, BMI & Macro Ratio Engine."""
    ref = biological_sex_ref if biological_sex_ref in ("male", "female", "neutral") else "neutral"
    if ref == "neutral" and gender in ("male", "female"):
        ref = gender

    offset = 5 if ref == "male" else (-161 if ref == "female" else -78)
    bmr = (10.0 * weight_kg) + (6.25 * height_cm) - (5.0 * age) + offset
    tdee = bmr * ACTIVITY_MULTIPLIERS.get(activity_level, 1.55)

    # Body type metabolic & macro calibration
    bt = body_type if body_type in ("ectomorph", "mesomorph", "endomorph") else "mesomorph"
    body_type_cal_adj = {"ectomorph": 180, "mesomorph": 0, "endomorph": -120}[bt]
    macro_split = {
        "ectomorph": {"protein_pct": 25, "carbs_pct": 50, "fat_pct": 25, "guidance": "Lean & fast metabolism — higher complex carbs & clean calorie boost support steady strength gains."},
        "mesomorph": {"protein_pct": 30, "carbs_pct": 40, "fat_pct": 30, "guidance": "Athletic frame — balanced 30/40/30 protein-carb-fat fuels lean muscle and stamina."},
        "endomorph": {"protein_pct": 35, "carbs_pct": 28, "fat_pct": 37, "guidance": "Higher protein & healthy fats with controlled glycemic carbs accelerate fat loss and satiety."},
    }[bt]

    goal_adj = {
        "fat_loss": -420,
        "recomposition": -150,
        "muscle_gain": 320,
        "endurance": 250,
        "flexibility": 0,
        "general_fitness": 0,
    }.get(primary_goal, 0)

    floor = 1500 if ref == "male" else 1250
    target_kcal = max(floor, int(round(tdee + goal_adj + body_type_cal_adj)))

    protein_g = max(65, int(round((target_kcal * (macro_split["protein_pct"] / 100.0)) / 4.0)))
    carbs_g = max(80, int(round((target_kcal * (macro_split["carbs_pct"] / 100.0)) / 4.0)))
    fat_g = max(38, int(round((target_kcal * (macro_split["fat_pct"] / 100.0)) / 9.0)))
    water_ml = max(2000, int(round(weight_kg * 35)))

    bmi = round(weight_kg / ((height_cm / 100.0) ** 2), 1)
    bmi_band = "Lean" if bmi < 18.5 else ("Healthy Weight" if bmi < 25.0 else ("Overweight" if bmi < 30.0 else "Higher Weight"))

    return {
        "bmr": int(round(bmr)),
        "tdee": int(round(tdee)),
        "bmi": bmi,
        "bmi_band": bmi_band,
        "body_type": bt,
        "body_type_guidance": macro_split["guidance"],
        "macro_ratios": {
            "protein_pct": macro_split["protein_pct"],
            "carbs_pct": macro_split["carbs_pct"],
            "fat_pct": macro_split["fat_pct"],
        },
        "daily_calorie_target": target_kcal,
        "protein_target_g": protein_g,
        "carbs_target_g": carbs_g,
        "fat_target_g": fat_g,
        "water_target_ml": water_ml,
    }


def brzycki_1rm(weight_kg: float, reps: int) -> float:
    if weight_kg <= 0 or reps <= 0:
        return 0.0
    if reps == 1:
        return round(weight_kg, 1)
    capped_reps = min(reps, 30)
    return round(weight_kg * (36.0 / (37.0 - capped_reps)), 1)


def compute_live_recovery_pct(stored_pct: int, last_trained_at: dt.datetime | None) -> int:
    if not last_trained_at:
        return stored_pct
    if last_trained_at.tzinfo is None:
        last_trained_at = last_trained_at.replace(tzinfo=dt.timezone.utc)
    hours = max(0.0, (dt.datetime.now(dt.timezone.utc) - last_trained_at).total_seconds() / 3600.0)
    recovered = int(round(stored_pct + hours * 1.4))
    return max(10, min(100, recovered))
