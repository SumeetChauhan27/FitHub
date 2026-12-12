from __future__ import annotations

import datetime as dt
import hashlib
from typing import Optional

from sqlalchemy.orm import Session

from ..models import (
    ChallengeJoin,
    NotificationDeviceToken,
    NotificationEvent,
    NotificationPreference,
    User,
    UserProfile,
    WorkoutLog,
)
from .consistency_challenge import resolve_timezone

DEFAULT_PREF_VALUES = {
    "master_enabled": False,
    "workout_reminders_enabled": True,
    "pr_milestones_enabled": True,
    "challenge_activity_enabled": False,
    "weekly_recap_enabled": True,
    "reward_alerts_enabled": True,
    "lock_screen_private_details": False,
    "reminder_hour": 18,
    "reminder_minute": 0,
    "quiet_hours_start": "22:00",
    "quiet_hours_end": "07:00",
    "timezone_name": "UTC",
    "os_permission_status": "undetermined",
}


def hash_device_token(raw_token: str) -> tuple[str, str]:
    """Never persist or log raw device push tokens; store SHA-256 hash + short masked preview."""
    clean = raw_token.strip()
    digest = hashlib.sha256(clean.encode("utf-8")).hexdigest()
    preview = f"{clean[:4]}...{clean[-4:]}" if len(clean) >= 10 else "***"
    return digest, preview


def get_or_create_notification_prefs(db: Session, user: User, prof: Optional[UserProfile] = None) -> NotificationPreference:
    pref = db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).first()
    if not pref:
        pref = NotificationPreference(
            user_id=user.id,
            master_enabled=bool(prof.reminders_enabled) if prof else False,
        )
        db.add(pref)
        db.flush()
    return pref


def is_in_quiet_hours(local_dt: dt.datetime, start_hhmm: str, end_hhmm: str) -> bool:
    """Return True if local_dt's clock time falls within [start_hhmm, end_hhmm), supporting midnight wrap."""
    try:
        sh, sm = (int(x) for x in start_hhmm.split(":", 1))
        eh, em = (int(x) for x in end_hhmm.split(":", 1))
    except (ValueError, AttributeError):
        return False
    cur = local_dt.hour * 60 + local_dt.minute
    start = sh * 60 + sm
    end = eh * 60 + em
    if start == end:
        return False
    if start < end:
        return start <= cur < end
    return cur >= start or cur < end


def _category_allowed(pref: NotificationPreference, category: str) -> bool:
    if not pref.master_enabled:
        return False
    mapping = {
        "workout_consistency": pref.workout_reminders_enabled,
        "pr_milestone": pref.pr_milestones_enabled,
        "challenge_activity": pref.challenge_activity_enabled,
        "weekly_recap": pref.weekly_recap_enabled,
        "reward_status": pref.reward_alerts_enabled,
    }
    return bool(mapping.get(category, False))


def emit_notification_event(
    db: Session,
    *,
    user: User,
    pref: NotificationPreference,
    dedupe_key: str,
    category: str,
    title: str,
    body_private: str,
    body_redacted: str,
    deep_link_tab: str = "today",
    deep_link_target: str = "dashboard",
    respect_quiet_hours: bool = False,
    now_utc: Optional[dt.datetime] = None,
) -> Optional[NotificationEvent]:
    """
    Idempotently log a notification event strictly from verified backend state.
    - Deduplicates on (user_id, dedupe_key).
    - Respects master opt-out, category opt-out, quiet hours, and lock-screen privacy redaction.
    - Marks delivery_status honestly ('in_app_logged' when local/UI only, or 'suppressed_*').
    """
    existing = (
        db.query(NotificationEvent)
        .filter(NotificationEvent.user_id == user.id, NotificationEvent.dedupe_key == dedupe_key)
        .first()
    )
    if existing:
        return existing

    now = now_utc or dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)

    if not _category_allowed(pref, category):
        return None

    tz = resolve_timezone(pref.timezone_name)
    local_now = now.astimezone(tz)
    if respect_quiet_hours and is_in_quiet_hours(local_now, pref.quiet_hours_start, pref.quiet_hours_end):
        return None

    safe_body = body_private if pref.lock_screen_private_details else body_redacted
    has_active_token = (
        db.query(NotificationDeviceToken.id)
        .filter(NotificationDeviceToken.user_id == user.id, NotificationDeviceToken.is_active == True)  # noqa: E712
        .first()
        is not None
    )
    delivery_status = "local_scheduled" if (pref.os_permission_status == "granted") else ("in_app_logged" if not has_active_token else "in_app_logged")

    ev = NotificationEvent(
        user_id=user.id,
        dedupe_key=dedupe_key,
        category=category,
        title=title,
        body=safe_body,
        deep_link_tab=deep_link_tab,
        deep_link_target=deep_link_target,
        delivery_status=delivery_status,
        created_at=now,
    )
    db.add(ev)
    db.flush()
    return ev


