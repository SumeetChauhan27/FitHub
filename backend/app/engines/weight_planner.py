from __future__ import annotations

import datetime as dt
from typing import Dict, List, Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import (
    Exercise,
    ExercisePersonalRecord,
    PlanAdaptationEvent,
    PlannedWorkoutSession,
    User,
    UserProfile,
    WorkoutFeedbackEvent,
    WorkoutLog,
    WorkoutPlan,
)

RULES_ENGINE_VERSION = "rules-wt-v1.0"
DAY_NAMES = ("Day 1", "Day 2", "Day 3", "Day 4", "Day 5", "Day 6", "Day 7")

# Movement-restriction keywords matched transparently against exercise muscles / names
RESTRICTION_CONTRAINDICATIONS = {
    "knee": ("squat", "lunge", "leg press"),
    "lower_back": ("deadlift", "barbell back squat", "bent-over"),
    "shoulder": ("overhead", "shoulder press", "bench press", "lateral raise"),
    "wrist": ("barbell", "curl", "push-up"),
}

SPLIT_TEMPLATES = {
    "full_body": [
        ("Full Body Foundations A", ["Chest", "Back", "Quads", "Core"]),
        ("Rest & Muscle Recovery", []),
        ("Full Body Balance B", ["Shoulders", "Hamstrings", "Glutes", "Arms"]),
        ("Rest & Muscle Recovery", []),
        ("Full Body Strength C", ["Chest", "Back", "Quads", "Glutes"]),
        ("Rest & Muscle Recovery", []),
        ("Rest & Recovery Day", []),
    ],
    "upper_lower": [
        ("Upper Body Strength A", ["Chest", "Back", "Shoulders", "Arms"]),
        ("Lower Body Strength A", ["Quads", "Hamstrings", "Glutes", "Core"]),
        ("Rest & Muscle Recovery", []),
        ("Upper Body Volume B", ["Back", "Chest", "Shoulders", "Arms"]),
        ("Lower Body Volume B", ["Glutes", "Hamstrings", "Quads", "Core"]),
        ("Rest & Muscle Recovery", []),
        ("Rest & Recovery Day", []),
    ],
    "push_pull_legs": [
        ("Push (Chest, Shoulders & Triceps)", ["Chest", "Shoulders", "Arms"]),
        ("Pull (Back & Biceps)", ["Back", "Arms"]),
        ("Legs (Quads, Hamstrings & Glutes)", ["Quads", "Hamstrings", "Glutes", "Core"]),
        ("Rest & Muscle Recovery", []),
        ("Upper Strength Mix", ["Chest", "Back", "Shoulders"]),
        ("Lower & Posterior Chain", ["Glutes", "Hamstrings", "Quads", "Core"]),
        ("Rest & Recovery Day", []),
    ],
}


def _choose_split_type(days_per_week: int) -> str:
    d = max(1, min(7, int(days_per_week or 4)))
    if d <= 3:
        return "full_body"
    if d == 4:
        return "upper_lower"
    return "push_pull_legs"


def _goal_prescription_params(goal: str, fitness_level: str, volume_delta: int = 0) -> dict:
    lvl = (fitness_level or "beginner").lower()
    g = (goal or "recomposition").lower()

    if lvl == "beginner":
        base_sets, rep_range, rest_s, rpe = 2 if g == "fat_loss" else 3, "10–12", 75, "RPE 6.5–7.5 (2–3 reps in reserve)"
    elif lvl == "advanced":
        if g == "muscle_gain":
            base_sets, rep_range, rest_s, rpe = 4, "8–10", 90, "RPE 8–8.5 (1–2 reps in reserve)"
        elif g in ("fat_loss", "endurance"):
            base_sets, rep_range, rest_s, rpe = 3, "12–15", 60, "RPE 7.5–8 (2 reps in reserve)"
        else:
            base_sets, rep_range, rest_s, rpe = 4, "8–12", 75, "RPE 7.5–8.5"
    else:
        if g == "muscle_gain":
            base_sets, rep_range, rest_s, rpe = 3, "8–12", 90, "RPE 7.5–8 (2 reps in reserve)"
        elif g in ("fat_loss", "endurance"):
            base_sets, rep_range, rest_s, rpe = 3, "12–15", 60, "RPE 7–8"
        else:
            base_sets, rep_range, rest_s, rpe = 3, "10–12", 75, "RPE 7–8"

    sets = max(2, min(5, base_sets + volume_delta))
    return {"sets": sets, "reps": 10 if "10" in rep_range else (8 if "8" in rep_range else 12), "rep_range": rep_range, "rest_seconds": rest_s, "rpe_guidance": rpe}


