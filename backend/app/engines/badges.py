from __future__ import annotations

import datetime as dt
from typing import Optional

from sqlalchemy import func
from sqlalchemy.orm import Session

from ..models import (
    BadgeDefinition,
    ChallengeJoin,
    CommunityPost,
    ConsistencyChallengeEnrollment,
    ExercisePersonalRecord,
    GpsActivity,
    MealLog,
    User,
    UserBadge,
    WorkoutLog,
)

BADGE_CATEGORIES = (
    ("consistency", "Consistency"),
    ("strength", "Strength"),
    ("endurance", "Endurance"),
    ("nutrition", "Nutrition"),
    ("community", "Community & Challenges"),
)

DEFAULT_BADGES = [
    # 1. Consistency
    {
        "id": "bdg-consistency-first-workout",
        "category": "consistency",
        "name": "First Step Completed",
        "description": "Completed and logged your very first workout session on FitHub.",
        "criteria_label": "Complete 1 verified workout session",
        "metric_key": "workouts_completed",
        "target_value": 1.0,
        "tier": "bronze",
    },
    {
        "id": "bdg-consistency-7d",
        "category": "consistency",
        "name": "7-Day Momentum",
        "description": "Maintained a verified 7-day active training streak.",
        "criteria_label": "Reach a 7-day workout streak",
        "metric_key": "streak_days",
        "target_value": 7.0,
        "tier": "silver",
    },
    {
        "id": "bdg-consistency-10-workouts",
        "category": "consistency",
        "name": "10 Workouts Club",
        "description": "Showed up and logged 10 full workouts across any discipline.",
        "criteria_label": "Complete 10 verified workout sessions",
        "metric_key": "workouts_completed",
        "target_value": 10.0,
        "tier": "silver",
    },
    {
        "id": "bdg-consistency-90d",
        "category": "consistency",
        "name": "90-Day Iron Consistency",
        "description": "Completed the full 90-day FitHub Consistency Challenge within weekly schedule rules.",
        "criteria_label": "Complete the 90-day Consistency Challenge",
        "metric_key": "consistency_challenge_90",
        "target_value": 1.0,
        "tier": "platinum",
    },
    # 2. Strength
    {
        "id": "bdg-strength-first-pr",
        "category": "strength",
        "name": "First Personal Record",
        "description": "Set your first verified estimated 1RM or weighted personal record.",
        "criteria_label": "Unlock 1 verified exercise PR",
        "metric_key": "prs_unlocked",
        "target_value": 1.0,
        "tier": "bronze",
    },
    {
        "id": "bdg-strength-5-prs",
        "category": "strength",
        "name": "PR Collector",
        "description": "Recorded 5 distinct personal records across your strength exercises.",
        "criteria_label": "Unlock 5 verified exercise PRs",
        "metric_key": "prs_unlocked",
        "target_value": 5.0,
        "tier": "silver",
    },
    {
        "id": "bdg-strength-volume-10k",
        "category": "strength",
        "name": "10,000 kg Lifter",
        "description": "Moved 10,000 kg in cumulative verified workout training volume.",
        "criteria_label": "Log 10,000 kg cumulative strength volume",
        "metric_key": "strength_volume_kg",
        "target_value": 10000.0,
        "tier": "gold",
    },
    # 3. Endurance
    {
        "id": "bdg-endurance-cardio-starter",
        "category": "endurance",
        "name": "Engine Builder",
        "description": "Completed a cardio, HIIT, yoga endurance flow, or outdoor GPS activity.",
        "criteria_label": "Log 1 cardio, HIIT, or GPS session",
        "metric_key": "cardio_sessions",
        "target_value": 1.0,
        "tier": "bronze",
    },
    {
        "id": "bdg-endurance-10km",
        "category": "endurance",
        "name": "10 km Distance Stride",
        "description": "Logged at least 10 km across verified GPS outdoor activities.",
        "criteria_label": "Cover 10 km total verified GPS distance",
        "metric_key": "gps_distance_km",
        "target_value": 10.0,
        "tier": "silver",
    },
    # 4. Nutrition (strictly fueling consistency, never body shape/weight/restriction)
    {
        "id": "bdg-nutrition-5-meals",
        "category": "nutrition",
        "name": "Mindful Fueling",
        "description": "Logged 5 real meals to build steady nutritional awareness.",
        "criteria_label": "Log 5 verified meals",
        "metric_key": "meals_logged",
        "target_value": 5.0,
        "tier": "bronze",
    },
    {
        "id": "bdg-nutrition-7-days",
        "category": "nutrition",
        "name": "7-Day Fuel Tracker",
        "description": "Logged meals across 7 distinct calendar days.",
        "criteria_label": "Log meals on 7 distinct days",
        "metric_key": "meal_days",
        "target_value": 7.0,
        "tier": "silver",
    },
    # 5. Community & Challenges
    {
        "id": "bdg-community-first-challenge",
        "category": "community",
        "name": "Challenge Contender",
        "description": "Joined an official FitHub training or wellness challenge.",
        "criteria_label": "Join 1 FitHub challenge",
        "metric_key": "challenges_joined",
        "target_value": 1.0,
        "tier": "bronze",
    },
    {
        "id": "bdg-community-tribe-post",
        "category": "community",
        "name": "Tribe Contributor",
        "description": "Shared an authentic milestone with the FitHub community.",
        "criteria_label": "Publish 1 community post",
        "metric_key": "community_posts",
        "target_value": 1.0,
        "tier": "bronze",
    },
]


