from __future__ import annotations

import datetime as dt
from typing import Optional
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from sqlalchemy.orm import Session

from ..models import (
    ConsistencyChallengeDay,
    ConsistencyChallengeEnrollment,
    GymMembership,
    GymPartner,
    PromotionalEntitlement,
    User,
    UserProfile,
    UserSubscription,
    WorkoutLog,
)

CHALLENGE_TOTAL_DAYS = 90
REWARD_DURATION_DAYS = 30

_TZ_OFFSET_FALLBACKS = {
    "UTC": dt.timezone.utc,
    "GMT": dt.timezone.utc,
    "Asia/Kolkata": dt.timezone(dt.timedelta(hours=5, minutes=30)),
    "Asia/Calcutta": dt.timezone(dt.timedelta(hours=5, minutes=30)),
    "IST": dt.timezone(dt.timedelta(hours=5, minutes=30)),
    "America/New_York": dt.timezone(dt.timedelta(hours=-5)),
    "America/Los_Angeles": dt.timezone(dt.timedelta(hours=-8)),
    "Europe/London": dt.timezone.utc,
    "Asia/Dubai": dt.timezone(dt.timedelta(hours=4)),
    "Asia/Tokyo": dt.timezone(dt.timedelta(hours=9)),
}


def resolve_timezone(tz_name: Optional[str]) -> dt.tzinfo:
    """Resolve IANA timezone name or ±HH:MM offset with safe fallback when tzdata is absent."""
    clean = (tz_name or "UTC").strip()
    if not clean or clean.upper() == "UTC":
        return dt.timezone.utc
    if clean.startswith(("+", "-")) and ":" in clean:
        try:
            sign = 1 if clean[0] == "+" else -1
            hh, mm = clean[1:].split(":", 1)
            return dt.timezone(sign * dt.timedelta(hours=int(hh), minutes=int(mm)))
        except ValueError:
            return dt.timezone.utc
    try:
        return ZoneInfo(clean)
    except (ZoneInfoNotFoundError, KeyError, ValueError):
        return _TZ_OFFSET_FALLBACKS.get(clean, dt.timezone.utc)


def to_local_date(ts: dt.datetime, tz_name: str) -> dt.date:
    tz = resolve_timezone(tz_name)
    aware = ts if ts.tzinfo is not None else ts.replace(tzinfo=dt.timezone.utc)
    return aware.astimezone(tz).date()


def challenge_rules_summary(planned_workouts_per_week: int) -> dict:
    weekly_target = max(1, min(7, int(planned_workouts_per_week)))
    rest_quota = 7 - weekly_target
    return {
        "duration_days": CHALLENGE_TOTAL_DAYS,
        "reward_pro_days": REWARD_DURATION_DAYS,
        "planned_workouts_per_week": weekly_target,
        "allowed_rest_days_per_week": rest_quota,
        "policy": {
            "planned_rest_days": f"Up to {rest_quota} planned rest day(s) per 7-day block do NOT break the challenge.",
            "missed_day_rule": "Exceeding the weekly planned rest-day allowance fails the challenge immediately; no silent grace days.",
            "timezone_handling": "Evaluated using the user's configured challenge timezone snapshot.",
            "duplicate_and_offline": "Duplicate workouts on the same calendar day count once; idempotent client_event_id prevents replay inflation.",
            "injury_or_illness": "No automatic injury pause; users may restart a clean 90-day attempt at any time.",
            "reward_entitlement": "30-day FitHub Pro promotional entitlement is non-transferable, limited to 1 per account, and never touches payment history.",
        },
    }


def _workout_dates_for_user(db: Session, user_id: str, tz_name: str) -> dict[dt.date, str]:
    logs = (
        db.query(WorkoutLog)
        .filter(WorkoutLog.user_id == user_id)
        .order_by(WorkoutLog.logged_at.asc())
        .all()
    )
    by_date: dict[dt.date, str] = {}
    for w in logs:
        d = to_local_date(w.logged_at, tz_name)
        if d not in by_date:
            by_date[d] = w.id
    return by_date