def _compatible_equipment(prof: UserProfile) -> set[str]:
    raw = {str(x).strip().lower() for x in (prof.available_equipment or []) if x}
    allowed = {"bodyweight"}
    if "gym" in raw or "barbell" in raw:
        allowed.update({"barbell", "dumbbell", "machine", "bench"})
    if "dumbbell" in raw:
        allowed.add("dumbbell")
    if "kettlebell" in raw:
        allowed.add("kettlebell")
    if "bands" in raw:
        allowed.add("bands")
    if "bench" in raw:
        allowed.add("bench")
    if "machine" in raw:
        allowed.add("machine")
    if allowed == {"bodyweight"}:
        # Weight training beginner fallback when user only indicated home/bodyweight: include light dumbbell/bands guidance if chosen
        allowed.update({"bodyweight"})
    return allowed


def _is_exercise_allowed(ex: Exercise, prof: UserProfile, restrictions: set[str], disliked: set[str]) -> bool:
    if ex.id in disliked:
        return False
    name_low = (ex.name or "").lower()
    for r in restrictions:
        kws = RESTRICTION_CONTRAINDICATIONS.get(r.lower(), ())
        if any(kw in name_low for kw in kws):
            return False
    # Beginners skip advanced compound barbell lifts by default
    if (prof.fitness_level or "beginner").lower() == "beginner" and (ex.difficulty or "").lower() == "advanced":
        return False
    return True


def _build_phase_guidance(target_muscles: List[str], *, is_rest_day: bool) -> dict:
    """Build deterministic Dynamic Warmup & Active Cooldown steps from target muscles."""
    if is_rest_day:
        return {"warmup_steps": [], "cooldown_steps": []}
    mset = {m.lower() for m in target_muscles}
    has_upper = bool(mset & {"chest", "back", "shoulders", "arms"})
    has_lower = bool(mset & {"quads", "hamstrings", "glutes"})

    warmup: List[str] = ["90s brisk marching or light jumping jacks / step-taps to elevate heart rate."]
    if has_upper:
        warmup.append("12 controlled shoulder circles forward & back + 10 band/arm pull-aparts.")
    if has_lower:
        warmup.append("10 bodyweight box/air squats + 10 alternating hip hinges & ankle circles.")
    warmup.append("1 light practice ramp set on your first exercise at RPE 4.")

    cooldown: List[str] = ["60s slow nasal breathing (4s inhale, 6s exhale) to bring heart rate down."]
    if has_upper:
        cooldown.append("45s doorway/wall chest & shoulder stretch + gentle upper-back child's pose.")
    if has_lower:
        cooldown.append("45s standing quad stretch + 45s seated hamstring / glute stretch per side.")
    return {"warmup_steps": warmup, "cooldown_steps": cooldown}


def _enrich_exercise_details(item: dict, ex_by_id: Dict[str, Exercise]) -> dict:
    ex = ex_by_id.get(item.get("exercise_id", ""))
    how_to = (ex.how_to_perform if ex and ex.how_to_perform else None) or [
        f"Setup: {(item.get('form_cues') or ['Set stable posture and brace core'])[0]}.",
        f"Execution: Control the lowering phase for 2 seconds targeting {item.get('primary_muscle', 'target muscles')}.",
        "Finish: Press/pull cleanly through full comfortable range without jerky momentum.",
    ]
    mistakes = (ex.common_mistakes if ex and ex.common_mistakes else None) or [
        {"mistake": "Rushing the lowering phase", "fix": "Count 2 steady seconds down on every rep."},
    ]
    is_compound = int(item.get("order", 9)) <= 2 and str(item.get("equipment", "")).lower() != "bodyweight"
    warmups = (
        [
            {"label": "Warm-Up 1 (Light Prep)", "reps": 8, "note": "50% feel / RPE 4 — groove clean form"},
            {"label": "Warm-Up 2 (Moderate Ramp)", "reps": 5, "note": "70% feel / RPE 5.5 — prepare working load"},
        ]
        if is_compound
        else []
    )
    return {
        **item,
        "how_to_perform": how_to,
        "common_mistakes": mistakes,
        "warmup_sets": warmups,
    }