def ensure_badge_catalog(db: Session) -> None:
    """Ensure all 5-category canonical badges exist without modifying retired badges."""
    existing_ids = {r[0] for r in db.query(BadgeDefinition.id).all()}
    added = False
    for spec in DEFAULT_BADGES:
        if spec["id"] not in existing_ids:
            db.add(BadgeDefinition(**spec))
            added = True
    if added:
        db.commit()


def compute_user_badge_metrics(db: Session, user: User) -> dict[str, float]:
    """Read-only aggregation strictly from verified persisted user event tables."""
    workouts_count = db.query(WorkoutLog.id).filter(WorkoutLog.user_id == user.id).count()
    total_volume = (
        db.query(func.coalesce(func.sum(WorkoutLog.total_volume_kg), 0.0))
        .filter(WorkoutLog.user_id == user.id)
        .scalar()
        or 0.0
    )
    cardio_workouts = (
        db.query(WorkoutLog.id)
        .filter(WorkoutLog.user_id == user.id, WorkoutLog.category.in_(["cardio_hiit", "cardio", "hiit", "endurance"]))
        .count()
    )
    gps_count = db.query(GpsActivity.id).filter(GpsActivity.user_id == user.id).count()
    gps_dist = (
        db.query(func.coalesce(func.sum(GpsActivity.distance_km), 0.0))
        .filter(GpsActivity.user_id == user.id)
        .scalar()
        or 0.0
    )
    pr_count = db.query(ExercisePersonalRecord.id).filter(ExercisePersonalRecord.user_id == user.id).count()
    meals_count = db.query(MealLog.id).filter(MealLog.user_id == user.id).count()
    meal_days = (
        db.query(func.count(func.distinct(MealLog.logged_date)))
        .filter(MealLog.user_id == user.id)
        .scalar()
        or 0
    )
    challenges_joined = db.query(ChallengeJoin.id).filter(ChallengeJoin.user_id == user.id).count()
    c90_completed = (
        db.query(ConsistencyChallengeEnrollment.id)
        .filter(
            ConsistencyChallengeEnrollment.user_id == user.id,
            ConsistencyChallengeEnrollment.status == "completed",
        )
        .count()
    )
    posts_count = db.query(CommunityPost.id).filter(CommunityPost.user_id == user.id).count()

    return {
        "workouts_completed": float(workouts_count),
        "streak_days": float(max(user.longest_streak_days or 0, user.current_streak_days or 0)),
        "consistency_challenge_90": float(1 if c90_completed > 0 else 0),
        "prs_unlocked": float(pr_count),
        "strength_volume_kg": round(float(total_volume), 1),
        "cardio_sessions": float(cardio_workouts + gps_count),
        "gps_distance_km": round(float(gps_dist), 2),
        "meals_logged": float(meals_count),
        "meal_days": float(meal_days),
        "challenges_joined": float(challenges_joined + c90_completed),
        "community_posts": float(posts_count),
    }


