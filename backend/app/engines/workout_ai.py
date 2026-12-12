from __future__ import annotations

from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import Exercise, MuscleRecoveryState, UserProfile, WomensWellnessLog
from .physiology import compute_live_recovery_pct
from .weight_planner import RESTRICTION_CONTRAINDICATIONS, _compatible_equipment


SECTION_LABELS = {
    "heavy_weight": "Weight Training & Strength",
    "yoga": "Flexibility & Mobility (Coming soon)",
    "cardio_hiit": "Cardio & HIIT (Coming soon)",
    "bodyweight_mobility": "Bodyweight & Isometric (Coming soon)",
}

TRAINING_TYPE_LABELS = {
    "cardio": "Cardio",
    "weight_training": "Weight Training",
    "isometric": "Isometric",
    "hiit": "HIIT",
    "flexibility_mobility": "Flexibility & Mobility",
    "bodyweight": "Bodyweight",
}

ENABLED_TRAINING_TYPES = ("weight_training",)
DISABLED_TRAINING_TYPES = ("cardio", "isometric", "hiit", "flexibility_mobility", "bodyweight")
ENABLED_SECTIONS = ("all", "heavy_weight")
DISABLED_SECTIONS = ("yoga", "cardio_hiit", "bodyweight_mobility")


def validate_requested_training_scope(
    section: str = "all",
    training_types: Optional[List[str]] = None,
) -> List[str]:
    """Enforce Weight Training only; reject disabled or unknown categories without silent translation."""
    if training_types is not None and len(training_types) > 0:
        normalized = [str(x).strip().lower() for x in training_types if str(x).strip()]
        if not normalized:
            raise HTTPException(status_code=400, detail="Select Weight Training to generate a workout.")
        for cat in normalized:
            if cat not in ENABLED_TRAINING_TYPES:
                raise HTTPException(
                    status_code=400,
                    detail=f"Training category '{cat}' is disabled in this release. Only Weight Training ('weight_training') is supported.",
                )
        return ["weight_training"]

    sec = (section or "all").strip().lower()
    if sec not in ENABLED_SECTIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Training section '{section}' is disabled in this release. Only Weight Training ('heavy_weight') is supported.",
        )
    return ["weight_training"]