def _pick_exercises_for_session(
    *,
    db: Session,
    user: User,
    prof: UserProfile,
    target_muscles: List[str],
    load_multiplier: float = 1.0,
    volume_delta: int = 0,
    extra_excluded_ids: Optional[set[str]] = None,
    override_duration_min: Optional[int] = None,
    override_equipment: Optional[set[str]] = None,
    excluded_muscles: Optional[set[str]] = None,
) -> List[dict]:
    weight_pool = (
        db.query(Exercise)
        .filter(Exercise.section == "heavy_weight")
        .order_by(Exercise.id.asc())
        .all()
    )
    if not weight_pool:
        return []

    allowed_eq = override_equipment if override_equipment is not None else _compatible_equipment(prof)
    ex_muscles = {m.strip().lower() for m in (excluded_muscles or set()) if m.strip()}
    restrictions = {str(x).strip().lower() for x in (prof.movement_restrictions or []) if x}
    disliked = {str(x).strip() for x in (prof.disliked_exercises or []) if x}
    if extra_excluded_ids:
        disliked.update(extra_excluded_ids)

    pr_map = {
        pr.exercise_name: pr
        for pr in db.query(ExercisePersonalRecord).filter(ExercisePersonalRecord.user_id == user.id).all()
    }
    focus_set = set(prof.focus_muscles or [])
    dur = int(override_duration_min or prof.preferred_duration_min or 35)
    max_ex = 3 if dur <= 20 else (4 if dur <= 40 else 5)
    params = _goal_prescription_params(prof.primary_goal, prof.fitness_level, volume_delta=volume_delta)

    def _safe_and_unexcluded(ex: Exercise) -> bool:
        if not _is_exercise_allowed(ex, prof, restrictions, disliked):
            return False
        if (ex.primary_muscle or "").strip().lower() in ex_muscles:
            return False
        return True

    filtered = [
        ex for ex in weight_pool
        if _safe_and_unexcluded(ex)
        and (ex.equipment.lower() in allowed_eq or (allowed_eq == {"bodyweight"} and ex.equipment.lower() == "bodyweight"))
    ]
    if len(filtered) < max_ex:
        filtered = [ex for ex in weight_pool if _safe_and_unexcluded(ex)]
    if not filtered:
        filtered = [ex for ex in weight_pool if ex.id not in disliked][:max_ex]

    def score(ex: Exercise) -> float:
        s = 0.0
        if ex.primary_muscle in target_muscles:
            s += 100.0
        elif any(m in target_muscles for m in (ex.secondary_muscles or [])):
            s += 45.0
        if ex.primary_muscle in focus_set:
            s += 30.0
        if ex.equipment.lower() in allowed_eq:
            s += 20.0
        return s

    ranked = sorted(filtered, key=score, reverse=True)
    chosen: List[Exercise] = []
    # Guarantee target muscle variety first
    for muscle in target_muscles:
        match = next((e for e in ranked if e.primary_muscle == muscle and e not in chosen), None)
        if match and len(chosen) < max_ex:
            chosen.append(match)
    for e in ranked:
        if e not in chosen and len(chosen) < max_ex:
            chosen.append(e)

    out = []
    for idx, ex in enumerate(chosen, start=1):
        pr = pr_map.get(ex.name)
        if pr and pr.best_weight_kg > 0:
            suggested_kg: Optional[float] = round(max(2.5, pr.best_weight_kg * load_multiplier), 1)
            load_note = f"Based on logged PR ({pr.best_weight_kg} kg × {pr.best_reps})"
        elif (prof.fitness_level or "beginner").lower() == "beginner":
            # Beginner safety: do not infer max load from bodyweight alone
            suggested_kg = None
            load_note = f"Start light ({params['rpe_guidance']}); pick a manageable weight you can control cleanly."
        else:
            suggested_kg = None
            load_note = f"Use calibrated working weight at {params['rpe_guidance']}."

        subs = [
            alt.name
            for alt in weight_pool
            if alt.id != ex.id
            and alt.primary_muscle == ex.primary_muscle
            and _is_exercise_allowed(alt, prof, restrictions, disliked)
        ][:2]

        out.append({
            "order": idx,
            "exercise_id": ex.id,
            "name": ex.name,
            "section": "heavy_weight",
            "category": "weight_training",
            "primary_muscle": ex.primary_muscle,
            "secondary_muscles": ex.secondary_muscles or [],
            "equipment": ex.equipment,
            "difficulty": ex.difficulty,
            "sets": params["sets"],
            "reps": params["reps"],
            "rep_range": params["rep_range"],
            "rest_seconds": params["rest_seconds"],
            "rpe_guidance": params["rpe_guidance"],
            "suggested_weight_kg": suggested_kg,
            "load_guidance": load_note,
            "substitutions": subs,
            "form_cues": ex.form_cues or [],
        })
    return out


