from __future__ import annotations

import re
import secrets
from typing import Dict

from .payments import calculate_payout_inr


def normalize_partner_code(raw: str) -> str:
    """Normalizes a Gym Partner code into clean uppercase alphanumeric/dash slug."""
    cleaned = re.sub(r"[^A-Za-z0-9-]+", "", (raw or "").strip().upper())
    return cleaned[:24] or f"GYM-{secrets.token_hex(2).upper()}"


def generate_pass_code(partner_code: str, existing_codes: set[str] | None = None) -> str:
    """Generates a unique, easy-to-type Gym Member access code."""
    prefix = re.sub(r"[^A-Z0-9]", "", partner_code.upper())[:6] or "FITHUB"
    taken = existing_codes or set()
    for _ in range(25):
        candidate = f"{prefix}-{secrets.token_hex(2).upper()}"
        if candidate not in taken:
            taken.add(candidate)
            return candidate
    return f"{prefix}-{secrets.token_hex(4).upper()}"


def compute_gym_deal_pricing(
    *,
    pricing_model: str,
    seat_limit: int,
    billing_cycle: str,
    custom_deal_price_inr: int,
    custom_per_seat_inr: float,
    discount_pct: float = 0.0,
    pro_monthly_inr: int = 99,
    pro_annual_inr: int = 1099,
) -> Dict:
    """Computes customized B2B Gym deal price, effective per-seat cost, savings, and net merchant payout."""
    seats = max(1, int(seat_limit))
    disc = max(0.0, min(95.0, float(discount_pct or 0.0)))
    cycle = "annual" if billing_cycle == "annual" else "monthly"
    model = "per_seat" if pricing_model == "per_seat" else "flat_bundle"

    if model == "per_seat":
        base_gross = int(round(seats * max(0.0, float(custom_per_seat_inr))))
    else:
        base_gross = int(max(0, custom_deal_price_inr))

    discount_amount = int(round(base_gross * (disc / 100.0)))
    final_deal_price_inr = max(0, base_gross - discount_amount)
    effective_per_seat_inr = round(final_deal_price_inr / seats, 2)

    std_unit = pro_annual_inr if cycle == "annual" else pro_monthly_inr
    standard_list_total_inr = seats * std_unit
    savings_vs_list_inr = max(0, standard_list_total_inr - final_deal_price_inr)
    payout = calculate_payout_inr(final_deal_price_inr)

    return {
        "pricing_model": model,
        "seat_limit": seats,
        "billing_cycle": cycle,
        "base_gross_inr": base_gross,
        "discount_pct": round(disc, 2),
        "discount_amount_inr": discount_amount,
        "final_deal_price_inr": final_deal_price_inr,
        "effective_per_seat_inr": effective_per_seat_inr,
        "standard_list_total_inr": standard_list_total_inr,
        "savings_vs_list_inr": savings_vs_list_inr,
        "gateway_fee_inr": payout["gateway_fee_inr"],
        "net_to_merchant_inr": payout["net_to_merchant_inr"],
    }
