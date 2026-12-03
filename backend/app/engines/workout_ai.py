from __future__ import annotations

from typing import Dict, List, Optional

from ..models import Exercise, MuscleRecoveryState, UserProfile, WomensWellnessLog
from .physiology import compute_live_recovery_pct


SECTION_LABELS = {
    "heavy_weight": "Heavy Weight & Gym Strength",
    "yoga": "Yoga & Pranayama Breathwork",
    "cardio_hiit": "HIIT & Studio Conditioning",
    "bodyweight_mobility": "Bodyweight, Home & Mobility",
}


def _default_weight_guidance(ex: Exercise) -> Dict[str, str]:
    if ex.weight_guidance:
        return ex.weight_guidance
    if ex.equipment in ("bodyweight", "mat"):
        return {
            "beginner": "Bodyweight / Assisted tempo",
            "intermediate": "Full Bodyweight controlled reps",
            "advanced": "Paused reps or Weighted Vest (+5–15 kg)",
        }
    if ex.equipment == "barbell":
        return {
            "beginner": "Empty bar – 30 kg (focus on form)",
            "intermediate": "40 – 75 kg (progressive load)",
            "advanced": "80 – 130+ kg (strength & 1RM)",
        }
    return {
        "beginner": "4 – 8 kg each hand",
        "intermediate": "10 – 18 kg each hand",
        "advanced": "20 – 32+ kg each hand",
    }


def _default_how_to(ex: Exercise) -> List[str]:
    if ex.how_to_perform:
        return ex.how_to_perform
    cues = ex.form_cues or ["Maintain neutral spine and controlled breathing"]
    return [
        f"Setup: {cues[0]}.",
        f"Execution: Move through full range targeting {ex.primary_muscle} with 2-second controlled lowering.",
        "Finish & Breath: Exhale on effort, inhale on return without locking joints aggressively.",
    ]


def _default_mistakes(ex: Exercise) -> List[Dict[str, str]]:
    if ex.common_mistakes:
        return ex.common_mistakes
    return [
        {"mistake": "Using momentum or rushing reps", "fix": "Slow down the lowering (eccentric) phase to 2 seconds."},
        {"mistake": "Losing core brace / rounding lower back", "fix": "Keep ribs stacked over pelvis and abs lightly engaged."},
    ]


def build_training_sections(exercises: List[Exercise], recovery_rows: List[MuscleRecoveryState]) -> Dict:
    rec_map = {r.muscle_group: compute_live_recovery_pct(r.recovery_pct, r.last_trained_at) for r in recovery_rows}
    grouped: Dict[str, List[Dict]] = {k: [] for k in SECTION_LABELS}
    for ex in exercises:
        sec = ex.section if ex.section in grouped else "heavy_weight"
        grouped[sec].append({
            "id": ex.id,
            "name": ex.name,
            "section": sec,
            "category": ex.category,
            "primary_muscle": ex.primary_muscle,
            "secondary_muscles": ex.secondary_muscles or [],
            "stabilizer_muscles": ex.stabilizer_muscles or ["Core"],
            "equipment": ex.equipment,
            "difficulty": ex.difficulty,
            "default_sets": ex.default_sets,
            "default_reps": ex.default_reps,
            "recovery_pct": rec_map.get(ex.primary_muscle, 96),
            "form_cues": ex.form_cues or [],
            "how_to_perform": _default_how_to(ex),
            "common_mistakes": _default_mistakes(ex),
            "weight_guidance": _default_weight_guidance(ex),
            "animation_type": ex.animation_type or "press",
        })
    return {"sections": SECTION_LABELS, "catalog": grouped, "muscle_recovery": rec_map}