def create_versioned_weight_plan(
    *,
    db: Session,
    user: User,
    prof: UserProfile,
    trigger_type: str = "initial",
    reason: str = "Initial personalized Weight Training plan generated from onboarding profile.",
    load_multiplier: float = 1.0,
    volume_delta: int = 0,
    evidence_snapshot: Optional[dict] = None,
) -> WorkoutPlan:
    """Create and persist a coherent 7-day Weight Training WorkoutPlan version cleanly."""
    prev = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.user_id == user.id, WorkoutPlan.status == "active")
        .order_by(WorkoutPlan.version.desc())
        .first()
    )
    next_version = 1
    if prev:
        prev.status = "superseded"
        prev.updated_at = dt.datetime.now(dt.timezone.utc)
        next_version = (
            db.query(WorkoutPlan)
            .filter(WorkoutPlan.user_id == user.id)
            .count()
            + 1
        )

    days_per_week = max(1, min(7, int(prof.workout_days_per_week or 4)))
    dur = max(10, min(120, int(prof.preferred_duration_min or 35)))
    split = _choose_split_type(days_per_week)
    today = dt.date.today()

    rationale = (
        f"{split.replace('_', ' ').title()} Weight Training split ({days_per_week} training days/wk, {dur} min) "
        f"calibrated for {prof.primary_goal.replace('_', ' ')} at {prof.fitness_level} level "
        f"using equipment [{', '.join(prof.available_equipment or ['bodyweight'])}]."
    )
    if prof.movement_restrictions:
        rationale += f" Respecting movement constraints: {', '.join(prof.movement_restrictions)}."

    plan = WorkoutPlan(
        user_id=user.id,
        version=next_version,
        previous_plan_id=prev.id if prev else None,
        training_category="weight_training",
        goal=prof.primary_goal,
        fitness_level=prof.fitness_level,
        split_type=split,
        days_per_week=days_per_week,
        session_duration_min=dur,
        start_date=today,
        review_date=today + dt.timedelta(days=28),
        status="active",
        engine_version=RULES_ENGINE_VERSION,
        ml_model_version=None,
        rationale_summary=rationale,
    )
    db.add(plan)
    db.flush()

    template = SPLIT_TEMPLATES[split]
    # Enforce exact number of active workout days vs planned rest days
    training_slots = [idx for idx, (_, muscles) in enumerate(template) if muscles]
    desired_active = days_per_week
    # Build ordered 7-day schedule matching exact days_per_week
    workout_templates = [(t, m) for (t, m) in template if m]
    active_assigned = 0
    rest_indices: set[int] = set()
    if desired_active == 1:
        rest_indices = {1, 2, 3, 4, 5, 6}
    elif desired_active == 2:
        rest_indices = {1, 2, 4, 5, 6}
    elif desired_active == 3:
        rest_indices = {1, 3, 5, 6}
    elif desired_active == 4:
        rest_indices = {2, 5, 6}
    elif desired_active == 5:
        rest_indices = {2, 6}
    elif desired_active == 6:
        rest_indices = {6}

    wt_cursor = 0
    for day_idx in range(1, 8):
        if (day_idx - 1) in rest_indices or active_assigned >= desired_active:
            db.add(
                PlannedWorkoutSession(
                    plan_id=plan.id,
                    user_id=user.id,
                    day_index=day_idx,
                    day_label=DAY_NAMES[day_idx - 1],
                    is_rest_day=True,
                    focus_title="Planned Rest & Recovery",
                    target_muscles=[],
                    prescribed_exercises=[],
                    status="pending",
                )
            )
        else:
            title, muscles = workout_templates[wt_cursor % len(workout_templates)]
            wt_cursor += 1
            active_assigned += 1
            prescribed = _pick_exercises_for_session(
                db=db,
                user=user,
                prof=prof,
                target_muscles=muscles,
                load_multiplier=load_multiplier,
                volume_delta=volume_delta,
            )
            db.add(
                PlannedWorkoutSession(
                    plan_id=plan.id,
                    user_id=user.id,
                    day_index=day_idx,
                    day_label=DAY_NAMES[day_idx - 1],
                    is_rest_day=False,
                    focus_title=title,
                    target_muscles=muscles,
                    prescribed_exercises=prescribed,
                    status="pending",
                )
            )

    db.add(
        PlanAdaptationEvent(
            user_id=user.id,
            from_plan_id=prev.id if prev else None,
            to_plan_id=plan.id,
            trigger_type=trigger_type,
            reason=reason,
            changes_summary={"split_type": split, "days_per_week": days_per_week, "load_multiplier": load_multiplier, "volume_delta": volume_delta},
            evidence_snapshot=evidence_snapshot or {},
        )
    )
    db.flush()
    return plan


def get_or_create_active_weight_plan(db: Session, user: User, prof: UserProfile) -> WorkoutPlan:
    plan = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.user_id == user.id, WorkoutPlan.status == "active")
        .order_by(WorkoutPlan.version.desc())
        .first()
    )
    if not plan:
        plan = create_versioned_weight_plan(db=db, user=user, prof=prof)
    return plan