def sync_consistency_challenge(
    db: Session,
    user: User,
    prof: UserProfile,
    *,
    as_of_utc: Optional[dt.datetime] = None,
) -> tuple[Optional[ConsistencyChallengeEnrollment], bool]:
    """
    Re-evaluate active 90-day challenge enrollment against persisted WorkoutLog dates.
    Returns (latest_enrollment, newly_completed_flag).
    """
    now_utc = as_of_utc or dt.datetime.now(dt.timezone.utc)
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=dt.timezone.utc)

    enrollment = (
        db.query(ConsistencyChallengeEnrollment)
        .filter(ConsistencyChallengeEnrollment.user_id == user.id)
        .order_by(ConsistencyChallengeEnrollment.created_at.desc())
        .first()
    )
    if not enrollment or enrollment.status in ("completed", "failed"):
        return enrollment, False

    today_local = to_local_date(now_utc, enrollment.timezone_name)
    days_since_start = (today_local - enrollment.start_date).days
    if days_since_start < 0:
        return enrollment, False

    max_eval_day = min(CHALLENGE_TOTAL_DAYS, days_since_start + 1)
    workout_dates = _workout_dates_for_user(db, user.id, enrollment.timezone_name)
    weekly_target = max(1, min(7, enrollment.planned_workouts_per_week))
    rest_limit_per_week = 7 - weekly_target

    existing_days = {
        d.day_number: d
        for d in db.query(ConsistencyChallengeDay)
        .filter(ConsistencyChallengeDay.enrollment_id == enrollment.id)
        .all()
    }

    rest_used_by_week: dict[int, int] = {}
    failed_day_num: Optional[int] = None

    for day_num in range(1, max_eval_day + 1):
        cal_date = enrollment.start_date + dt.timedelta(days=day_num - 1)
        week_idx = (day_num - 1) // 7
        used_rest = rest_used_by_week.get(week_idx, 0)
        has_workout = cal_date in workout_dates

        if has_workout:
            status = "workout_completed"
            src_id = workout_dates[cal_date]
        elif day_num == max_eval_day and cal_date == today_local and day_num < CHALLENGE_TOTAL_DAYS:
            # Today is still open until midnight unless it's Day 90 without a workout (wait: on Day 90 wait until workout OR past)
            continue
        elif cal_date == today_local and day_num == CHALLENGE_TOTAL_DAYS and used_rest >= rest_limit_per_week:
            # Day 90 still has time today to complete the final required workout
            continue
        elif used_rest < rest_limit_per_week:
            status = "planned_rest"
            src_id = None
            rest_used_by_week[week_idx] = used_rest + 1
        else:
            status = "missed"
            src_id = None

        row = existing_days.get(day_num)
        if not row:
            row = ConsistencyChallengeDay(
                enrollment_id=enrollment.id,
                day_number=day_num,
                calendar_date=cal_date,
                day_status=status,
                source_workout_id=src_id,
                evaluated_at=now_utc,
            )
            db.add(row)
            existing_days[day_num] = row
        else:
            row.day_status = status
            row.source_workout_id = src_id
            row.evaluated_at = now_utc

        if status == "missed":
            failed_day_num = day_num
            break

    if failed_day_num is not None:
        enrollment.status = "failed"
        enrollment.failure_reason = (
            f"Exceeded planned weekly rest limit ({rest_limit_per_week} rest day(s)/week) on Day {failed_day_num}."
        )
        db.flush()
        return enrollment, False

    # Completed ONLY when all 90 days (1..90) exist in ledger with workout_completed or planned_rest
    qualified_days = [
        existing_days[d]
        for d in range(1, CHALLENGE_TOTAL_DAYS + 1)
        if d in existing_days and existing_days[d].day_status in ("workout_completed", "planned_rest")
    ]
    if len(qualified_days) == CHALLENGE_TOTAL_DAYS:
        enrollment.status = "completed"
        enrollment.completed_at = now_utc
        # Issue ONE server-authoritative PromotionalEntitlement if user has never received one
        already_rewarded = (
            db.query(PromotionalEntitlement.id)
            .filter(
                PromotionalEntitlement.user_id == user.id,
                PromotionalEntitlement.source_type == "consistency_90d",
            )
            .first()
            is not None
        )
        if not already_rewarded:
            db.add(
                PromotionalEntitlement(
                    user_id=user.id,
                    tier_code="pro",
                    source_type="consistency_90d",
                    source_id=enrollment.id,
                    duration_days=REWARD_DURATION_DAYS,
                    status="available",
                )
            )
        db.flush()
        return enrollment, True

    db.flush()
    return enrollment, False