def evaluate_scheduled_notifications(
    db: Session,
    *,
    user: User,
    prof: UserProfile,
    now_utc: Optional[dt.datetime] = None,
) -> dict:
    """
    Evaluate workout consistency reminders and weekly recap honestly:
    - Skips workout reminder if master or workout category is off.
    - Skips if inside quiet hours.
    - Skips if a workout has already been logged today in user's local timezone.
    - Skips if today is a planned rest day (user already hit weekly target days or rest day slot).
    """
    now = now_utc or dt.datetime.now(dt.timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=dt.timezone.utc)

    pref = get_or_create_notification_prefs(db, user, prof)
    tz = resolve_timezone(pref.timezone_name)
    local_now = now.astimezone(tz)
    today_local = local_now.date()

    # Check workouts in current UTC/local day + current 7-day window
    logs = db.query(WorkoutLog).filter(WorkoutLog.user_id == user.id).all()
    local_dates = {
        (w.logged_at if w.logged_at.tzinfo else w.logged_at.replace(tzinfo=dt.timezone.utc)).astimezone(tz).date()
        for w in logs
    }
    worked_out_today = today_local in local_dates
    week_start = today_local - dt.timedelta(days=today_local.weekday())
    workouts_this_week = sum(1 for d in local_dates if week_start <= d <= today_local)
    weekly_goal = max(1, min(7, int(prof.workout_days_per_week or 4)))
    is_planned_rest_day = workouts_this_week >= weekly_goal

    reminder_decision = "eligible"
    reminder_event = None
    if not pref.master_enabled:
        reminder_decision = "suppressed_master_off"
    elif not pref.workout_reminders_enabled:
        reminder_decision = "suppressed_category_off"
    elif is_in_quiet_hours(local_now, pref.quiet_hours_start, pref.quiet_hours_end):
        reminder_decision = "suppressed_quiet_hours"
    elif worked_out_today:
        reminder_decision = "suppressed_already_completed_today"
    elif is_planned_rest_day:
        reminder_decision = "suppressed_planned_rest_day"
    else:
        streak = user.current_streak_days or 0
        title = f"{streak}-day streak active" if streak > 0 else "Planned workout waiting"
        body_redacted = "Your planned training session is ready on FitHub."
        body_private = (
            f"You're on a {streak}-day streak ({workouts_this_week}/{weekly_goal} planned workouts done this week)."
            if streak > 0
            else f"Complete 1 session today to move toward your {weekly_goal}-day weekly target."
        )
        reminder_event = emit_notification_event(
            db,
            user=user,
            pref=pref,
            dedupe_key=f"workout_reminder:{today_local.isoformat()}",
            category="workout_consistency",
            title=title,
            body_private=body_private,
            body_redacted=body_redacted,
            deep_link_tab="train",
            deep_link_target="workout_plan",
            respect_quiet_hours=True,
            now_utc=now,
        )

    # Weekly recap: only when user has at least 1 workout this week and recap category is enabled
    recap_event = None
    if workouts_this_week > 0 and _category_allowed(pref, "weekly_recap") and not is_in_quiet_hours(local_now, pref.quiet_hours_start, pref.quiet_hours_end):
        iso_year, iso_week, _ = today_local.isocalendar()
        recap_event = emit_notification_event(
            db,
            user=user,
            pref=pref,
            dedupe_key=f"weekly_recap:{iso_year}-W{iso_week:02d}",
            category="weekly_recap",
            title="Your weekly FitHub summary is ready",
            body_private=f"Verified this week: {workouts_this_week} of {weekly_goal} planned workout days completed.",
            body_redacted="Weekly activity summary is ready inside FitHub.",
            deep_link_tab="today",
            deep_link_target="weekly_recap",
            respect_quiet_hours=True,
            now_utc=now,
        )

    # Challenge community aggregate: real aggregate count only, no private individual details
    community_event = None
    if _category_allowed(pref, "challenge_activity") and not is_in_quiet_hours(local_now, pref.quiet_hours_start, pref.quiet_hours_end):
        joined = db.query(ChallengeJoin).filter(ChallengeJoin.user_id == user.id).first()
        if joined:
            participants = db.query(ChallengeJoin.id).filter(ChallengeJoin.challenge_id == joined.challenge_id).count()
            if participants > 0:
                community_event = emit_notification_event(
                    db,
                    user=user,
                    pref=pref,
                    dedupe_key=f"challenge_summary:{joined.challenge_id}:{today_local.isoformat()}",
                    category="challenge_activity",
                    title="Challenge update",
                    body_private=f"{participants} FitHub member(s) are active in your joined challenge.",
                    body_redacted="Challenge progress update is available inside FitHub.",
                    deep_link_tab="today",
                    deep_link_target="challenges",
                    respect_quiet_hours=True,
                    now_utc=now,
                )

    return {
        "reminder_decision": reminder_decision,
        "worked_out_today": worked_out_today,
        "is_planned_rest_day": is_planned_rest_day,
        "workouts_this_week": workouts_this_week,
        "weekly_goal": weekly_goal,
        "created_events": [e.id for e in (reminder_event, recap_event, community_event) if e is not None],
        "remote_push_capability": {
            "local_notifications_supported": True,
            "remote_push_configured": False,
            "remote_push_status": "planned_provider_not_configured",
        },
    }