def serialize_weight_plan(db: Session, user: User, plan: WorkoutPlan) -> dict:
    sessions = (
        db.query(PlannedWorkoutSession)
        .filter(PlannedWorkoutSession.plan_id == plan.id)
        .order_by(PlannedWorkoutSession.day_index.asc())
        .all()
    )
    adaptations = (
        db.query(PlanAdaptationEvent)
        .filter(PlanAdaptationEvent.user_id == user.id)
        .order_by(PlanAdaptationEvent.created_at.desc())
        .limit(10)
        .all()
    )
    ex_by_id = {ex.id: ex for ex in db.query(Exercise).filter(Exercise.section == "heavy_weight").all()}
    next_session = next((s for s in sessions if not s.is_rest_day and s.status == "pending"), None)
    completed_count = sum(1 for s in sessions if not s.is_rest_day and s.status in ("completed", "partial"))
    skipped_count = sum(1 for s in sessions if not s.is_rest_day and s.status == "skipped")

    serialized_sessions = []
    for s in sessions:
        phase = _build_phase_guidance(s.target_muscles or [], is_rest_day=s.is_rest_day)
        enriched_ex = [
            _enrich_exercise_details(item, ex_by_id)
            for item in (s.prescribed_exercises or [])
        ]
        serialized_sessions.append({
            "id": s.id,
            "day_index": s.day_index,
            "day_label": s.day_label,
            "is_rest_day": s.is_rest_day,
            "focus_title": s.focus_title,
            "target_muscles": s.target_muscles or [],
            "prescribed_exercises": enriched_ex,
            "warmup_steps": phase["warmup_steps"],
            "cooldown_steps": phase["cooldown_steps"],
            "status": s.status,
            "completed_workout_id": s.completed_workout_id,
        })

    return {
        "plan_id": plan.id,
        "version": plan.version,
        "previous_plan_id": plan.previous_plan_id,
        "can_restore_previous": bool(plan.previous_plan_id),
        "training_category": plan.training_category,
        "goal": plan.goal,
        "fitness_level": plan.fitness_level,
        "split_type": plan.split_type,
        "days_per_week": plan.days_per_week,
        "session_duration_min": plan.session_duration_min,
        "start_date": plan.start_date.isoformat(),
        "review_date": plan.review_date.isoformat(),
        "status": plan.status,
        "engine_version": plan.engine_version,
        "ml_model_version": plan.ml_model_version,
        "rationale_summary": plan.rationale_summary,
        "next_session_id": next_session.id if next_session else None,
        "perfect_week": {
            "completed_days": completed_count,
            "planned_days": plan.days_per_week,
            "skipped_days": skipped_count,
            "is_perfect_so_far": skipped_count == 0,
        },
        "warmup_guidance": "4 min Dynamic Warmup + 1–2 progressive warm-up sets on compound lifts.",
        "cooldown_guidance": "3–5 min relaxed breathing & gentle static stretch for trained muscles.",
        "sessions": serialized_sessions,
        "adaptations": [
            {
                "id": a.id,
                "trigger_type": a.trigger_type,
                "reason": a.reason,
                "changes_summary": a.changes_summary or {},
                "created_at": a.created_at.isoformat(),
            }
            for a in adaptations
        ],
    }