def sync_promotional_entitlements(
    db: Session,
    user: User,
    *,
    now_utc: Optional[dt.datetime] = None,
) -> Optional[PromotionalEntitlement]:
    """Expire elapsed promo rewards cleanly and ensure user's effective tier stays accurate."""
    now = now_utc or dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)

    promos = (
        db.query(PromotionalEntitlement)
        .filter(PromotionalEntitlement.user_id == user.id)
        .order_by(PromotionalEntitlement.created_at.desc())
        .all()
    )
    changed = False
    for pr in promos:
        if pr.status == "active" and pr.expires_at is not None:
            exp = pr.expires_at if pr.expires_at.tzinfo is not None else pr.expires_at.replace(tzinfo=dt.timezone.utc)
            if exp <= now:
                pr.status = "expired"
                changed = True

    active_promo = next((p for p in promos if p.status == "active"), None)
    if active_promo and active_promo.starts_at is not None:
        st = active_promo.starts_at if active_promo.starts_at.tzinfo is not None else active_promo.starts_at.replace(tzinfo=dt.timezone.utc)
        if st <= now and user.subscription_tier == "free":
            user.subscription_tier = active_promo.tier_code
            changed = True

    if changed and not active_promo and user.subscription_tier == "pro":
        has_paid = (
            db.query(UserSubscription.id)
            .filter(UserSubscription.user_id == user.id, UserSubscription.status == "active", UserSubscription.plan_id != "plan-free")
            .first()
            is not None
        )
        has_gym = (
            db.query(GymMembership.id)
            .join(GymPartner, GymMembership.gym_id == GymPartner.id)
            .filter(GymMembership.user_id == user.id, GymMembership.status == "active", GymPartner.status == "active")
            .first()
            is not None
        )
        if not has_paid and not has_gym:
            user.subscription_tier = "free"

    if changed:
        db.flush()
    return promos[0] if promos else None


def claim_consistency_reward(
    db: Session,
    user: User,
    *,
    now_utc: Optional[dt.datetime] = None,
) -> PromotionalEntitlement:
    """
    Server-authoritative, idempotent claim for the 30-day FitHub Pro reward.
    - Rejects if no completed 90-day challenge entitlement is 'available'.
    - Extends after active UserSubscription expiry when paid sub has an end date, or starts immediately for free users.
    - Never creates or alters PaymentMandate or PaymentTransaction records.
    """
    from fastapi import HTTPException

    now = now_utc or dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)

    promo = sync_promotional_entitlements(db, user, now_utc=now)
    if not promo:
        raise HTTPException(
            status_code=400,
            detail="No verified 90-day Consistency Challenge reward is available yet.",
        )
    if promo.status == "active":
        return promo
    if promo.status == "expired":
        raise HTTPException(status_code=409, detail="This 30-day FitHub Pro promotional reward has expired.")
    if promo.status != "available":
        raise HTTPException(status_code=400, detail="Reward is not claimable in its current state.")

    paid_sub = (
        db.query(UserSubscription)
        .filter(
            UserSubscription.user_id == user.id,
            UserSubscription.status == "active",
            UserSubscription.plan_id != "plan-free",
            UserSubscription.expires_at.is_not(None),
        )
        .order_by(UserSubscription.expires_at.desc())
        .first()
    )
    if paid_sub and paid_sub.expires_at:
        paid_exp = paid_sub.expires_at if paid_sub.expires_at.tzinfo is not None else paid_sub.expires_at.replace(tzinfo=dt.timezone.utc)
        starts_at = paid_exp if paid_exp > now else now
    else:
        starts_at = now

    expires_at = starts_at + dt.timedelta(days=promo.duration_days)
    promo.status = "active"
    promo.starts_at = starts_at
    promo.expires_at = expires_at
    promo.claimed_at = now

    if starts_at <= now and user.subscription_tier == "free":
        user.subscription_tier = promo.tier_code
    db.flush()
    return promo