def _matches_training_type(ex: Exercise, cat_id: str) -> bool:
    sec = (ex.section or "").lower()
    cat = (ex.category or "").lower()
    name = (ex.name or "").lower()
    if cat_id == "cardio":
        return cat == "cardio"
    if cat_id == "weight_training":
        return sec == "heavy_weight" or (cat == "strength" and ex.equipment in ("barbell", "dumbbell", "kettlebell", "machine"))
    if cat_id == "isometric":
        return cat == "isometric" or "plank" in name or "hold" in name or "wall sit" in name
    if cat_id == "hiit":
        return cat == "hiit"
    if cat_id == "flexibility_mobility":
        return sec == "yoga" or cat in ("yoga", "breathwork", "mobility")
    if cat_id == "bodyweight":
        return sec == "bodyweight_mobility" and cat in ("strength", "bodyweight")
    return False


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
    training_types: Optional[List[str]] = None,
    mood_or_adapt: str = "standard",
    target_duration_min: Optional[int] = None,
    focus_muscles: Optional[List[str]] = None,
) -> Dict:
    duration = target_duration_min or profile.preferred_duration_min
    adapt_notes: List[str] = []
    active_types = validate_requested_training_scope(section=section, training_types=training_types)
    section = "heavy_weight"

    if mood_or_adapt == "express_15m":
        duration = 15
        adapt_notes.append("15-Min Express: Fast focused Weight Training rounds matched to your schedule.")
    elif mood_or_adapt == "no_equipment":
        adapt_notes.append("Compact Gear Mode: Light Weight Training & band-friendly options prioritized.")
    elif mood_or_adapt == "low_energy":
        duration = min(duration, 25)
        adapt_notes.append("Gentle Recovery Pace: Moderate tempo Weight Training prioritized.")
    elif mood_or_adapt == "high_intensity":
        adapt_notes.append("High Intensity: Progressive compound strength movements unlocked.")

    if womens_log and (womens_log.comfort_mode or womens_log.cycle_phase == "menstrual" or womens_log.life_stage == "pregnancy"):
        adapt_notes.append("Women's Wellness Comfort Active: Lower joint-impact strength movements selected.")

    recovery_map = {r.muscle_group: compute_live_recovery_pct(r.recovery_pct, r.last_trained_at) for r in recovery_rows}
    fresh_sorted = sorted(recovery_map.items(), key=lambda kv: kv[1], reverse=True)
    profile_focus = getattr(profile, "focus_muscles", None) or []
    selected_targets = focus_muscles or profile_focus or [m for m, _ in fresh_sorted[:3]]
    if not selected_targets:
        selected_targets = ["Chest", "Back", "Quads"]

    restrictions = {str(x).strip().lower() for x in (getattr(profile, "movement_restrictions", None) or []) if str(x).strip()}
    allowed_eq = _compatible_equipment(profile)

    def _allowed_by_guards(ex: Exercise, *, check_equipment: bool = True) -> bool:
        if ex.id in set(getattr(profile, "disliked_exercises", None) or []):
            return False
        name_low = (ex.name or "").lower()
        for r in restrictions:
            kws = RESTRICTION_CONTRAINDICATIONS.get(r, ())
            if any(kw in name_low for kw in kws):
                return False
        if (profile.fitness_level or "beginner").lower() == "beginner" and (ex.difficulty or "").lower() == "advanced":
            return False
        if mood_or_adapt == "no_equipment" and ex.equipment not in ("bodyweight", "mat", "bands", "dumbbell"):
            return False
        if mood_or_adapt == "low_energy" and ex.category == "hiit":
            return False
        if womens_log and womens_log.life_stage == "pregnancy" and ex.category == "hiit":
            return False
        if check_equipment and allowed_eq != {"bodyweight"} and ex.equipment.lower() not in allowed_eq:
            return False
        return True

    max_ex = max(len(active_types), 3 if duration <= 20 else (4 if duration <= 35 else 5))
    if active_types:
        # Multi-category deterministic round-robin selection across user's chosen training types
        per_cat_pools: Dict[str, List[Exercise]] = {}
        for cat_id in active_types:
            cat_candidates = [ex for ex in exercises if _matches_training_type(ex, cat_id) and _allowed_by_guards(ex, check_equipment=True)]
            if len(cat_candidates) < max_ex:
                cat_candidates = [ex for ex in exercises if _matches_training_type(ex, cat_id) and _allowed_by_guards(ex, check_equipment=False)]
            if not cat_candidates:
                cat_candidates = [ex for ex in exercises if _matches_training_type(ex, cat_id)]
            cat_candidates.sort(
                key=lambda e: (100 if e.primary_muscle in selected_targets else 30)
                + (25 if e.equipment.lower() in allowed_eq else 0)
                + recovery_map.get(e.primary_muscle, 90) * 0.4,
                reverse=True,
            )
            per_cat_pools[cat_id] = cat_candidates

        chosen: List[Exercise] = []
        seen_ids: set[str] = set()
        round_idx = 0
        while len(chosen) < max_ex:
            added_this_round = False
            for cat_id in active_types:
                pool = per_cat_pools.get(cat_id, [])
                while round_idx < len(pool) and pool[round_idx].id in seen_ids:
                    round_idx += 1
                if round_idx < len(pool):
                    pick = pool[round_idx]
                    seen_ids.add(pick.id)
                    chosen.append(pick)
                    added_this_round = True
                    if len(chosen) >= max_ex:
                        break
            if not added_this_round:
                break
            round_idx += 1
    else:
        candidates: List[Exercise] = []
        for ex in exercises:
            if section != "all" and ex.section != section:
                continue
            if not _allowed_by_guards(ex):
                continue
            candidates.append(ex)

        if not candidates:
            candidates = [e for e in exercises if section == "all" or e.section == section] or exercises[:4]

        candidates.sort(key=lambda e: (100 if e.primary_muscle in selected_targets else 30) + recovery_map.get(e.primary_muscle, 90) * 0.4, reverse=True)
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

    if active_types:
        sec_title = " + ".join(TRAINING_TYPE_LABELS[t] for t in active_types)
    else:
        sec_title = SECTION_LABELS.get(section, "Adaptive Full-Body Plan")
    est_kcal = int(round(duration * (4.0 if (section == "yoga" or active_types == ["flexibility_mobility"]) else 7.4) * (profile.weight_kg / 70.0)))

    return {
        "title": f"{sec_title}",
        "section": section,
        "selected_training_types": active_types,
        "user_level": profile.fitness_level,
        "duration_min": duration,
        "estimated_calories": est_kcal,
        "target_muscles": selected_targets,
        "adaptation_notes": adapt_notes or [f"Tailored cleanly for {sec_title} ({profile.fitness_level})."],
        "exercises": plan_exercises,
        "muscle_recovery": recovery_map,
    }