def process_workout_feedback_and_adapt(
    *,
    db: Session,
    user: User,
    prof: UserProfile,
    workout_log: WorkoutLog,
    planned_session_id: Optional[str],
    completion_status: str,
    difficulty_rating: Optional[str],
    pain_flagged: bool,
    flagged_exercise_id: Optional[str],
    pain_area: Optional[str],
    feedback_notes: str,
) -> Optional[PlanAdaptationEvent]:
    """
    Record structured workout feedback and evaluate explainable adaptation thresholds:
    - Pain flag (threshold = 1): Immediately adds exercise to disliked_exercises and creates an adapted plan excluding it.
    - Difficulty progression/deload (minimum evidence threshold = 2 consecutive 'too_easy' or 2 'too_difficult'/'partial').
    - Never alters past completed sessions or historical workout logs.
    """
    plan = get_or_create_active_weight_plan(db, user, prof)
    workout_log.plan_id = plan.id
    workout_log.plan_version = plan.version
    workout_log.completion_status = completion_status
    workout_log.difficulty_rating = difficulty_rating

    target_session = None
    if planned_session_id:
        target_session = (
            db.query(PlannedWorkoutSession)
            .filter(PlannedWorkoutSession.id == planned_session_id, PlannedWorkoutSession.plan_id == plan.id, PlannedWorkoutSession.user_id == user.id)
            .first()
        )
    if target_session and target_session.status == "pending":
        target_session.status = completion_status
        target_session.completed_workout_id = workout_log.id

    fb = WorkoutFeedbackEvent(
        user_id=user.id,
        workout_log_id=workout_log.id,
        plan_id=plan.id,
        planned_session_id=target_session.id if target_session else None,
        completion_status=completion_status,
        difficulty_rating=difficulty_rating or "appropriate",
        pain_flagged=pain_flagged,
        flagged_exercise_id=flagged_exercise_id,
        pain_area=pain_area,
        notes=feedback_notes,
    )
    db.add(fb)
    db.flush()

    if pain_flagged:
        if flagged_exercise_id:
            disliked = list(prof.disliked_exercises or [])
            if flagged_exercise_id not in disliked:
                disliked.append(flagged_exercise_id)
                prof.disliked_exercises = disliked
        if pain_area and pain_area.strip().lower() in RESTRICTION_CONTRAINDICATIONS:
            restr = list(prof.movement_restrictions or [])
            area_clean = pain_area.strip().lower()
            if area_clean not in restr:
                restr.append(area_clean)
                prof.movement_restrictions = restr

        new_plan = create_versioned_weight_plan(
            db=db,
            user=user,
            prof=prof,
            trigger_type="pain_substitution",
            reason="Replaced exercise(s) after pain/discomfort feedback. Consider consulting a qualified clinician if discomfort persists.",
            load_multiplier=0.95,
            volume_delta=0,
            evidence_snapshot={"feedback_id": fb.id, "flagged_exercise_id": flagged_exercise_id, "pain_area": pain_area},
        )
        return (
            db.query(PlanAdaptationEvent)
            .filter(PlanAdaptationEvent.to_plan_id == new_plan.id)
            .first()
        )

    # Check minimum evidence threshold (last 2 feedback events on this active plan)
    recent_fbs = (
        db.query(WorkoutFeedbackEvent)
        .filter(WorkoutFeedbackEvent.user_id == user.id, WorkoutFeedbackEvent.plan_id == plan.id)
        .order_by(WorkoutFeedbackEvent.created_at.desc())
        .limit(2)
        .all()
    )
    if len(recent_fbs) >= 2:
        if all(r.difficulty_rating == "too_easy" and r.completion_status == "completed" for r in recent_fbs):
            new_plan = create_versioned_weight_plan(
                db=db,
                user=user,
                prof=prof,
                trigger_type="progression",
                reason="Progressive overload applied (+5% suggested load threshold) after 2 consecutive 'too easy' completed sessions.",
                load_multiplier=1.05,
                volume_delta=0,
                evidence_snapshot={"feedback_ids": [r.id for r in recent_fbs]},
            )
            return db.query(PlanAdaptationEvent).filter(PlanAdaptationEvent.to_plan_id == new_plan.id).first()
        if all(r.difficulty_rating == "too_difficult" or r.completion_status == "partial" for r in recent_fbs):
            new_plan = create_versioned_weight_plan(
                db=db,
                user=user,
                prof=prof,
                trigger_type="deload",
                reason="Reduced volume/load (-10% target load, -1 set) after 2 consecutive high-difficulty or partial sessions.",
                load_multiplier=0.90,
                volume_delta=-1,
                evidence_snapshot={"feedback_ids": [r.id for r in recent_fbs]},
            )
            return db.query(PlanAdaptationEvent).filter(PlanAdaptationEvent.to_plan_id == new_plan.id).first()

    return None


def skip_planned_session(db: Session, user: User, prof: UserProfile, session_id: str) -> dict:
    """Mark a session skipped cleanly without stacking multiple sessions onto the next day."""
    plan = get_or_create_active_weight_plan(db, user, prof)
    sess = (
        db.query(PlannedWorkoutSession)
        .filter(PlannedWorkoutSession.id == session_id, PlannedWorkoutSession.plan_id == plan.id, PlannedWorkoutSession.user_id == user.id)
        .first()
    )
    if not sess:
        raise HTTPException(status_code=404, detail="Planned workout session not found")
    if sess.status == "completed":
        raise HTTPException(status_code=400, detail="Cannot skip an already completed session")

    sess.status = "skipped"
    db.add(
        WorkoutFeedbackEvent(
            user_id=user.id,
            plan_id=plan.id,
            planned_session_id=sess.id,
            completion_status="skipped",
            difficulty_rating="appropriate",
            notes="Session skipped by user; continuing safely at next scheduled day without doubling volume.",
        )
    )
    db.add(
        PlanAdaptationEvent(
            user_id=user.id,
            from_plan_id=plan.id,
            to_plan_id=plan.id,
            trigger_type="miss_reschedule",
            reason=f"{sess.day_label} ({sess.focus_title}) marked skipped. Next pending training day stays single-session to avoid overtraining/stacking.",
            changes_summary={"skipped_session_id": sess.id},
            evidence_snapshot={"day_index": sess.day_index},
        )
    )
    db.flush()
    return serialize_weight_plan(db, user, plan)


