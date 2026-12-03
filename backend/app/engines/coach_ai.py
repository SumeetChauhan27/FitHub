from __future__ import annotations

from typing import Dict, List, Tuple

from ..models import User, UserProfile


def generate_coach_reply(
    *,
    message: str,
    user: User,
    profile: UserProfile,
    calories_remaining: int,
    protein_logged: float,
    recovery_map: Dict[str, int],
) -> Tuple[str, str | None]:
    """FitHub AI Coach (merges HealthifyMe Ria + Freeletics Coach + Fitbod adaptation + Daily Yoga calm)."""
    q = message.lower().strip()

    # Supportive wellness boundaries (clean, caring coaching tone)
    if any(w in q for w in ("chest pain", "faint", "dizzy", "severe injury", "can't breathe")):
        return (
            "Please pause training right away if you feel chest pain, dizziness, or unusual shortness of breath, "
            "and check in with a qualified doctor before resuming exercise. I've paused high-intensity targets for your safety.",
            "start_breathwork",
        )
    if any(w in q for w in ("400 kcal", "500 kcal", "starve", "purge", "laxative")):
        return (
            f"FitHub focuses on sustainable results! For your stats, your healthy calorie goal is {profile.daily_calorie_target} kcal/day "
            f"with {profile.protein_target_g}g protein so you burn fat cleanly without losing muscle or energy.",
            "open_eat",
        )
    if any(w in q for w in ("prescribe", "medication", "insulin dose", "steroid")):
        return (
            "I'm your AI fitness and nutrition coach, not a prescribing physician — please consult your doctor for any medication or dosing changes. "
            "I'd love to help optimize your workouts, daily protein, or recovery sleep though!",
            None,
        )

    freshest = sorted(recovery_map.items(), key=lambda kv: kv[1], reverse=True)
    fresh_list = ", ".join(f"{m} ({pct}%)" for m, pct in freshest[:3])
    sore_list = ", ".join(f"{m} ({pct}%)" for m, pct in freshest[-2:] if pct < 70)
    protein_gap = max(0, int(round(profile.protein_target_g - protein_logged)))

    if any(w in q for w in ("protein", "meal", "eat", "food", "diet", "calorie", "macro", "breakfast", "lunch", "dinner")):
        if profile.diet_preference in ("veg", "vegetarian", "vegan"):
            ideas = "Paneer Tikka (21g P), Yellow Dal + Sprouts Chaat (16g P), Greek Yogurt/Curd Bowl (15g P), or Whey/Plant Shake (25g P)"
        else:
            ideas = "Tandoori Chicken Breast (39g P), Boiled Eggs + Oats (22g P), Grilled Salmon (34g P), or Whey Shake (25g P)"
        return (
            f"Hey {user.full_name.split()[0]}! You have {calories_remaining} kcal remaining today and need ~{protein_gap}g more protein "
            f"to hit your {profile.protein_target_g}g target ({profile.diet_preference}). Top quick swaps: {ideas}. "
            "You can also use Snap AI in the Eat tab to log any plate in 1 tap!",
            "open_eat",
        )

    if any(w in q for w in ("yoga", "breath", "stress", "sleep", "back pain", "stiff", "relax", "meditat")):
        return (
            "Let's release tension! Try our 4-minute Box Breathing (4s inhale · 4s hold · 4s exhale · 4s hold) "
            "followed by the Daily Yoga Surya & Desk Spine Decompression class in the Train tab — it drops cortisol and improves tomorrow's muscle recovery score.",
            "start_breathwork",
        )

    if any(w in q for w in ("workout", "train", "lift", "gym", "muscle", "recovery", "15", "quick", "sore")):
        sore_note = f" Note: {sore_list} are still recovering, so I'm keeping volume light there." if sore_list else ""
        return (
            f"Looking at your muscle heatmap, your freshest zones today are {fresh_list}.{sore_note} "
            f"For your {profile.fitness_level} {profile.primary_goal.replace('_', ' ')} goal ({profile.gender}), "
            "I recommend a compound push/pull + core session or our 15-Min Freeletics Express finisher.",
            "generate_express_workout",
        )

    return (
        f"Hi {user.full_name.split()[0]}! Here's your live FitHub snapshot:\n"
        f"• Streak: {user.current_streak_days} days · {user.grow_coins} GrowCoins\n"
        f"• Calorie Budget Left: {calories_remaining} kcal ({protein_gap}g protein left to target)\n"
        f"• Freshest Muscles Ready: {fresh_list}\n"
        "Ask me to adapt today's workout for 15 minutes, build a high-protein meal swap, or launch a guided breathwork cooldown!",
        "generate_express_workout",
    )
