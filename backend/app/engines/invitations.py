"""Private-beta invitation management and in-memory brute-force rate limiting."""

from __future__ import annotations

import datetime as dt
import hashlib
import secrets
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException
from sqlalchemy.orm import Session

from ..models import BetaInvitation


_RATE_LOCK = threading.Lock()
_ATTEMPTS: dict[str, deque[float]] = defaultdict(deque)


def _utcnow() -> dt.datetime:
    return dt.datetime.now(dt.timezone.utc)


def _as_utc(ts: dt.datetime | None) -> dt.datetime | None:
    if ts is None:
        return None
    if ts.tzinfo is None:
        return ts.replace(tzinfo=dt.timezone.utc)
    return ts.astimezone(dt.timezone.utc)


def normalize_code(raw: str | None) -> str:
    """Normalize an invite or pass code by trimming whitespace and uppercasing."""
    return (raw or "").strip().upper()


def hash_invite_code(code: str) -> str:
    """Return a SHA-256 hex digest for the normalized invitation code."""
    normalized = normalize_code(code)
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


def generate_invite_code() -> str:
    """Generate a high-entropy single-use FitHub beta invitation code."""
    raw = secrets.token_hex(6).upper()
    return f"FH-{raw[:4]}-{raw[4:8]}-{raw[8:12]}"


def enforce_rate_limit(
    bucket: str,
    key: str,
    *,
    limit: int = 8,
    window_seconds: int = 300,
    detail: str = "Too many attempts. Please wait a few minutes and try again.",
) -> None:
    """Sliding-window in-memory rate limiter for invite and gym-pass verification."""
    now = time.monotonic()
    composite = f"{bucket}:{(key or 'unknown').strip().lower()}"
    with _RATE_LOCK:
        dq = _ATTEMPTS[composite]
        cutoff = now - float(window_seconds)
        while dq and dq[0] < cutoff:
            dq.popleft()
        if len(dq) >= limit:
            raise HTTPException(status_code=429, detail=detail)
        dq.append(now)


def reset_rate_limits() -> None:
    """Clear rate-limit buckets (used by automated tests)."""
    with _RATE_LOCK:
        _ATTEMPTS.clear()


def create_beta_invitation(
    db: Session,
    *,
    created_by_user_id: str,
    invited_email: str | None = None,
    note: str = "",
    expires_in_days: int = 7,
) -> tuple[BetaInvitation, str]:
    """Create a cryptographic single-use hashed invitation and return (model, plaintext_code)."""
    plaintext = generate_invite_code()
    code_hash = hash_invite_code(plaintext)
    now = _utcnow()
    days = max(1, min(90, int(expires_in_days or 7)))
    row = BetaInvitation(
        code_hash=code_hash,
        code_hint=f"{plaintext[:7]}...{plaintext[-4:]}",
        invited_email=invited_email.strip().lower() if invited_email and invited_email.strip() else None,
        note=(note or "").strip()[:160],
        max_uses=1,
        uses_count=0,
        status="active",
        created_by_user_id=created_by_user_id,
        expires_at=now + dt.timedelta(days=days),
        created_at=now,
    )
    db.add(row)
    return row, plaintext


def verify_and_consume_invitation(
    db: Session,
    *,
    invite_code: str | None,
    user_email: str,
    user_id: str,
    rate_key: str,
) -> BetaInvitation:
    """Validate an invitation code under rate limiting and atomically consume a single use."""
    enforce_rate_limit(
        "beta_invite",
        rate_key,
        limit=8,
        window_seconds=300,
        detail="Too many failed invitation attempts. Please try again later.",
    )
    normalized = normalize_code(invite_code)
    if not normalized:
        raise HTTPException(
            status_code=403,
            detail="Private beta invitation code is required to create an account.",
        )

    code_hash = hash_invite_code(normalized)
    now = _utcnow()
    invite = db.query(BetaInvitation).filter(BetaInvitation.code_hash == code_hash).first()
    if not invite:
        raise HTTPException(status_code=403, detail="Invalid private beta invitation code.")
    if invite.status == "revoked":
        raise HTTPException(status_code=403, detail="This invitation code has been revoked.")
    expires_at = _as_utc(invite.expires_at)
    if expires_at is not None and expires_at <= now:
        invite.status = "expired"
        db.flush()
        raise HTTPException(status_code=403, detail="This invitation code has expired.")
    if invite.status != "active" or invite.uses_count >= invite.max_uses:
        raise HTTPException(status_code=403, detail="This invitation code has already been used.")
    if invite.invited_email and invite.invited_email.strip().lower() != user_email.strip().lower():
        raise HTTPException(status_code=403, detail="This invitation code was issued for a different email.")

    updated = (
        db.query(BetaInvitation)
        .filter(
            BetaInvitation.id == invite.id,
            BetaInvitation.status == "active",
            BetaInvitation.uses_count < BetaInvitation.max_uses,
        )
        .update(
            {
                BetaInvitation.uses_count: BetaInvitation.uses_count + 1,
                BetaInvitation.status: "used",
                BetaInvitation.used_by_user_id: user_id,
                BetaInvitation.used_at: now,
            },
            synchronize_session=False,
        )
    )
    if updated != 1:
        raise HTTPException(status_code=403, detail="This invitation code has already been used.")
    db.refresh(invite)
    return invite