def swap_exercise_in_session(
    db: Session,
    user: User,
    prof: UserProfile,
    *,
    session_id: str,
    exercise_id: str,
    mark_disliked: bool,
    reason: str,
) -> dict:
    plan = get_or_create_active_weight_plan(db, user, prof)
    sess = (
        db.query(PlannedWorkoutSession)
        .filter(PlannedWorkoutSession.id == session_id, PlannedWorkoutSession.plan_id == plan.id, PlannedWorkoutSession.user_id == user.id)
        .first()
    )
    if not sess or sess.is_rest_day:
        raise HTTPException(status_code=404, detail="Active workout session not found")

    if mark_disliked:
        disliked = list(prof.disliked_exercises or [])
        if exercise_id not in disliked:
            disliked.append(exercise_id)
            prof.disliked_exercises = disliked

    cur_list = list(sess.prescribed_exercises or [])
    cur_ids = {item["exercise_id"] for item in cur_list}
    target_item = next((item for item in cur_list if item["exercise_id"] == exercise_id), None)
    if not target_item:
        raise HTTPException(status_code=404, detail="Exercise not in session")

    replacement_pool = _pick_exercises_for_session(
        db=db,
        user=user,
        prof=prof,
        target_muscles=[target_item["primary_muscle"]],
        extra_excluded_ids=cur_ids,
    )
    replacement = replacement_pool[0] if replacement_pool else None
    if not replacement:
        raise HTTPException(status_code=400, detail="No safe equipment-compatible substitute exercise available")

    new_list = [replacement if item["exercise_id"] == exercise_id else item for item in cur_list]
    for i, item in enumerate(new_list, start=1):
        item["order"] = i
    sess.prescribed_exercises = new_list
    db.add(
        PlanAdaptationEvent(
            user_id=user.id,
            from_plan_id=plan.id,
            to_plan_id=plan.id,
            trigger_type="equipment_swap",
            reason=f"Swapped {target_item['name']} for {replacement['name']} ({reason}).",
            changes_summary={"replaced": exercise_id, "with": replacement["exercise_id"]},
        )
    )
    db.flush()
    return serialize_weight_plan(db, user, plan)


def restore_previous_weight_plan(db: Session, user: User) -> WorkoutPlan:
    current = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.user_id == user.id, WorkoutPlan.status == "active")
        .order_by(WorkoutPlan.version.desc())
        .first()
    )
    if not current or not current.previous_plan_id:
        raise HTTPException(status_code=400, detail="No previous workout plan version is available to restore.")

    prev = (
        db.query(WorkoutPlan)
        .filter(WorkoutPlan.id == current.previous_plan_id, WorkoutPlan.user_id == user.id)
        .first()
    )
    if not prev:
        raise HTTPException(status_code=404, detail="Previous workout plan record not found.")

    current.status = "superseded"
    prev.status = "active"
    prev.updated_at = dt.datetime.now(dt.timezone.utc)
    db.add(
        PlanAdaptationEvent(
            user_id=user.id,
            from_plan_id=current.id,
            to_plan_id=prev.id,
            trigger_type="manual_restore",
            reason=f"Restored prior plan version v{prev.version} by user request.",
            changes_summary={"restored_plan_id": prev.id},
        )
    )
    db.flush()
    return prev


def adapt_planned_session_transient(
    db: Session,
    user: User,
    prof: UserProfile,
    *,
    session_id: str,
    mode: str = "standard",
    excluded_muscles: Optional[List[str]] = None,
) -> dict:
    """Return a temporary single-session adaptation without altering the persisted weekly WorkoutPlan."""
    plan = get_or_create_active_weight_plan(db, user, prof)
    sess = (
        db.query(PlannedWorkoutSession)
        .filter(PlannedWorkoutSession.id == session_id, PlannedWorkoutSession.plan_id == plan.id, PlannedWorkoutSession.user_id == user.id)
        .first()
    )
    if not sess or sess.is_rest_day:
        raise HTTPException(status_code=404, detail="Active workout session not found")

    cleaned_excl = [m.strip() for m in (excluded_muscles or []) if m.strip()][:2]
    excl_lower = {m.lower() for m in cleaned_excl}
    base_targets = list(sess.target_muscles or ["Chest", "Back", "Quads"])
    active_targets = [m for m in base_targets if m.lower() not in excl_lower] or ["Core", "Arms"]

    ov_dur: Optional[int] = None
    ov_eq: Optional[set[str]] = None
    load_mult = 1.0
    vol_delta = 0
    note = "Standard weekly session loaded."

    if mode == "express_15m":
        ov_dur = 20
        note = "15–20 Min Express: Streamlined top strength movements."
    elif mode == "no_equipment":
        ov_eq = {"bodyweight", "bands", "dumbbell"}
        note = "Minimal / No-Gear Adapt: Bodyweight & compact alternatives selected."
    elif mode == "lower_intensity":
        load_mult = 0.85
        vol_delta = -1
        note = "Lower Intensity: Reduced volume & lighter target RPE today."

    if cleaned_excl:
        note += f" Excluding sore muscles: {', '.join(cleaned_excl)}."

    raw_picks = _pick_exercises_for_session(
        db=db,
        user=user,
        prof=prof,
        target_muscles=active_targets,
        load_multiplier=load_mult,
        volume_delta=vol_delta,
        override_duration_min=ov_dur,
        override_equipment=ov_eq,
        excluded_muscles=excl_lower,
    )
    ex_by_id = {ex.id: ex for ex in db.query(Exercise).filter(Exercise.section == "heavy_weight").all()}
    enriched = [_enrich_exercise_details(item, ex_by_id) for item in raw_picks]
    phase = _build_phase_guidance(active_targets, is_rest_day=False)
    return {
        "id": sess.id,
        "day_index": sess.day_index,
        "day_label": sess.day_label,
        "is_rest_day": False,
        "focus_title": sess.focus_title if mode == "standard" and not cleaned_excl else f"{sess.focus_title} (Adapted)",
        "target_muscles": active_targets,
        "prescribed_exercises": enriched,
        "warmup_steps": phase["warmup_steps"],
        "cooldown_steps": phase["cooldown_steps"],
        "adapt_mode": mode,
        "excluded_muscles": cleaned_excl,
        "adaptation_note": note,
        "session_duration_min": ov_dur or plan.session_duration_min,
        "transient_override": True,
    }