def generate_adaptive_workout(
    *,
    profile: UserProfile,
    exercises: List[Exercise],
    recovery_rows: List[MuscleRecoveryState],
    womens_log: Optional[WomensWellnessLog] = None,
    section: str = "all",
    mood_or_adapt: str = "standard",
    target_duration_min: Optional[int] = None,
    focus_muscles: Optional[List[str]] = None,
) -> Dict:
    duration = target_duration_min or profile.preferred_duration_min
    adapt_notes: List[str] = []

    if mood_or_adapt == "express_15m":
        duration = 15
        adapt_notes.append("15-Min Express: Fast focused rounds matched to your schedule.")
    elif mood_or_adapt == "no_equipment":
        section = "bodyweight_mobility" if section == "all" else section
        adapt_notes.append("Travel / No-Equipment Mode: Zero gear required.")
    elif mood_or_adapt == "low_energy":
        duration = min(duration, 25)
        adapt_notes.append("Gentle Recovery Pace: Joint-friendly tempo prioritized.")
    elif mood_or_adapt == "high_intensity":
        adapt_notes.append("High Intensity: Progressive compounds and finishers unlocked.")

    if womens_log and (womens_log.comfort_mode or womens_log.cycle_phase == "menstrual" or womens_log.life_stage == "pregnancy"):
        adapt_notes.append("Women's Wellness Comfort Active: Lower joint-impact movements selected.")

    recovery_map = {r.muscle_group: compute_live_recovery_pct(r.recovery_pct, r.last_trained_at) for r in recovery_rows}
    fresh_sorted = sorted(recovery_map.items(), key=lambda kv: kv[1], reverse=True)
    selected_targets = focus_muscles if focus_muscles else [m for m, _ in fresh_sorted[:3]]
    if not selected_targets:
        selected_targets = ["Chest", "Back", "Quads"]

    candidates: List[Exercise] = []
    for ex in exercises:
        if section != "all" and ex.section != section:
            continue
        if mood_or_adapt == "no_equipment" and ex.equipment not in ("bodyweight", "mat"):
            continue
        if mood_or_adapt == "low_energy" and ex.category == "hiit":
            continue
        if womens_log and womens_log.life_stage == "pregnancy" and ex.category == "hiit":
            continue
        candidates.append(ex)

    if not candidates:
        candidates = [e for e in exercises if section == "all" or e.section == section] or exercises[:4]

    candidates.sort(key=lambda e: (100 if e.primary_muscle in selected_targets else 30) + recovery_map.get(e.primary_muscle, 90) * 0.4, reverse=True)
    max_ex = 3 if duration <= 20 else (4 if duration <= 35 else 5)
    chosen = candidates[:max_ex]

    weight_base = 12.0 if profile.fitness_level == "beginner" else (25.0 if profile.fitness_level == "intermediate" else 45.0)
    plan_exercises = []
    for idx, ex in enumerate(chosen, start=1):
        rec_weight = 0.0 if ex.equipment in ("bodyweight", "mat") else round(weight_base * (1.3 if ex.equipment == "barbell" else 0.65), 1)
        wg = _default_weight_guidance(ex)
        plan_exercises.append({
            "order": idx,
            "exercise_id": ex.id,
            "name": ex.name,
            "section": ex.section,
            "category": ex.category,
            "primary_muscle": ex.primary_muscle,
            "secondary_muscles": ex.secondary_muscles or [],
            "stabilizer_muscles": ex.stabilizer_muscles or ["Core"],
            "equipment": ex.equipment,
            "sets": ex.default_sets,
            "reps": ex.default_reps,
            "suggested_weight_kg": rec_weight,
            "weight_guidance": wg,
            "recommended_for_user": wg.get(profile.fitness_level, wg.get("beginner", "Variable by level")),
            "recovery_pct": recovery_map.get(ex.primary_muscle, 96),
            "form_cues": ex.form_cues or [],
            "how_to_perform": _default_how_to(ex),
            "common_mistakes": _default_mistakes(ex),
            "animation_type": ex.animation_type or "press",
        })

    sec_title = SECTION_LABELS.get(section, "Adaptive Full-Body Plan")
    est_kcal = int(round(duration * (4.0 if section == "yoga" else 7.4) * (profile.weight_kg / 70.0)))

    return {
        "title": f"{sec_title}",
        "section": section,
        "user_level": profile.fitness_level,
        "duration_min": duration,
        "estimated_calories": est_kcal,
        "target_muscles": selected_targets,
        "adaptation_notes": adapt_notes or [f"Tailored cleanly for {sec_title} ({profile.fitness_level})."],
        "exercises": plan_exercises,
        "muscle_recovery": recovery_map,
    }