def build_consistency_challenge_payload(
    db: Session,
    user: User,
    prof: UserProfile,
    *,
    as_of_utc: Optional[dt.datetime] = None,
) -> dict:
    now_utc = as_of_utc or dt.datetime.now(dt.timezone.utc)
    if now_utc.tzinfo is None:
        now_utc = now_utc.replace(tzinfo=dt.timezone.utc)

    enrollment, _ = sync_consistency_challenge(db, user, prof, as_of_utc=now_utc)
    promo = sync_promotional_entitlements(db, user, now_utc=now_utc)
    rules = challenge_rules_summary(enrollment.planned_workouts_per_week if enrollment else prof.workout_days_per_week)

    if not enrollment:
        return {
            "enrolled": False,
            "status": "not_started",
            "current_day": 0,
            "total_days": CHALLENGE_TOTAL_DAYS,
            "completed_workout_days": 0,
            "planned_rest_days_used": 0,
            "qualified_days": 0,
            "remaining_days": CHALLENGE_TOTAL_DAYS,
            "next_milestone": 7,
            "reward_status": promo.status if promo else "locked",
            "reward_expires_at": promo.expires_at.isoformat() if promo and promo.expires_at else None,
            "rules": rules,
        }

    days = (
        db.query(ConsistencyChallengeDay)
        .filter(ConsistencyChallengeDay.enrollment_id == enrollment.id)
        .order_by(ConsistencyChallengeDay.day_number.asc())
        .all()
    )
    workouts_done = sum(1 for d in days if d.day_status == "workout_completed")
    rest_used = sum(1 for d in days if d.day_status == "planned_rest")
    qualified_count = workouts_done + rest_used

    today_local = to_local_date(now_utc, enrollment.timezone_name)
    current_day = max(1, min(CHALLENGE_TOTAL_DAYS, (today_local - enrollment.start_date).days + 1))
    remaining_days = max(0, CHALLENGE_TOTAL_DAYS - qualified_count) if enrollment.status == "active" else 0
    milestones = (7, 14, 30, 60, 90)
    next_milestone = next((m for m in milestones if m > qualified_count), 90)

    if promo:
        if promo.status == "available":
            reward_display = "Reward available"
        elif promo.status == "active":
            reward_display = "Pro reward active"
        elif promo.status == "expired":
            reward_display = "Expired"
        else:
            reward_display = promo.status
    elif enrollment.status == "completed":
        reward_display = "Completed"
    elif enrollment.status == "failed":
        reward_display = "Failed (restart available)"
    else:
        reward_display = "In progress"

    return {
        "enrolled": True,
        "enrollment_id": enrollment.id,
        "status": enrollment.status,
        "start_date": enrollment.start_date.isoformat(),
        "timezone_name": enrollment.timezone_name,
        "current_day": current_day,
        "total_days": CHALLENGE_TOTAL_DAYS,
        "completed_workout_days": workouts_done,
        "planned_rest_days_used": rest_used,
        "qualified_days": qualified_count,
        "remaining_days": remaining_days,
        "next_milestone": next_milestone,
        "failure_reason": enrollment.failure_reason,
        "completed_at": enrollment.completed_at.isoformat() if enrollment.completed_at else None,
        "reward_status": promo.status if promo else "locked",
        "reward_display": reward_display,
        "reward_starts_at": promo.starts_at.isoformat() if promo and promo.starts_at else None,
        "reward_expires_at": promo.expires_at.isoformat() if promo and promo.expires_at else None,
        "reward_claimed_at": promo.claimed_at.isoformat() if promo and promo.claimed_at else None,
        "rules": rules,
    }