def compute_ml_readiness_report(db: Session) -> dict:
    """
    Phase 5: Honest, privacy-respecting ML Data Readiness Report.
    - Aggregates ONLY counts from consented users (ml_training_consent == True).
    - Never fabricates metrics or enables ML inference before thresholds pass.
    """
    MIN_CONSENTED_USERS = 100
    MIN_FEEDBACK_EVENTS = 500

    total_users = db.query(User.id).count()
    consented_ids = [
        r[0]
        for r in db.query(UserProfile.user_id).filter(UserProfile.ml_training_consent == True).all()  # noqa: E712
    ]
    consented_users = len(consented_ids)

    if consented_ids:
        consented_workouts = db.query(WorkoutLog.id).filter(WorkoutLog.user_id.in_(consented_ids)).count()
        consented_feedbacks = db.query(WorkoutFeedbackEvent).filter(WorkoutFeedbackEvent.user_id.in_(consented_ids)).all()
        fb_count = len(consented_feedbacks)
        completed_cnt = sum(1 for f in consented_feedbacks if f.completion_status == "completed")
        pain_cnt = sum(1 for f in consented_feedbacks if f.pain_flagged)
        completion_rate = round(completed_cnt / fb_count, 3) if fb_count > 0 else None
        pain_rate = round(pain_cnt / fb_count, 3) if fb_count > 0 else None
    else:
        consented_workouts = 0
        fb_count = 0
        completion_rate = None
        pain_rate = None

    blockers = []
    if consented_users < MIN_CONSENTED_USERS:
        blockers.append(f"Need {MIN_CONSENTED_USERS} opted-in consented users (currently {consented_users}).")
    if fb_count < MIN_FEEDBACK_EVENTS:
        blockers.append(f"Need {MIN_FEEDBACK_EVENTS} consented workout feedback events (currently {fb_count}).")

    ready = len(blockers) == 0
    return {
        "ml_active": False,  # Disabled until evaluated held-out model passes gate & approval
        "active_engine": RULES_ENGINE_VERSION,
        "readiness_passed": ready,
        "blockers": blockers,
        "privacy_policy": {
            "cross_user_training_requires_explicit_opt_in": True,
            "default_ml_training_consent": False,
            "identifiable_fields_excluded": ["email", "full_name", "device_tokens", "raw_notes"],
            "account_deletion_exclusion": "Deleted accounts cascade-remove records from future training snapshots; any future trained artifact must rebuild on next scheduled cycle.",
        },
        "measured_dataset": {
            "total_registered_users": total_users,
            "consented_users": consented_users,
            "consented_workout_logs": consented_workouts,
            "consented_feedback_events": fb_count,
            "completion_rate": completion_rate,
            "pain_flag_rate": pain_rate,
        },
        "thresholds": {
            "min_consented_users": MIN_CONSENTED_USERS,
            "min_consented_feedback_events": MIN_FEEDBACK_EVENTS,
        },
        "proposed_evaluation_plan": {
            "task": "Exercise preference & session-completion ranker comparing against rules-wt-v1.0 baseline",
            "split_strategy": "GroupShuffleSplit by user_id + temporal holdout (prevents user & future leakage)",
            "candidate_models": ["LogisticRegression / LightGBM ranker (CPU offline training, server-flagged inference)"],
        },
    }