def evaluate_and_award_badges(
    db: Session,
    user: User,
    *,
    source_event_id: Optional[str] = None,
    challenge_id: Optional[str] = None,
) -> list[dict]:
    """
    Idempotently evaluate active badges from verified backend events.
    - Never revokes already-earned badges (even if definitions are retired or profile edits occur).
    - Never duplicates a badge via UserBadge unique constraint (user_id, badge_id).
    """
    ensure_badge_catalog(db)
    metrics = compute_user_badge_metrics(db, user)
    active_defs = db.query(BadgeDefinition).filter(BadgeDefinition.is_active == True).all()  # noqa: E712
    already_earned = {ub.badge_id: ub for ub in db.query(UserBadge).filter(UserBadge.user_id == user.id).all()}

    newly_unlocked: list[dict] = []
    now = dt.datetime.now(dt.timezone.utc)
    for bdef in active_defs:
        if bdef.id in already_earned:
            continue
        current_val = float(metrics.get(bdef.metric_key, 0.0))
        if current_val >= float(bdef.target_value):
            ub = UserBadge(
                user_id=user.id,
                badge_id=bdef.id,
                category=bdef.category,
                progress_value=min(current_val, float(bdef.target_value)),
                target_value=float(bdef.target_value),
                source_event_id=source_event_id,
                challenge_id=challenge_id if bdef.metric_key == "consistency_challenge_90" else None,
                reward_status="pro_entitled" if bdef.id == "bdg-consistency-90d" else "none",
                earned_at=now,
            )
            db.add(ub)
            newly_unlocked.append(
                {
                    "id": bdef.id,
                    "category": bdef.category,
                    "name": bdef.name,
                    "tier": bdef.tier,
                    "criteria_label": bdef.criteria_label,
                    "earned_at": now.isoformat(),
                }
            )
    if newly_unlocked:
        db.flush()
    return newly_unlocked


def build_badges_payload(db: Session, user: User) -> dict:
    """Return all 5 categories, earned badges (including retired ones if earned), and real progress."""
    ensure_badge_catalog(db)
    metrics = compute_user_badge_metrics(db, user)
    defs = db.query(BadgeDefinition).order_by(BadgeDefinition.category, BadgeDefinition.target_value).all()
    earned_map = {ub.badge_id: ub for ub in db.query(UserBadge).filter(UserBadge.user_id == user.id).all()}

    categories_out = []
    for cat_key, cat_label in BADGE_CATEGORIES:
        cat_badges = []
        earned_in_cat = 0
        for bdef in defs:
            if bdef.category != cat_key:
                continue
            ub = earned_map.get(bdef.id)
            if not bdef.is_active and ub is None:
                continue  # retired badges are hidden unless the user already earned them
            raw_val = float(metrics.get(bdef.metric_key, 0.0))
            target = float(bdef.target_value)
            progress = target if ub is not None else min(raw_val, target)
            pct = 100 if ub is not None else (int(round((progress / target) * 100)) if target > 0 else 0)
            if ub is not None:
                earned_in_cat += 1
            cat_badges.append(
                {
                    "id": bdef.id,
                    "category": bdef.category,
                    "category_label": cat_label,
                    "name": bdef.name,
                    "description": bdef.description,
                    "criteria_label": bdef.criteria_label,
                    "tier": bdef.tier,
                    "is_active": bdef.is_active,
                    "earned": ub is not None,
                    "earned_at": ub.earned_at.isoformat() if ub else None,
                    "source_event_id": ub.source_event_id if ub else None,
                    "progress_value": round(progress, 2),
                    "target_value": target,
                    "progress_pct": pct,
                }
            )
        categories_out.append(
            {
                "category": cat_key,
                "label": cat_label,
                "earned_count": earned_in_cat,
                "total_count": len(cat_badges),
                "badges": cat_badges,
            }
        )

    total_earned = sum(c["earned_count"] for c in categories_out)
    total_visible = sum(c["total_count"] for c in categories_out)
    return {
        "categories": categories_out,
        "summary": {
            "category_count": len(categories_out),
            "earned_count": total_earned,
            "total_count": total_visible,
        },
        "metrics_snapshot": metrics,
    }
