from __future__ import annotations

import datetime as dt
from typing import Dict, List, Optional

from sqlalchemy.orm import Session

from ..models import (
    DailyHabit,
    ExercisePersonalRecord,
    MealLog,
    User,
    UserProfile,
    WorkoutFeedbackEvent,
    WorkoutLog,
)


def _as_utc(ts: Optional[dt.datetime]) -> Optional[dt.datetime]:
    if ts is None:
        return None
    return ts if ts.tzinfo else ts.replace(tzinfo=dt.timezone.utc)


def _clamp_pct(val: float) -> int:
    return max(0, min(100, int(round(val))))


def compute_fithub_athlete_score_and_digest(
    db: Session,
    *,
    user: User,
    prof: UserProfile,
    now_utc: Optional[dt.datetime] = None,
) -> Dict:
    """
    Compute the 90-day FitHub Athlete Score (FAS) across 5 verified pillars
    (Consistency, Strength, Volume, Form/Technique, Habit Adherence) and the
    7-day / Monday Weekly Training Digest strictly from authoritative logs.
    """
    now = _as_utc(now_utc) or dt.datetime.now(dt.timezone.utc)
    since_90d = now - dt.timedelta(days=90)
    today_date = now.date()
    week_start_date = today_date - dt.timedelta(days=today_date.weekday())
    since_7d = dt.datetime.combine(today_date - dt.timedelta(days=6), dt.time.min, tzinfo=dt.timezone.utc)

    logs_90d: List[WorkoutLog] = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == user.id, WorkoutLog.logged_at >= since_90d)
        .all()
    )
    completed_90d = [w for w in logs_90d if (w.completion_status or "completed") != "skipped"]

    prs: List[ExercisePersonalRecord] = (
        db.query(ExercisePersonalRecord)
        .filter(ExercisePersonalRecord.user_id == user.id)
        .all()
    )
    feedbacks_90d: List[WorkoutFeedbackEvent] = (
        db.query(WorkoutFeedbackEvent)
        .filter(WorkoutFeedbackEvent.user_id == user.id, WorkoutFeedbackEvent.created_at >= since_90d)
        .all()
    )
    habits_90d: List[DailyHabit] = (
        db.query(DailyHabit)
        .filter(DailyHabit.user_id == user.id, DailyHabit.habit_date >= since_90d.date())
        .all()
    )
    meals_7d_count: int = (
        db.query(MealLog.id)
        .filter(MealLog.user_id == user.id, MealLog.logged_date >= (today_date - dt.timedelta(days=6)))
        .count()
    )

    # 1. Consistency Pillar (unique workout days vs elapsed planned cadence)
    unique_days_90d = {
        (_as_utc(w.logged_at) or now).date()
        for w in completed_90d
    }
    weekly_target = max(1, min(7, int(prof.workout_days_per_week or 4)))
    created_utc = _as_utc(user.created_at) or now
    elapsed_days = max(7, min(90, (now.date() - created_utc.date()).days + 1))
    expected_sessions = max(1.0, (elapsed_days / 7.0) * weekly_target)
    consistency_score = _clamp_pct((len(unique_days_90d) / expected_sessions) * 100.0) if unique_days_90d else 0

    # 2. Strength Pillar (verified 1RM relative to body weight + PR breadth)
    body_w = max(40.0, float(prof.weight_kg or 70.0))
    if prs:
        avg_1rm = sum(float(pr.estimated_1rm_kg or 0.0) for pr in prs) / len(prs)
        rel_strength_ratio = avg_1rm / body_w
        strength_score = _clamp_pct(min(70.0, rel_strength_ratio * 55.0) + min(30.0, len(prs) * 6.0))
    elif completed_90d:
        avg_session_vol = sum(float(w.total_volume_kg or 0.0) for w in completed_90d) / len(completed_90d)
        strength_score = _clamp_pct(min(60.0, avg_session_vol / 45.0) + 15.0) if avg_session_vol > 0 else 20
    else:
        strength_score = 0

    # 3. Volume / Endurance Pillar (90-day minutes + tonnage)
    total_min_90d = sum(int(w.duration_min or 0) for w in completed_90d)
    total_vol_90d = sum(float(w.total_volume_kg or 0.0) for w in completed_90d)
    if completed_90d:
        min_component = min(60.0, (total_min_90d / max(1.0, (elapsed_days / 7.0) * weekly_target * 25.0)) * 60.0)
        vol_component = min(40.0, (total_vol_90d / max(1.0, expected_sessions * 1500.0)) * 40.0)
        volume_score = _clamp_pct(min_component + vol_component)
    else:
        volume_score = 0

    # 4. Form & Technique Pillar (feedback completion cleanly without pain)
    if feedbacks_90d:
        clean_count = sum(
            1
            for fb in feedbacks_90d
            if fb.completion_status == "completed" and not fb.pain_flagged
        )
        form_score = _clamp_pct((clean_count / len(feedbacks_90d)) * 100.0)
    elif completed_90d:
        form_score = 70
    else:
        form_score = 0

    # 5. Habit Adherence Pillar (hydration, steps, sleep averages)
    water_tgt = max(1500, int(prof.water_target_ml or 2800))
    if habits_90d:
        per_day_scores = [
            min(40.0, (float(h.water_ml or 0) / water_tgt) * 40.0)
            + min(40.0, (float(h.steps or 0) / 8000.0) * 40.0)
            + min(20.0, (float(h.sleep_hours or 0.0) / 7.5) * 20.0)
            for h in habits_90d
        ]
        habits_score = _clamp_pct(sum(per_day_scores) / len(per_day_scores))
    else:
        habits_score = 0

    if not completed_90d:
        overall_score = _clamp_pct(habits_score * 0.15)
        tier = "Baseline Ready"
    else:
        overall_score = _clamp_pct(
            0.30 * consistency_score
            + 0.25 * strength_score
            + 0.20 * volume_score
            + 0.15 * form_score
            + 0.10 * habits_score
        )
        if overall_score >= 75:
            tier = "Apex Athlete"
        elif overall_score >= 55:
            tier = "Contender"
        elif overall_score >= 30:
            tier = "Challenger"
        else:
            tier = "Rookie"

    total_xp = len(completed_90d) * 100 + len(prs) * 150 + int(user.grow_coins or 0)
    athlete_level = 1 + (total_xp // 500)
    xp_in_level = total_xp % 500

    # Rolling 7-day / Current Week Training Digest
    logs_7d = [w for w in completed_90d if (_as_utc(w.logged_at) or now) >= since_7d]
    days_this_week = {
        (_as_utc(w.logged_at) or now).date()
        for w in completed_90d
        if (_as_utc(w.logged_at) or now).date() >= week_start_date
    }
    prs_7d = [p for p in prs if p.achieved_at and (_as_utc(p.achieved_at) or now) >= since_7d]
    minutes_7d = sum(int(w.duration_min or 0) for w in logs_7d)
    volume_7d = round(sum(float(w.total_volume_kg or 0.0) for w in logs_7d), 1)
    adherence_pct_7d = _clamp_pct((len(days_this_week) / weekly_target) * 100.0)

    if len(logs_7d) == 0:
        digest_headline = "Complete your first session this week to unlock your Weekly Training Digest."
    elif adherence_pct_7d >= 100:
        digest_headline = f"Weekly target achieved: {len(days_this_week)}/{weekly_target} planned days trained cleanly."
    else:
        digest_headline = f"{len(logs_7d)} workout(s) · {minutes_7d} min trained in the past 7 days ({adherence_pct_7d}% of weekly target)."

    return {
        "schema_version": "fithub-fas-v1",
        "window_days": 90,
        "athlete_score": overall_score,
        "athlete_tier": tier,
        "athlete_level": athlete_level,
        "total_xp": total_xp,
        "xp_to_next_level": 500 - xp_in_level,
        "workouts_90d": len(completed_90d),
        "prs_tracked": len(prs),
        "pillars": [
            {"id": "consistency", "label": "Consistency", "score": consistency_score, "weight_pct": 30},
            {"id": "strength", "label": "Strength (1RM)", "score": strength_score, "weight_pct": 25},
            {"id": "volume", "label": "Volume & Endurance", "score": volume_score, "weight_pct": 20},
            {"id": "form", "label": "Form & Technique", "score": form_score, "weight_pct": 15},
            {"id": "habits", "label": "Habit Adherence", "score": habits_score, "weight_pct": 10},
        ],
        "weekly_digest": {
            "period_start": (today_date - dt.timedelta(days=6)).isoformat(),
            "period_end": today_date.isoformat(),
            "workouts_completed_7d": len(logs_7d),
            "planned_days_this_week": len(days_this_week),
            "weekly_target_days": weekly_target,
            "weekly_adherence_pct": adherence_pct_7d,
            "minutes_trained_7d": minutes_7d,
            "total_volume_kg_7d": volume_7d,
            "prs_earned_7d": len(prs_7d),
            "meals_logged_7d": meals_7d_count,
            "current_streak_days": int(user.current_streak_days or 0),
            "headline": digest_headline,
        },
    }
