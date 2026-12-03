from __future__ import annotations

import datetime as dt
import hashlib
import hmac
import secrets
from typing import Dict

from ..config import Settings


def calculate_payout_inr(gross_inr: int) -> Dict[str, float]:
    """Computes standard 2% Indian payment gateway fee + net merchant payout."""
    fee = round(gross_inr * 0.02, 2)
    net = round(gross_inr - fee, 2)
    return {"gross_inr": float(gross_inr), "gateway_fee_inr": fee, "net_to_merchant_inr": net}


def create_checkout_order(*, plan_id: str, amount_inr: int, billing_cycle: str, user_id: str, settings: Settings) -> Dict:
    live_configured = bool(settings.razorpay_key_id and settings.razorpay_key_secret)
    order_ref = f"order_fh_{secrets.token_hex(6)}"
    sub_ref = f"sub_fh_{secrets.token_hex(6)}"
    return {
        "mode": "live_razorpay" if live_configured else "sandbox_autopay",
        "key_id": settings.razorpay_key_id or "rzp_test_sandbox_setup_needed",
        "order_id": order_ref,
        "subscription_id": sub_ref,
        "plan_id": plan_id,
        "currency": "INR",
        "amount_inr": amount_inr,
        "amount_paise": amount_inr * 100,
        "billing_cycle": billing_cycle,
        "auto_debit_supported": ["upi_autopay", "card_emandate", "google_play_billing", "apple_iap"],
        "merchant_account": settings.merchant_account_label,
        "user_id": user_id,
    }


def verify_gateway_signature(*, order_id: str, payment_id: str, signature: str, secret: str) -> bool:
    if not secret:
        return True  # Sandbox mode accepts simulated checkout without secret
    msg = f"{order_id}|{payment_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def verify_webhook_signature(*, body_bytes: bytes, signature: str, webhook_secret: str) -> bool:
    if not webhook_secret:
        return False
    expected = hmac.new(webhook_secret.encode("utf-8"), body_bytes, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def next_debit_timestamp(billing_cycle: str) -> dt.datetime:
    days = 365 if billing_cycle == "annual" else 30
    return dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=days)
