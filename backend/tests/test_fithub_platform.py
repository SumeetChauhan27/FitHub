from __future__ import annotations

import json
import os
from pathlib import Path
import sys
import tempfile
import uuid

import pytest
from fastapi.testclient import TestClient

_BACKEND_DIR = str(Path(__file__).resolve().parent.parent)
if _BACKEND_DIR not in sys.path:
    sys.path.insert(0, _BACKEND_DIR)

_DB_FD, _DB_PATH = tempfile.mkstemp(prefix="fithub_test_", suffix=".db")
os.close(_DB_FD)
os.environ["FITHUB_ENV"] = "test"
os.environ["FITHUB_ALLOW_DEMO_PROFILES"] = "false"
os.environ["FITHUB_DATABASE_URL"] = f"sqlite:///{_DB_PATH}"
os.environ.setdefault("FITHUB_JWT_SECRET", "fithub-test-secret-key-at-least-32-bytes!")

from app.config import DEV_JWT_FALLBACK, Settings, get_settings
from app.main import app, configure_cors_and_security


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    try:
        os.remove(_DB_PATH)
    except OSError:
        pass


def _auth_header(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


_SEEDED_EMAILS = {
    "demo-aarav": "aarav@fithub.fit",
    "demo-maya": "maya@fithub.fit",
    "demo-liam": "liam@fithub.fit",
    "demo-jordan": "jordan@fithub.fit",
    "demo-creator": "studio@fithub.fit",
    "demo-gym-owner": "owner@ironpulse.gym",
}


def _demo_token(client: TestClient, uid: str) -> str:
    email = _SEEDED_EMAILS[uid]
    r = client.post("/api/v1/auth/login", json={"email": email, "password": "fithub123"})
    assert r.status_code == 200, r.text
    return r.json()["access_token"]


def test_health_and_seeded_catalog(client: TestClient):
    r = client.get("/api/v1/health")
    assert r.status_code == 200
    body = r.json()
    assert body["brand"] == "FitHub"
    assert body["exercises_count"] >= 20
    assert body["foods_count"] >= 15
    assert body["classes_count"] >= 6


def test_register_login_gender_bmr_and_account_deletion(client: TestClient):
    email = f"athlete_{uuid.uuid4().hex[:8]}@fithub.example"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": "Priya Nair",
            "gender": "female",
            "fitness_level": "beginner",
            "primary_goal": "fat_loss",
            "age": 29,
            "height_cm": 164.0,
            "weight_kg": 66.0,
        },
    )
    assert reg.status_code == 201, reg.text
    tok = reg.json()["access_token"]
    assert reg.json()["user"]["subscription_tier"] == "free"

    dash = client.get("/api/v1/dashboard", headers=_auth_header(tok))
    assert dash.status_code == 200
    assert dash.json()["profile"]["gender"] == "female"
    assert dash.json()["metabolic"]["bmr"] > 1200

    # Account deletion confirmation check
    bad_del = client.delete("/api/v1/account?confirm=nope", headers=_auth_header(tok))
    assert bad_del.status_code == 400
    ok_del = client.delete("/api/v1/account?confirm=DELETE", headers=_auth_header(tok))
    assert ok_del.status_code == 200


def test_fitbod_heatmap_freeletics_adapt_and_hevy_pr(client: TestClient):
    tok = _demo_token(client, "demo-liam")

    # Adaptive 15-min workout
    gen = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"mood_or_adapt": "express_15m"})
    assert gen.status_code == 200
    plan = gen.json()
    assert plan["duration_min"] == 15
    assert len(plan["exercises"]) >= 3

    # Log heavier Barbell Bench Press -> triggers Hevy PR detection + muscle recovery drop
    comp = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "routine_title": "Heavy Bench PR Session",
            "duration_min": 40,
            "sets": [
                {"exercise_name": "Barbell Bench Press", "muscle_group": "Chest", "weight_kg": 100.0, "reps": 5, "rpe": 9.0}
            ],
            "share_to_feed": True,
        },
    )
    assert comp.status_code == 200
    assert comp.json()["is_pr_achieved"] is True
    assert comp.json()["total_volume_kg"] == 500.0

    hist = client.get("/api/v1/workouts/history", headers=_auth_header(tok)).json()
    bench_pr = [p for p in hist["personal_records"] if p["exercise_name"] == "Barbell Bench Press"]
    assert bench_pr and bench_pr[0]["estimated_1rm_kg"] > 110.0


def test_freemium_gates_and_upgrade_flow(client: TestClient):
    email = f"freeuser_{uuid.uuid4().hex[:8]}@fithub.example"
    reg = client.post("/api/v1/auth/register", json={"email": email, "password": "Password123!", "full_name": "Free User"})
    tok = reg.json()["access_token"]

    # Free custom routines limited to 3 (Hevy model)
    for i in range(3):
        r = client.post("/api/v1/routines", headers=_auth_header(tok), json={"title": f"Routine {i}", "exercises": []})
        assert r.status_code == 200
    blocked = client.post("/api/v1/routines", headers=_auth_header(tok), json={"title": "Routine 4", "exercises": []})
    assert blocked.status_code == 402

    # Free AI coach limited to 5 prompts/day
    for i in range(5):
        cr = client.post("/api/v1/coach/chat", headers=_auth_header(tok), json={"message": f"Workout tip {i}"})
        assert cr.status_code == 200
    quota_hit = client.post("/api/v1/coach/chat", headers=_auth_header(tok), json={"message": "6th question"})
    assert quota_hit.status_code == 402

    # Direct paid upgrade via /subscriptions/switch is blocked for members (S0-06)
    denied_up = client.post("/api/v1/subscriptions/switch", headers=_auth_header(tok), json={"plan_id": "plan-pro-monthly"})
    assert denied_up.status_code == 403
    assert denied_up.json()["error"]["code"] == "HTTP_403"

    # Private testing disables simulated payments; verified admin-approved Gym Pass unlocks Pro routines & AI coach
    ord_r = client.post(
        "/api/v1/payments/checkout/create-order",
        headers=_auth_header(tok),
        json={"plan_id": "plan-pro-monthly", "payment_method": "upi_autopay"},
    )
    assert ord_r.status_code == 503

    ptok = _demo_token(client, "demo-creator")
    deal = client.post(
        "/api/v1/admin/gym-deals",
        headers=_auth_header(ptok),
        json={
            "gym_name": "Freemium Unlock Gym",
            "partner_code": f"FREEU{uuid.uuid4().hex[:5].upper()}",
            "owner_name": "Gate Owner",
            "owner_email": f"gateowner_{uuid.uuid4().hex[:6]}@gym.in",
            "seat_limit": 5,
            "payment_status": "admin_approved",
        },
    ).json()
    up = client.post(
        "/api/v1/gym/member/redeem",
        headers=_auth_header(tok),
        json={"pass_code": deal["starter_pass_code"]},
    )
    assert up.status_code == 200
    assert up.json()["subscription_tier"] == "pro"

    unlocked_rt = client.post("/api/v1/routines", headers=_auth_header(tok), json={"title": "Pro Split 4", "exercises": []})
    assert unlocked_rt.status_code == 200
    unlocked_ai = client.post("/api/v1/coach/chat", headers=_auth_header(tok), json={"message": "Pro meal swaps"})
    assert unlocked_ai.status_code == 200


def test_healthifyme_snap_barcode_and_calorie_ring(client: TestClient):
    tok = _demo_token(client, "demo-aarav")

    snap = client.post(
        "/api/v1/meals/snap-analyze",
        headers=_auth_header(tok),
        json={"plate_description": "2 roti yellow dal grilled paneer", "meal_slot": "dinner"},
    )
    assert snap.status_code == 200
    sdata = snap.json()
    assert sdata["calories_kcal"] > 500
    assert sdata["health_score"] in ("A", "B+", "B")

    bar = client.get("/api/v1/foods?barcode=8901234567890")
    assert bar.status_code == 200
    assert bar.json()["foods"][0]["name"] == "FitHub Isolate Protein Scoop"


def test_strava_gps_yoga_breathwork_coaches_and_studio_cms(client: TestClient):
    tok = _demo_token(client, "demo-maya")

    # Book studio class + womens wellness sync
    cls = client.post("/api/v1/classes/cls-surya/book", headers=_auth_header(tok))
    assert cls.status_code == 200

    ww = client.post(
        "/api/v1/womens-wellness",
        headers=_auth_header(tok),
        json={"life_stage": "reproductive", "cycle_phase": "menstrual", "comfort_mode": True},
    )
    assert ww.status_code == 200

    gps = client.post(
        "/api/v1/gps-activities",
        headers=_auth_header(tok),
        json={"activity_type": "run", "title": "Park 5K", "distance_km": 5.0, "duration_min": 25},
    )
    assert gps.status_code == 200
    assert gps.json()["avg_pace_min_km"] == 5.0

    # Book Fittr human coach
    cb = client.post("/api/v1/coaches/book", headers=_auth_header(tok), json={"coach_id": "hc-rohan", "goal_note": "Plant protein plan"})
    assert cb.status_code == 200

    # Non-studio member cannot call studio CMS
    denied = client.get("/api/v1/studio/overview", headers=_auth_header(tok))
    assert denied.status_code == 403

    # Studio admin publishes new exercise and checks MRR
    ctok = _demo_token(client, "demo-creator")
    ov = client.get("/api/v1/studio/overview", headers=_auth_header(ctok))
    assert ov.status_code == 200
    assert ov.json()["estimated_mrr_usd"] > 0
    pub = client.post(
        "/api/v1/studio/exercises",
        headers=_auth_header(ctok),
        json={"name": "Bulgarian Split Squat", "primary_muscle": "Quads", "equipment": "dumbbell"},
    )
    assert pub.status_code == 201


def test_training_sections_and_personalized_country_bodytype_diet(client: TestClient):
    tok = _demo_token(client, "demo-aarav")

    # Separate training sections
    secs = client.get("/api/v1/training/sections", headers=_auth_header(tok))
    assert secs.status_code == 200
    cat = secs.json()["catalog"]
    assert len(cat["heavy_weight"]) >= 5
    assert len(cat["yoga"]) >= 3
    assert len(cat["cardio_hiit"]) >= 3
    assert len(cat["bodyweight_mobility"]) >= 3

    # Heavy weight generator succeeds while disabled Yoga section returns 400 (Weight Training only policy)
    hw_resp = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"section": "heavy_weight"})
    assert hw_resp.status_code == 200
    hw = hw_resp.json()
    yg_resp = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"section": "yoga"})
    assert yg_resp.status_code == 400
    assert all(ex["section"] == "heavy_weight" for ex in hw["exercises"])
    assert len(hw["exercises"][0]["how_to_perform"]) >= 3
    assert len(hw["exercises"][0]["common_mistakes"]) >= 1
    assert "beginner" in hw["exercises"][0]["weight_guidance"]

    # Personalized Diet Plan: India + Veg + Endomorph vs USA + Non-Veg + Ectomorph
    in_veg = client.post(
        "/api/v1/diet/plan",
        headers=_auth_header(tok),
        json={"country_code": "IN", "diet_type": "veg", "body_type": "endomorph", "weight_kg": 82, "height_cm": 175, "primary_goal": "fat_loss", "save_to_profile": False},
    )
    assert in_veg.status_code == 200
    d1 = in_veg.json()
    assert d1["country_code"] == "IN"
    assert d1["metabolic_profile"]["macro_ratios"]["protein_pct"] == 35
    assert all("veg" in [t.lower() for t in m["diet_tags"]] for m in d1["meals"])

    us_nonveg = client.post(
        "/api/v1/diet/plan",
        headers=_auth_header(tok),
        json={"country_code": "US", "diet_type": "non_veg", "body_type": "ectomorph", "weight_kg": 68, "height_cm": 182, "primary_goal": "muscle_gain", "save_to_profile": False},
    )
    assert us_nonveg.status_code == 200
    d2 = us_nonveg.json()
    assert d2["country_code"] == "US"
    assert d2["metabolic_profile"]["macro_ratios"]["carbs_pct"] == 50


def test_inr_autopay_checkout_and_mandate_lifecycle(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "autopay.in@fithub.fit",
            "password": "Password123!",
            "full_name": "AutoPay Tester",
            "country_code": "IN",
            "weight_kg": 72,
            "height_cm": 175,
        },
    )
    assert reg.status_code in (200, 201)
    tok = reg.json()["access_token"]

    plans_res = client.get("/api/v1/subscriptions/plans", headers=_auth_header(tok))
    assert plans_res.status_code == 200
    by_id = {p["id"]: p for p in plans_res.json()["plans"]}
    assert by_id["plan-pro-monthly"]["price_inr"] == 99
    assert by_id["plan-pro-annual"]["price_inr"] == 1099

    st0 = client.get("/api/v1/payments/status", headers=_auth_header(tok))
    assert st0.status_code == 200
    assert st0.json()["monthly_inr"] == 99
    assert st0.json()["yearly_inr"] == 1099
    assert st0.json()["mandates"] == []

    # Default private testing mode: payments are disabled so checkout & verify fail closed
    blocked_order = client.post(
        "/api/v1/payments/checkout/create-order",
        headers=_auth_header(tok),
        json={"plan_id": "plan-pro-monthly", "payment_method": "upi_autopay"},
    )
    assert blocked_order.status_code == 503

    blocked_verify = client.post(
        "/api/v1/payments/checkout/verify",
        headers=_auth_header(tok),
        json={
            "plan_id": "plan-pro-monthly",
            "order_id": "order_fake_123",
            "payment_id": "pay_fake_123",
            "signature": "sandbox_sig",
            "payment_method": "upi_autopay",
            "payer_handle": "harshad@okaxis",
            "auto_debit_consent": True,
        },
    )
    assert blocked_verify.status_code == 503
    me_still_free = client.get("/api/v1/auth/me", headers=_auth_header(tok)).json()
    assert me_still_free["subscription_tier"] == "free"

    # When live payments + Razorpay secrets are explicitly enabled, only genuine HMAC signatures verify
    import hashlib
    import hmac

    prev_pay = os.environ.get("FITHUB_PAYMENTS_ENABLED")
    prev_kid = os.environ.get("RAZORPAY_KEY_ID")
    prev_ksec = os.environ.get("RAZORPAY_KEY_SECRET")
    os.environ["FITHUB_PAYMENTS_ENABLED"] = "true"
    os.environ["RAZORPAY_KEY_ID"] = "rzp_test_key_id"
    os.environ["RAZORPAY_KEY_SECRET"] = "rzp_test_secret_123456"
    get_settings.cache_clear()
    try:
        ord_m = client.post(
            "/api/v1/payments/checkout/create-order",
            headers=_auth_header(tok),
            json={"plan_id": "plan-pro-monthly", "payment_method": "upi_autopay"},
        )
        assert ord_m.status_code == 200
        om = ord_m.json()
        assert om["amount_inr"] == 99
        assert om["amount_paise"] == 9900
        assert om["currency"] == "INR"

        bad_sig = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(tok),
            json={
                "plan_id": "plan-pro-monthly",
                "order_id": om["order_id"],
                "payment_id": "pay_mo_01",
                "signature": "sandbox_sig",
                "payment_method": "upi_autopay",
                "payer_handle": "harshad@okaxis",
                "auto_debit_consent": True,
            },
        )
        assert bad_sig.status_code == 400

        no_consent = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(tok),
            json={
                "plan_id": "plan-pro-monthly",
                "order_id": om["order_id"],
                "payment_id": "pay_noconsent",
                "signature": "bad_sig",
                "payment_method": "upi_autopay",
                "payer_handle": "harshad@okaxis",
                "auto_debit_consent": False,
            },
        )
        assert no_consent.status_code == 400

        sig_m = hmac.new(b"rzp_test_secret_123456", f"{om['order_id']}|pay_mo_01".encode(), hashlib.sha256).hexdigest()
        ver_m = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(tok),
            json={
                "plan_id": "plan-pro-monthly",
                "order_id": om["order_id"],
                "payment_id": "pay_mo_01",
                "signature": sig_m,
                "payment_method": "upi_autopay",
                "payer_handle": "harshad@okaxis",
                "auto_debit_consent": True,
            },
        )
        assert ver_m.status_code == 200
        vm = ver_m.json()
        assert vm["status"] == "pro_activated"
        assert vm["subscription_tier"] == "pro"
        assert vm["amount_debited_inr"] == 99
        assert vm["net_to_merchant_inr"] == 97.02

        ord_y = client.post(
            "/api/v1/payments/checkout/create-order",
            headers=_auth_header(tok),
            json={"plan_id": "plan-pro-annual", "payment_method": "card_emandate"},
        )
        assert ord_y.status_code == 200
        oy = ord_y.json()
        assert oy["amount_inr"] == 1099
        assert oy["amount_paise"] == 109900

        sig_y = hmac.new(b"rzp_test_secret_123456", f"{oy['order_id']}|pay_yr_01".encode(), hashlib.sha256).hexdigest()
        ver_y = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(tok),
            json={
                "plan_id": "plan-pro-annual",
                "order_id": oy["order_id"],
                "payment_id": "pay_yr_01",
                "signature": sig_y,
                "payment_method": "card_emandate",
                "payer_handle": "visa-4242",
                "auto_debit_consent": True,
            },
        )
        assert ver_y.status_code == 200
        vy = ver_y.json()
        assert vy["amount_debited_inr"] == 1099
        assert vy["net_to_merchant_inr"] == 1077.02
    finally:
        for k, v in (("FITHUB_PAYMENTS_ENABLED", prev_pay), ("RAZORPAY_KEY_ID", prev_kid), ("RAZORPAY_KEY_SECRET", prev_ksec)):
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        get_settings.cache_clear()

    st1 = client.get("/api/v1/payments/status", headers=_auth_header(tok))
    assert st1.status_code == 200
    mandates = st1.json()["mandates"]
    assert len(mandates) == 2
    assert mandates[0]["status"] == "active"
    assert mandates[0]["amount_inr"] == 1099
    assert mandates[0]["auto_debit_enabled"] is True
    assert len(st1.json()["transactions"]) == 2

    ctok = _demo_token(client, "demo-creator")
    ov = client.get("/api/v1/studio/overview", headers=_auth_header(ctok))
    assert ov.status_code == 200
    assert ov.json()["total_collected_net_inr"] >= 1174.04
    assert ov.json()["active_autopay_mandates"] >= 1

    can = client.post("/api/v1/payments/mandate/cancel", headers=_auth_header(tok))
    assert can.status_code == 200
    assert can.json()["status"] == "mandate_canceled"
    assert can.json()["canceled_count"] == 1

    st2 = client.get("/api/v1/payments/status", headers=_auth_header(tok))
    assert st2.status_code == 200
    assert st2.json()["mandates"][0]["status"] == "canceled"
    assert st2.json()["mandates"][0]["auto_debit_enabled"] is False


def test_mssp_gym_bulk_deals_owner_portal_and_member_passes(client: TestClient):
    ptok = _demo_token(client, "demo-creator")

    # 1. Platform Owner creates a custom per-seat B2B Gym Deal with 25% negotiated discount
    created = client.post(
        "/api/v1/admin/gym-deals",
        headers=_auth_header(ptok),
        json={
            "gym_name": "Titan Barbell Club",
            "partner_code": "TITANCLB",
            "city": "Pune",
            "owner_name": "Karan Mehta",
            "owner_email": "titan.owner@gym.in",
            "pricing_model": "per_seat",
            "seat_limit": 2,
            "custom_per_seat_inr": 60,
            "discount_pct": 25,
            "billing_cycle": "monthly",
            "included_tier": "pro",
            "offer_title": "Launch 25% Off Bulk Partner",
        },
    )
    assert created.status_code == 201
    deal = created.json()["deal"]
    gym_id = deal["id"]
    assert deal["final_deal_price_inr"] == 90
    assert deal["effective_per_seat_inr"] == 45.0

    # 2. Register Gym Owner -> automatically linked with role=gym_owner and blocked from self-editing deal price
    reg_owner = client.post(
        "/api/v1/auth/register",
        json={"email": "titan.owner@gym.in", "password": "Password123!", "full_name": "Karan Mehta", "weight_kg": 78, "height_cm": 178},
    )
    assert reg_owner.status_code in (200, 201)
    assert reg_owner.json()["user"]["role"] == "gym_owner"
    otok = reg_owner.json()["access_token"]

    forbidden = client.patch(
        f"/api/v1/admin/gym-deals/{gym_id}",
        headers=_auth_header(otok),
        json={"custom_deal_price_inr": 1},
    )
    assert forbidden.status_code == 403

    # 3. Unapproved / unpaid deal cannot issue passes or process sandbox B2B billing
    unapproved_gen = client.post(
        f"/api/v1/gym/owner/passes/generate?gym_id={gym_id}",
        headers=_auth_header(otok),
        json={"quantity": 1, "max_uses": 5, "custom_code": "TITAN-VIP"},
    )
    assert unapproved_gen.status_code == 403

    pay_b2b_blocked = client.post(
        f"/api/v1/gym/owner/pay-deal?gym_id={gym_id}",
        headers=_auth_header(otok),
        json={"payment_method": "upi_autopay", "payer_handle": "karan@okhdfc", "auto_debit_consent": True},
    )
    assert pay_b2b_blocked.status_code == 503

    # Platform Owner customizes deal pricing to flat bulk rate (2500 with 10% off = 2250) and explicitly approves it
    patched = client.patch(
        f"/api/v1/admin/gym-deals/{gym_id}",
        headers=_auth_header(ptok),
        json={
            "pricing_model": "flat_bundle",
            "custom_deal_price_inr": 2500,
            "discount_pct": 10,
            "offer_title": "Custom Titan Flat Deal",
            "payment_status": "admin_approved",
        },
    )
    assert patched.status_code == 200
    assert patched.json()["deal"]["final_deal_price_inr"] == 2250
    assert patched.json()["deal"]["net_to_merchant_inr"] == 2205.0
    assert patched.json()["deal"]["payment_status"] == "admin_approved"

    # 4. Once admin-approved, Gym Owner can issue passes & assign seats
    gen = client.post(
        f"/api/v1/gym/owner/passes/generate?gym_id={gym_id}",
        headers=_auth_header(otok),
        json={"quantity": 1, "max_uses": 5, "custom_code": "TITAN-VIP"},
    )
    assert gen.status_code == 200
    assert gen.json()["created_passes"][0]["pass_code"] == "TITAN-VIP"

    assign = client.post(
        f"/api/v1/gym/owner/members/assign?gym_id={gym_id}",
        headers=_auth_header(otok),
        json={"member_email": "preassigned@gym.in", "member_name": "Riya Singh"},
    )
    assert assign.status_code == 200
    assert assign.json()["membership"]["status"] == "pending_signup"
    m1_id = assign.json()["membership"]["id"]

    # 5. Pre-assigned member registers without entering code -> gets Pro free
    reg_m1 = client.post(
        "/api/v1/auth/register",
        json={"email": "preassigned@gym.in", "password": "Password123!", "full_name": "Riya Singh", "weight_kg": 58, "height_cm": 164},
    )
    assert reg_m1.status_code in (200, 201)
    assert reg_m1.json()["user"]["subscription_tier"] == "pro"
    m1_tok = reg_m1.json()["access_token"]

    # 6. Second member signs up using TITAN-VIP gym_code -> gets Pro free
    reg_m2 = client.post(
        "/api/v1/auth/register",
        json={"email": "m2@gym.in", "password": "Password123!", "full_name": "Arjun Das", "weight_kg": 74, "height_cm": 176, "gym_code": "TITAN-VIP"},
    )
    assert reg_m2.status_code in (200, 201)
    assert reg_m2.json()["user"]["subscription_tier"] == "pro"
    m2_stat = client.get("/api/v1/gym/member/status", headers=_auth_header(reg_m2.json()["access_token"]))
    assert m2_stat.status_code == 200
    assert m2_stat.json()["has_gym_access"] is True
    assert m2_stat.json()["sponsorship"]["gym_name"] == "Titan Barbell Club"

    # 7. Third member hits 2-seat cap, then succeeds once Gym Owner revokes Member 1
    reg_m3 = client.post(
        "/api/v1/auth/register",
        json={"email": "m3@gym.in", "password": "Password123!", "full_name": "Neha Rao", "weight_kg": 62, "height_cm": 166},
    )
    m3_tok = reg_m3.json()["access_token"]
    blocked = client.post("/api/v1/gym/member/redeem", headers=_auth_header(m3_tok), json={"pass_code": "TITAN-VIP"})
    assert blocked.status_code == 400

    rev = client.post(f"/api/v1/gym/owner/members/{m1_id}/revoke?gym_id={gym_id}", headers=_auth_header(otok))
    assert rev.status_code == 200
    m1_dash = client.get("/api/v1/dashboard", headers=_auth_header(m1_tok))
    assert m1_dash.json()["user"]["subscription_tier"] == "free"

    claimed = client.post("/api/v1/gym/member/redeem", headers=_auth_header(m3_tok), json={"pass_code": "TITAN-VIP"})
    assert claimed.status_code == 200
    assert claimed.json()["subscription_tier"] == "pro"


def test_custom_account_register_case_insensitive_login_and_me(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": " Harshad.User@FitHub.IN ",
            "password": "MySecret99",
            "full_name": "Harshad Demo",
            "weight_kg": 71,
            "height_cm": 173,
        },
    )
    assert reg.status_code == 201
    u_created = reg.json()["user"]
    assert u_created["email"] == "harshad.user@fithub.in"

    dup = client.post(
        "/api/v1/auth/register",
        json={"email": "harshad.user@fithub.in", "password": "MySecret99", "full_name": "Harshad Demo"},
    )
    assert dup.status_code == 409

    bad_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "harshad.user@fithub.in", "password": "WrongPassword"},
    )
    assert bad_pw.status_code == 401

    ok_login = client.post(
        "/api/v1/auth/login",
        json={"email": "  HARSHAD.USER@fithub.in ", "password": "MySecret99"},
    )
    assert ok_login.status_code == 200
    ltok = ok_login.json()["access_token"]

    me = client.get("/api/v1/auth/me", headers=_auth_header(ltok))
    assert me.status_code == 200
    assert me.json()["id"] == u_created["id"]
    assert me.json()["email"] == "harshad.user@fithub.in"
    assert me.json()["full_name"] == "Harshad Demo"

    dash = client.get("/api/v1/dashboard", headers=_auth_header(ltok))
    assert dash.status_code == 200
    assert dash.json()["user"]["email"] == "harshad.user@fithub.in"


def test_demo_auth_defaults_disabled_and_rejected_in_production(client: TestClient, monkeypatch: pytest.MonkeyPatch):
    # 1. Default config disables demo mode
    monkeypatch.delenv("FITHUB_ALLOW_DEMO_PROFILES", raising=False)
    monkeypatch.delenv("FITHUB_ENV", raising=False)
    default_cfg = Settings()
    assert default_cfg.app_env == "development"
    assert default_cfg.allow_demo_profiles is False
    assert default_cfg.is_demo_allowed is False

    # 2. Production and staging reject demo mode at config validation time
    for env_name in ("production", "prod", "staging"):
        with pytest.raises(ValueError):
            Settings(app_env=env_name, allow_demo_profiles=True)

    # 3. With demo mode disabled, demo endpoints return 404
    monkeypatch.setenv("FITHUB_ENV", "test")
    monkeypatch.setenv("FITHUB_ALLOW_DEMO_PROFILES", "false")
    get_settings.cache_clear()
    try:
        assert client.get("/api/v1/auth/demo-profiles").status_code == 404
        assert client.post("/api/v1/auth/demo-login/demo-aarav").status_code == 404

        # 4. Non-demo user cannot be impersonated even if demo mode is explicitly opted into in development
        reg = client.post(
            "/api/v1/auth/register",
            json={"email": f"real_{uuid.uuid4().hex[:8]}@fithub.in", "password": "Password123!", "full_name": "Real User"},
        )
        assert reg.status_code == 201
        real_id = reg.json()["user"]["id"]

        monkeypatch.setenv("FITHUB_ENV", "development")
        monkeypatch.setenv("FITHUB_ALLOW_DEMO_PROFILES", "true")
        get_settings.cache_clear()

        dp = client.get("/api/v1/auth/demo-profiles")
        assert dp.status_code == 200
        assert any(p["id"] == "demo-aarav" for p in dp.json()["profiles"])
        assert client.post("/api/v1/auth/demo-login/demo-aarav").status_code == 200
        assert client.post(f"/api/v1/auth/demo-login/{real_id}").status_code == 404
    finally:
        monkeypatch.setenv("FITHUB_ENV", "test")
        monkeypatch.setenv("FITHUB_ALLOW_DEMO_PROFILES", "false")
        get_settings.cache_clear()


def test_production_jwt_secret_and_cors_config(monkeypatch: pytest.MonkeyPatch):
    from fastapi import FastAPI

    # 1. Dev/test defaults remain convenient without wildcard CORS
    dev_cfg = Settings(app_env="development")
    assert "*" not in dev_cfg.cors_origins
    assert "http://localhost:8000" in dev_cfg.cors_origins

    # 2. Production and staging reject missing, default, placeholder, short, and low-entropy JWT secrets
    bad_secrets = [
        "",
        DEV_JWT_FALLBACK,
        "replace-with-at-least-32-byte-random-secret",
        "change-me-something-very-long-1234567890",
        "too-short-secret",
        "a" * 48,
    ]
    for env_name in ("production", "staging"):
        for bad_secret in bad_secrets:
            with pytest.raises(ValueError):
                Settings(app_env=env_name, jwt_secret=bad_secret)

    # 3. Production and staging reject wildcard CORS; production requires https://
    strong_secret = "fithub_prod_9f8e7d6c5b4a39281726354455667788"
    for env_name in ("production", "staging"):
        with pytest.raises(ValueError):
            Settings(app_env=env_name, jwt_secret=strong_secret, cors_origins=["*"])
    with pytest.raises(ValueError):
        Settings(app_env="production", jwt_secret=strong_secret, cors_origins=["http://app.fithub.in"])

    # 4. Valid production config allows explicit HTTPS origins or empty (native mobile-only)
    prod_native = Settings(app_env="production", jwt_secret=strong_secret, cors_origins=[])
    assert prod_native.cors_origins == []

    monkeypatch.setenv("FITHUB_ENV", "production")
    monkeypatch.setenv("FITHUB_JWT_SECRET", strong_secret)
    monkeypatch.setenv("FITHUB_CORS_ORIGINS", "https://app.fithub.in, https://admin.fithub.in")
    monkeypatch.setenv("FITHUB_ALLOW_DEMO_PROFILES", "false")
    get_settings.cache_clear()
    try:
        prod_cfg = get_settings()
        assert prod_cfg.cors_origins == ["https://app.fithub.in", "https://admin.fithub.in"]

        test_app = FastAPI()
        configure_cors_and_security(test_app, prod_cfg)

        @test_app.get("/ping")
        def _ping():
            return {"ok": True}

        tc = TestClient(test_app)
        allowed = tc.get("/ping", headers={"Origin": "https://app.fithub.in", "X-Forwarded-Proto": "https"})
        assert allowed.status_code == 200
        assert allowed.headers.get("access-control-allow-origin") == "https://app.fithub.in"
        assert "strict-transport-security" in allowed.headers

        blocked = tc.get("/ping", headers={"Origin": "https://evil.example"})
        assert blocked.status_code == 200
        assert "access-control-allow-origin" not in blocked.headers
    finally:
        monkeypatch.setenv("FITHUB_ENV", "test")
        monkeypatch.setenv("FITHUB_ALLOW_DEMO_PROFILES", "false")
        monkeypatch.delenv("FITHUB_CORS_ORIGINS", raising=False)
        monkeypatch.setenv("FITHUB_JWT_SECRET", "fithub-test-secret-key-at-least-32-bytes!")
        get_settings.cache_clear()


def test_onboarding_sequence_and_permanent_field_locks(client: TestClient):
    email = f"onboard_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Kiran Rao"},
    )
    assert reg.status_code == 201
    tok = reg.json()["access_token"]

    d0 = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    assert d0["profile"]["onboarding_completed"] is False
    assert d0["profile"]["locked_fields"] == []

    # Complete onboarding with permanent + editable fields
    ob = client.patch(
        "/api/v1/profile",
        headers=_auth_header(tok),
        json={
            "gender": "female",
            "body_type": "endomorph",
            "height_cm": 162.0,
            "weight_kg": 64.0,
            "birth_month": 5,
            "birth_year": 1998,
            "primary_goal": "fat_loss",
            "secondary_goals": ["burn_fat", "build_muscle"],
            "focus_muscles": ["Glutes", "Core"],
            "fitness_level": "intermediate",
            "available_equipment": ["bodyweight", "dumbbell"],
            "training_journey": "bodyweight_burn",
            "reminders_enabled": True,
            "complete_onboarding": True,
        },
    )
    assert ob.status_code == 200, ob.text
    assert ob.json()["onboarding_completed"] is True
    assert set(ob.json()["locked_fields"]) == {"gender", "biological_sex_ref", "body_type"}

    # Permanent fields (gender, body_type) cannot be edited once onboarding is completed
    for bad_patch in (
        {"body_type": "ectomorph"},
        {"gender": "male"},
    ):
        res = client.patch("/api/v1/profile", headers=_auth_header(tok), json=bad_patch)
        assert res.status_code == 400

    # Diet plan save_to_profile=True also rejects mutating locked body_type/gender
    bad_diet = client.post(
        "/api/v1/diet/plan",
        headers=_auth_header(tok),
        json={"body_type": "ectomorph", "save_to_profile": True},
    )
    assert bad_diet.status_code == 400

    before_measurements = client.get("/api/v1/measurements", headers=_auth_header(tok)).json()["measurements"]
    before_dash = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    before_bmr = before_dash["metabolic"]["bmr"]
    before_bmi = before_dash["metabolic"]["bmi"]

    # Height IS editable after onboarding and recalculates BMR/BMI/calorie targets
    height_patch = client.patch(
        "/api/v1/profile",
        headers=_auth_header(tok),
        json={"height_cm": 175.0},
    )
    assert height_patch.status_code == 200, height_patch.text
    assert height_patch.json()["bmr"] > before_bmr
    assert height_patch.json()["bmi"] < before_bmi

    # Out-of-range height, weight, and target weight fail validation without overwriting stored values
    for invalid_patch in (
        {"height_cm": 90.0},
        {"height_cm": 300.0},
        {"weight_kg": 10.0},
        {"weight_kg": 400.0},
        {"target_weight_kg": 15.0},
        {"target_weight_kg": 350.0},
    ):
        bad_val = client.patch("/api/v1/profile", headers=_auth_header(tok), json=invalid_patch)
        assert bad_val.status_code == 422

    # Age, weight, target weight, diet preference, and reminders remain editable after onboarding
    ok_patch = client.patch(
        "/api/v1/profile",
        headers=_auth_header(tok),
        json={"age": 29, "weight_kg": 62.5, "target_weight_kg": 58.0, "diet_preference": "vegan", "reminders_enabled": False},
    )
    assert ok_patch.status_code == 200, ok_patch.text

    d1 = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    assert d1["profile"]["age"] == 29
    assert d1["profile"]["weight_kg"] == 62.5
    assert d1["profile"]["target_weight_kg"] == 58.0
    assert d1["profile"]["diet_preference"] == "vegan"
    assert d1["profile"]["body_type"] == "endomorph"
    assert d1["profile"]["gender"] == "female"
    assert d1["profile"]["height_cm"] == 175.0
    assert d1["profile"]["focus_muscles"] == ["Glutes", "Core"]

    # Profile edits must not rewrite body measurement log history
    after_measurements = client.get("/api/v1/measurements", headers=_auth_header(tok)).json()["measurements"]
    assert len(after_measurements) == len(before_measurements)


def test_workout_streak_once_per_day_and_challenge_metric_filter(client: TestClient):
    email = f"streak_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "Password123!", "full_name": "Rohan Streak"},
    )
    assert reg.status_code == 201
    tok = reg.json()["access_token"]

    community = client.get("/api/v1/community", headers=_auth_header(tok)).json()
    free_challenges = [ch for ch in community["challenges"] if not ch["is_premium"]]
    workout_ch = next((ch for ch in free_challenges if ch["target_metric"] == "workouts"), None)
    non_workout_ch = next((ch for ch in free_challenges if ch["target_metric"] != "workouts"), None)
    assert workout_ch is not None
    assert client.post(f"/api/v1/challenges/{workout_ch['id']}/join", headers=_auth_header(tok)).status_code == 200
    if non_workout_ch is not None:
        assert client.post(f"/api/v1/challenges/{non_workout_ch['id']}/join", headers=_auth_header(tok)).status_code == 200

    payload = {
        "routine_title": "Push Strength Session",
        "category": "strength",
        "duration_min": 30,
        "rpe_avg": 7.5,
        "energy_score": 85,
        "share_to_feed": False,
        "sets": [{"exercise_name": "Push Up", "muscle_group": "Chest", "weight_kg": 0.0, "reps": 15, "rpe": 7.0}],
    }
    w1 = client.post("/api/v1/workouts/complete", headers=_auth_header(tok), json=payload)
    assert w1.status_code == 200, w1.text
    assert w1.json()["new_streak_days"] == 1

    # Completing a second workout on the same UTC calendar day must not double-increment streak
    w2 = client.post("/api/v1/workouts/complete", headers=_auth_header(tok), json=payload)
    assert w2.status_code == 200, w2.text
    assert w2.json()["new_streak_days"] == 1

    after = client.get("/api/v1/community", headers=_auth_header(tok)).json()["challenges"]
    by_id = {ch["id"]: ch for ch in after}
    assert by_id[workout_ch["id"]]["my_progress"] == 3  # 1 at join + 2 workouts
    if non_workout_ch is not None:
        assert by_id[non_workout_ch["id"]]["my_progress"] == 1  # unchanged by workout completions


def test_five_category_badges_idempotency_retired_and_progress(client: TestClient):
    import datetime as dt
    from app.database import SessionLocal
    from app.models import BadgeDefinition, User, UserBadge

    email = f"badges_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post("/api/v1/auth/register", json={"email": email, "password": "Password123!", "full_name": "Meera Badge"})
    assert reg.status_code == 201
    tok = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]

    initial = client.get("/api/v1/badges", headers=_auth_header(tok)).json()
    assert initial["summary"]["category_count"] == 5
    assert [c["category"] for c in initial["categories"]] == ["consistency", "strength", "endurance", "nutrition", "community"]

    # Complete workout with client_event_id and replay identical event (offline retry simulation)
    wk_payload = {
        "routine_title": "Bench PR Session",
        "category": "strength",
        "duration_min": 40,
        "client_event_id": "offline-retry-key-001",
        "share_to_feed": True,
        "sets": [{"exercise_name": "Barbell Bench Press", "muscle_group": "Chest", "weight_kg": 80.0, "reps": 5, "rpe": 8.5}],
    }
    first = client.post("/api/v1/workouts/complete", headers=_auth_header(tok), json=wk_payload)
    assert first.status_code == 200
    assert first.json()["duplicate_ignored"] is False

    replay = client.post("/api/v1/workouts/complete", headers=_auth_header(tok), json=wk_payload)
    assert replay.status_code == 200
    assert replay.json()["duplicate_ignored"] is True
    assert replay.json()["grow_coins_earned"] == 0

    # GPS activity -> endurance badge; 5 meals -> nutrition badge; community post already created -> community badge
    gps = client.post(
        "/api/v1/gps-activities",
        headers=_auth_header(tok),
        json={"activity_type": "run", "title": "11K Long Run", "distance_km": 11.0, "duration_min": 58, "share_to_feed": False},
    )
    assert gps.status_code == 200
    for i in range(5):
        ml = client.post(
            "/api/v1/meals/log",
            headers=_auth_header(tok),
            json={"meal_slot": "lunch", "food_name": f"Balanced Plate {i}", "servings": 1.0, "calories_kcal": 450, "protein_g": 28, "carbs_g": 45, "fat_g": 12},
        )
        assert ml.status_code == 200

    # Profile weight edit must not revoke already-earned badges
    assert client.patch("/api/v1/profile", headers=_auth_header(tok), json={"weight_kg": 72.5}).status_code == 200

    res = client.get("/api/v1/badges", headers=_auth_header(tok)).json()
    earned_ids = {b["id"] for c in res["categories"] for b in c["badges"] if b["earned"]}
    assert {
        "bdg-consistency-first-workout",
        "bdg-strength-first-pr",
        "bdg-endurance-cardio-starter",
        "bdg-endurance-10km",
        "bdg-nutrition-5-meals",
        "bdg-community-tribe-post",
    }.issubset(earned_ids)

    # Exactly 1 row per earned badge in UserBadge
    with SessionLocal() as db:
        cnt = db.query(UserBadge).filter(UserBadge.user_id == user_id, UserBadge.badge_id == "bdg-consistency-first-workout").count()
        assert cnt == 1
        # Retiring a badge keeps previously earned visible, hides locked retired badges
        ret = BadgeDefinition(
            id="bdg-retired-hidden",
            category="endurance",
            name="Retired Unattained",
            description="No longer active",
            criteria_label="Run 999 km",
            metric_key="gps_distance_km",
            target_value=999.0,
            tier="gold",
            is_active=False,
        )
        db.add(ret)
        b_earned = db.query(BadgeDefinition).filter(BadgeDefinition.id == "bdg-consistency-first-workout").first()
        b_earned.is_active = False
        db.commit()

    after_retire = client.get("/api/v1/badges", headers=_auth_header(tok)).json()
    visible_ids = {b["id"] for c in after_retire["categories"] for b in c["badges"]}
    assert "bdg-consistency-first-workout" in visible_ids
    assert "bdg-retired-hidden" not in visible_ids

    with SessionLocal() as db:
        b_earned = db.query(BadgeDefinition).filter(BadgeDefinition.id == "bdg-consistency-first-workout").first()
        b_earned.is_active = True
        db.commit()


def test_consistency_90d_challenge_rules_day89_day90_and_pro_reward(client: TestClient):
    import datetime as dt
    from app.database import SessionLocal
    from app.engines.consistency_challenge import build_consistency_challenge_payload, claim_consistency_reward, sync_promotional_entitlements
    from app.models import ConsistencyChallengeEnrollment, PaymentMandate, PaymentTransaction, PromotionalEntitlement, SubscriptionPlan, User, UserProfile, UserSubscription, WorkoutLog

    email = f"c90_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post("/api/v1/auth/register", json={"email": email, "password": "Password123!", "full_name": "Arjun Challenge"})
    assert reg.status_code == 201
    tok = reg.json()["access_token"]
    user_id = reg.json()["user"]["id"]

    # Client cannot claim reward prematurely
    assert client.post("/api/v1/challenges/consistency-90/claim-reward", headers=_auth_header(tok)).status_code == 400

    # Configure 5 workouts/week (2 planned rest days allowed per week) and start challenge
    assert client.patch("/api/v1/profile", headers=_auth_header(tok), json={"workout_days_per_week": 5}).status_code == 200
    st = client.post("/api/v1/challenges/consistency-90/start", headers=_auth_header(tok), json={"timezone_name": "+05:30"})
    assert st.status_code == 200
    assert st.json()["status"] == "active"

    # Simulate realistic 90-day timeline aligned to wall-clock Today = Day 89 (+05:30)
    ist = dt.timezone(dt.timedelta(hours=5, minutes=30))
    now_ist = dt.datetime.now(ist)
    today_ist = now_ist.date()
    start_d = today_ist - dt.timedelta(days=88)  # Day 1..89 (Today == Day 89)
    with SessionLocal() as db:
        user = db.query(User).filter(User.id == user_id).first()
        prof = db.query(UserProfile).filter(UserProfile.user_id == user_id).first()
        enr = db.query(ConsistencyChallengeEnrollment).filter(ConsistencyChallengeEnrollment.user_id == user_id).first()
        enr.start_date = start_d
        enr.timezone_name = "+05:30"

        # 5 workouts + 2 planned rest days each week through Day 89
        for offset in range(89):
            if offset % 7 < 5:
                cal = start_d + dt.timedelta(days=offset)
                db.add(
                    WorkoutLog(
                        user_id=user.id,
                        routine_title=f"Session D{offset + 1}",
                        category="strength",
                        duration_min=35,
                        logged_at=dt.datetime(cal.year, cal.month, cal.day, 12, 0, tzinfo=ist).astimezone(dt.timezone.utc),
                    )
                )
        db.commit()

        # Check at Day 89: NOT completed, claim MUST fail
        p89 = build_consistency_challenge_payload(db, user, prof, as_of_utc=now_ist.astimezone(dt.timezone.utc))
        db.commit()
        assert p89["current_day"] == 89
        assert p89["status"] == "active"
        assert p89["reward_status"] == "locked"
    assert client.post("/api/v1/challenges/consistency-90/claim-reward", headers=_auth_header(tok)).status_code == 400

    # Shift enrollment 1 day earlier so Today == Day 90 (clear cached ledger rows so day numbers recompute cleanly),
    # set planned_workouts_per_week=6 with Day 89 as that week's 1 allowed rest day so Day 90 requires today's workout.
    with SessionLocal() as db:
        from app.models import ConsistencyChallengeDay
        enr = db.query(ConsistencyChallengeEnrollment).filter(ConsistencyChallengeEnrollment.user_id == user_id).first()
        db.query(ConsistencyChallengeDay).filter(ConsistencyChallengeDay.enrollment_id == enr.id).delete()
        enr.start_date = today_ist - dt.timedelta(days=89)
        enr.planned_workouts_per_week = 6
        db.query(WorkoutLog).filter(WorkoutLog.user_id == user_id).delete()
        for offset in range(89):
            if offset % 7 != 6 and offset != 88:
                cal = enr.start_date + dt.timedelta(days=offset)
                db.add(
                    WorkoutLog(
                        user_id=user_id,
                        routine_title=f"Session D{offset + 1}",
                        category="strength",
                        duration_min=35,
                        logged_at=dt.datetime(cal.year, cal.month, cal.day, 12, 0, tzinfo=ist).astimezone(dt.timezone.utc),
                    )
                )
        db.commit()
    # Before logging Day 90 workout, claim still fails!
    assert client.post("/api/v1/challenges/consistency-90/claim-reward", headers=_auth_header(tok)).status_code == 400
    wk90 = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={"routine_title": "Day 90 Finisher", "category": "strength", "duration_min": 40, "sets": []},
    )
    assert wk90.status_code == 200
    st90 = client.get("/api/v1/challenges/consistency-90", headers=_auth_header(tok)).json()
    assert st90["current_day"] == 90
    assert st90["status"] == "completed"
    assert st90["qualified_days"] == 90
    assert st90["reward_status"] == "available"

    # Claim reward via API & confirm idempotency + zero fake payments
    c1 = client.post("/api/v1/challenges/consistency-90/claim-reward", headers=_auth_header(tok))
    assert c1.status_code == 200, c1.text
    assert c1.json()["subscription_tier"] == "pro"
    ent_id = c1.json()["entitlement"]["id"]

    c2 = client.post("/api/v1/challenges/consistency-90/claim-reward", headers=_auth_header(tok))
    assert c2.status_code == 200
    assert c2.json()["entitlement"]["id"] == ent_id

    with SessionLocal() as db:
        assert db.query(PromotionalEntitlement).filter(PromotionalEntitlement.user_id == user_id).count() == 1
        assert db.query(PaymentTransaction).filter(PaymentTransaction.user_id == user_id).count() == 0
        assert db.query(PaymentMandate).filter(PaymentMandate.user_id == user_id).count() == 0

        # Expiry reverts Free user back to free
        user = db.query(User).filter(User.id == user_id).first()
        promo = db.query(PromotionalEntitlement).filter(PromotionalEntitlement.user_id == user_id).first()
        promo.expires_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(seconds=5)
        db.commit()
        sync_promotional_entitlements(db, user)
        db.commit()
        assert promo.status == "expired"
        assert user.subscription_tier == "free"

    # Test missed-day failure & clean restart, plus paid-subscription non-overlap stacking
    fail_email = f"c90fail_{uuid.uuid4().hex[:8]}@fithub.in"
    reg2 = client.post("/api/v1/auth/register", json={"email": fail_email, "password": "Password123!", "full_name": "Neha Restart"})
    tok2 = reg2.json()["access_token"]
    u2_id = reg2.json()["user"]["id"]
    assert client.post("/api/v1/challenges/consistency-90/start", headers=_auth_header(tok2), json={"timezone_name": "UTC"}).status_code == 200

    with SessionLocal() as db:
        u2 = db.query(User).filter(User.id == u2_id).first()
        p2 = db.query(UserProfile).filter(UserProfile.user_id == u2_id).first()
        enr2 = db.query(ConsistencyChallengeEnrollment).filter(ConsistencyChallengeEnrollment.user_id == u2_id).first()
        enr2.start_date = dt.date(2026, 2, 1)
        enr2.planned_workouts_per_week = 5
        db.commit()
        # Evaluate 5 days in with 0 workouts -> exceeds 2 rest days/week on Day 3
        failed_payload = build_consistency_challenge_payload(db, u2, p2, as_of_utc=dt.datetime(2026, 2, 6, 12, 0, tzinfo=dt.timezone.utc))
        db.commit()
        assert failed_payload["status"] == "failed"

    restart = client.post("/api/v1/challenges/consistency-90/start", headers=_auth_header(tok2), json={"timezone_name": "UTC", "restart": True})
    assert restart.status_code == 200
    assert restart.json()["status"] == "active"

    # Paid subscriber entitlement stacking check
    with SessionLocal() as db:
        u2 = db.query(User).filter(User.id == u2_id).first()
        future_exp = dt.datetime.now(dt.timezone.utc) + dt.timedelta(days=20)
        db.add(UserSubscription(user_id=u2.id, plan_id="plan-pro-monthly", status="active", provider="razorpay", expires_at=future_exp))
        enr_paid = ConsistencyChallengeEnrollment(user_id=u2.id, start_date=dt.date(2025, 1, 1), status="completed")
        db.add(enr_paid)
        db.flush()
        db.add(PromotionalEntitlement(user_id=u2.id, tier_code="pro", source_type="consistency_90d", source_id=enr_paid.id, duration_days=30, status="available"))
        db.commit()
        claimed = claim_consistency_reward(db, u2)
        db.commit()
        assert claimed.starts_at.replace(tzinfo=dt.timezone.utc) == future_exp
        assert claimed.expires_at.replace(tzinfo=dt.timezone.utc) == future_exp + dt.timedelta(days=30)


def test_notifications_preferences_quiet_hours_privacy_dedupe_and_tokens(client: TestClient):
    import datetime as dt
    from app.database import SessionLocal
    from app.engines.notifications import emit_notification_event, get_or_create_notification_prefs
    from app.models import NotificationDeviceToken, NotificationEvent, User, UserProfile

    e1 = f"notif1_{uuid.uuid4().hex[:8]}@fithub.in"
    reg1 = client.post("/api/v1/auth/register", json={"email": e1, "password": "Password123!", "full_name": "Kavya Alerts"})
    tok1 = reg1.json()["access_token"]
    u1_id = reg1.json()["user"]["id"]

    e2 = f"notif2_{uuid.uuid4().hex[:8]}@fithub.in"
    reg2 = client.post("/api/v1/auth/register", json={"email": e2, "password": "Password123!", "full_name": "Other User"})
    tok2 = reg2.json()["access_token"]

    # Default master_enabled=False suppresses scheduled reminders
    prefs0 = client.get("/api/v1/notifications/preferences", headers=_auth_header(tok1)).json()
    assert prefs0["master_enabled"] is False
    assert prefs0["lock_screen_private_details"] is False
    assert prefs0["remote_push_capability"]["remote_push_configured"] is False

    eval0 = client.post("/api/v1/notifications/evaluate", headers=_auth_header(tok1)).json()
    assert eval0["reminder_decision"] == "suppressed_master_off"
    assert eval0["created_events"] == []

    # Quiet hours suppression (00:00 -> 23:59 covers any UTC time cleanly)
    upd = client.patch(
        "/api/v1/notifications/preferences",
        headers=_auth_header(tok1),
        json={
            "master_enabled": True,
            "workout_reminders_enabled": True,
            "quiet_hours_start": "00:00",
            "quiet_hours_end": "23:59",
            "os_permission_status": "granted",
        },
    )
    assert upd.status_code == 200
    eval_qh = client.post("/api/v1/notifications/evaluate", headers=_auth_header(tok1)).json()
    assert eval_qh["reminder_decision"] == "suppressed_quiet_hours"

    # Normal quiet hours + complete PR workout -> emits redacted PR alert, then suppresses workout reminder
    client.patch(
        "/api/v1/notifications/preferences",
        headers=_auth_header(tok1),
        json={"quiet_hours_start": "03:00", "quiet_hours_end": "03:01"},
    )
    wk = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok1),
        json={
            "routine_title": "Secret Squat PR",
            "category": "strength",
            "duration_min": 35,
            "sets": [{"exercise_name": "Barbell Back Squat", "muscle_group": "Quads", "weight_kg": 100.0, "reps": 5, "rpe": 8.0}],
        },
    )
    assert wk.status_code == 200 and wk.json()["is_pr_achieved"] is True

    eval_after_wk = client.post("/api/v1/notifications/evaluate", headers=_auth_header(tok1)).json()
    assert eval_after_wk["reminder_decision"] == "suppressed_already_completed_today"

    inbox = client.get("/api/v1/notifications", headers=_auth_header(tok1)).json()
    pr_events = [ev for ev in inbox["events"] if ev["category"] == "pr_milestone"]
    assert len(pr_events) == 1
    assert "Secret Squat PR" not in pr_events[0]["body"]  # Redacted on lock-screen default!
    assert pr_events[0]["delivery_status"] == "local_scheduled"

    # Cross-user read attempt must return 404
    assert client.post(f"/api/v1/notifications/{pr_events[0]['id']}/read", headers=_auth_header(tok2)).status_code == 404
    assert client.post(f"/api/v1/notifications/{pr_events[0]['id']}/read", headers=_auth_header(tok1)).status_code == 200

    # Duplicate event dedupe key test
    with SessionLocal() as db:
        u1 = db.query(User).filter(User.id == u1_id).first()
        p1 = db.query(UserProfile).filter(UserProfile.user_id == u1_id).first()
        npref = get_or_create_notification_prefs(db, u1, p1)
        emit_notification_event(db, user=u1, pref=npref, dedupe_key="dedupe-same-key", category="reward_status", title="Reward", body_private="A", body_redacted="B")
        emit_notification_event(db, user=u1, pref=npref, dedupe_key="dedupe-same-key", category="reward_status", title="Reward", body_private="A", body_redacted="B")
        db.commit()
        assert db.query(NotificationEvent).filter(NotificationEvent.user_id == u1_id, NotificationEvent.dedupe_key == "dedupe-same-key").count() == 1

    # Device token registration hashes token and invalidation marks inactive
    reg_dev = client.post("/api/v1/notifications/devices/register", headers=_auth_header(tok1), json={"platform": "android", "device_token": "ExponentPushToken[raw_secret_token_9999]"})
    assert reg_dev.status_code == 200
    with SessionLocal() as db:
        trow = db.query(NotificationDeviceToken).filter(NotificationDeviceToken.user_id == u1_id).first()
        assert trow.token_hash != "ExponentPushToken[raw_secret_token_9999]"
        assert trow.is_active is True

    inv = client.post("/api/v1/notifications/devices/invalidate", headers=_auth_header(tok1), json={"reason": "stale_token_cleanup"})
    assert inv.status_code == 200 and inv.json()["invalidated_count"] == 1


def test_all_countries_expanded_diets_and_six_category_workout_generation(client: TestClient):
    from app.engines.nutrition_ai import COUNTRY_NAMES

    assert len(COUNTRY_NAMES) >= 249
    assert COUNTRY_NAMES["BR"] == "Brazil"
    assert COUNTRY_NAMES["DE"] == "Germany"

    email = f"multi_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": "Lucas Silva",
            "country_code": "BR",
            "diet_preference": "other:Mediterranean Low GI",
            "training_journey": "heavy_weight_builder",
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201, reg.text
    tok = reg.json()["access_token"]

    dash = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    assert dash["profile"]["country_code"] == "BR"
    assert dash["profile"]["country_name"] == "Brazil"
    assert dash["profile"]["diet_preference"] == "other:Mediterranean Low GI"
    assert dash["profile"]["training_types"] == ["weight_training"]

    # Custom diet generates meals honestly with custom_template_fallback status
    custom_diet = client.post(
        "/api/v1/diet/plan",
        headers=_auth_header(tok),
        json={"country_code": "DE", "diet_type": "other:Sattvic", "save_to_profile": True},
    )
    assert custom_diet.status_code == 200, custom_diet.text
    cd = custom_diet.json()
    assert cd["country_name"] == "Germany"
    assert cd["diet_filter_status"] == "custom_template_fallback"
    assert len(cd["meals"]) == 4

    # Dairy-free diet keeps allergies separate and excludes dairy items
    df_diet = client.post(
        "/api/v1/diet/plan",
        headers=_auth_header(tok),
        json={"country_code": "IN", "diet_type": "dairy_free", "save_to_profile": False},
    )
    assert df_diet.status_code == 200
    assert df_diet.json()["diet_filter_status"] == "filtered_by_diet_tags"

    # Weight Training succeeds while all other 5 training categories fail explicitly with HTTP 400
    wt_wk = client.post(
        "/api/v1/workouts/generate",
        headers=_auth_header(tok),
        json={"training_types": ["weight_training"], "target_duration_min": 45},
    )
    assert wt_wk.status_code == 200, wt_wk.text
    wk_data = wt_wk.json()
    assert wk_data["selected_training_types"] == ["weight_training"]
    assert all(ex["category"] == "strength" for ex in wk_data["exercises"])

    for disabled_cat in ("cardio", "isometric", "hiit", "flexibility_mobility", "bodyweight"):
        blocked = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"training_types": [disabled_cat]})
        assert blocked.status_code == 400, f"{disabled_cat} must return 400 in Weight-Training-only release"

    # Registering with a disabled training category also rejects cleanly
    bad_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"blocked_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Blocked User",
            "training_types": ["cardio"],
        },
    )
    assert bad_reg.status_code == 400

    legacy = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"section": "heavy_weight"})
    assert legacy.status_code == 200 and legacy.json()["section"] == "heavy_weight"


def test_weight_training_plan_persistence_personalization_and_body_type_neutrality(client: TestClient):
    # User 1: beginner dumbbell-only with knee restriction, 4 days/week
    u1_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"wt_beg_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Beginner Ectomorph",
            "body_type": "ectomorph",
            "fitness_level": "beginner",
            "primary_goal": "muscle_gain",
            "workout_days_per_week": 4,
            "preferred_duration_min": 35,
            "available_equipment": ["dumbbell", "bench"],
            "movement_restrictions": ["knee"],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert u1_resp.status_code == 201, u1_resp.text
    tok1 = u1_resp.json()["access_token"]

    p1 = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok1))
    assert p1.status_code == 200
    d1 = p1.json()
    p1_repeat = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok1))
    assert p1_repeat.json()["plan_id"] == d1["plan_id"], "Active plan must stay deterministic & cached across reads"
    assert d1["engine_version"] == "rules-wt-v1.0"
    assert d1["ml_model_version"] is None
    assert len(d1["sessions"]) == 7
    active_days = [s for s in d1["sessions"] if not s["is_rest_day"]]
    rest_days = [s for s in d1["sessions"] if s["is_rest_day"]]
    assert len(active_days) == 4 and len(rest_days) == 3

    all_ex = [ex for s in active_days for ex in s["prescribed_exercises"]]
    assert len(all_ex) > 0
    # Beginner safety: no inferred suggested_weight_kg from bodyweight and no advanced lifts
    assert all(ex["suggested_weight_kg"] is None for ex in all_ex)
    assert all(ex["difficulty"] != "advanced" for ex in all_ex)
    # Equipment and knee restriction respected (knee-heavy Barbell Squat / Bulgarian Split Squat excluded)
    assert not any(ex["exercise_id"] in {"ex-hw-squat", "ex-wt-split-squat"} for ex in all_ex)

    # Identical user differing ONLY in body_type ("endomorph" vs "ectomorph") receives the same Weight Training exercise split
    u2_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"wt_endo_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Beginner Endomorph",
            "body_type": "endomorph",
            "fitness_level": "beginner",
            "primary_goal": "muscle_gain",
            "workout_days_per_week": 4,
            "preferred_duration_min": 35,
            "available_equipment": ["dumbbell", "bench"],
            "movement_restrictions": ["knee"],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert u2_resp.status_code == 201
    p2 = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(u2_resp.json()["access_token"])).json()
    assert [s["focus_title"] for s in p2["sessions"]] == [s["focus_title"] for s in d1["sessions"]]
    assert [
        [ex["exercise_id"] for ex in s["prescribed_exercises"]]
        for s in p2["sessions"]
    ] == [
        [ex["exercise_id"] for ex in s["prescribed_exercises"]]
        for s in d1["sessions"]
    ]

    # Intermediate strength user with barbell & 3 days/week gets Full Body Strength split
    u3_resp = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"wt_str_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Intermediate Strength",
            "fitness_level": "intermediate",
            "primary_goal": "strength",
            "workout_days_per_week": 3,
            "preferred_duration_min": 60,
            "available_equipment": ["barbell", "dumbbell", "bench", "machine"],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert u3_resp.status_code == 201
    p3 = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(u3_resp.json()["access_token"])).json()
    assert p3["split_type"] == "full_body"
    assert len([s for s in p3["sessions"] if not s["is_rest_day"]]) == 3

    # Swap/dislike exercise in session persists disliked_exercises
    first_sess = active_days[0]
    first_ex_id = first_sess["prescribed_exercises"][0]["exercise_id"]
    swap = client.post(
        "/api/v1/plans/weight-training/swap-exercise",
        headers=_auth_header(tok1),
        json={"session_id": first_sess["id"], "exercise_id": first_ex_id, "mark_disliked": True, "reason": "No bench free"},
    )
    assert swap.status_code == 200, swap.text
    prof_after = client.get("/api/v1/dashboard", headers=_auth_header(tok1)).json()["profile"]
    assert first_ex_id in prof_after["disliked_exercises"]


def test_workout_feedback_thresholds_pain_substitution_skip_and_ml_readiness(client: TestClient):
    email = f"fb_{uuid.uuid4().hex[:8]}@fithub.in"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": email,
            "password": "Password123!",
            "full_name": "Feedback Tester",
            "fitness_level": "intermediate",
            "primary_goal": "muscle_gain",
            "workout_days_per_week": 4,
            "preferred_duration_min": 45,
            "available_equipment": ["barbell", "dumbbell", "machine", "bench"],
            "training_types": ["weight_training"],
            "ml_training_consent": False,
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201
    tok = reg.json()["access_token"]

    # ML training consent defaults to False
    dash = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    assert dash["profile"]["ml_training_consent"] is False
    plan = dash["active_weight_plan"]
    assert plan["version"] == 1
    first_sess = next(s for s in plan["sessions"] if not s["is_rest_day"])
    first_ex = first_sess["prescribed_exercises"][0]

    # Single "too_easy" feedback must NOT destabilize / adapt plan yet (threshold = 2 consecutive)
    fb1 = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "planned_session_id": first_sess["id"],
            "routine_title": first_sess["focus_title"],
            "category": "strength",
            "duration_min": 40,
            "completion_status": "completed",
            "difficulty_rating": "too_easy",
            "sets": [{"exercise_name": first_ex["name"], "muscle_group": first_ex["primary_muscle"], "weight_kg": 40, "reps": 10, "rpe": 6.0}],
        },
    )
    assert fb1.status_code == 200, fb1.text
    assert fb1.json()["plan_adapted"] is False
    plan_after_fb1 = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert plan_after_fb1["version"] == 1

    # Second consecutive "too_easy" triggers measurable progression adaptation (version 2)
    second_sess = [s for s in plan_after_fb1["sessions"] if not s["is_rest_day"]][1]
    fb2 = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "planned_session_id": second_sess["id"],
            "routine_title": second_sess["focus_title"],
            "category": "strength",
            "duration_min": 42,
            "completion_status": "completed",
            "difficulty_rating": "too_easy",
            "sets": [{"exercise_name": first_ex["name"], "muscle_group": first_ex["primary_muscle"], "weight_kg": 42.5, "reps": 10, "rpe": 6.0}],
        },
    )
    assert fb2.status_code == 200, fb2.text
    assert fb2.json()["plan_adapted"] is True
    assert "too_easy" in (fb2.json()["adaptation_reason"] or "").lower() or "progress" in (fb2.json()["adaptation_reason"] or "").lower()
    v2_plan = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert v2_plan["version"] == 2
    assert v2_plan["can_restore_previous"] is True

    # Pain flag immediately triggers version 3 substitution removing the flagged exercise
    v2_sess = next(s for s in v2_plan["sessions"] if not s["is_rest_day"])
    pain_ex = v2_sess["prescribed_exercises"][0]
    fb_pain = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "planned_session_id": v2_sess["id"],
            "routine_title": v2_sess["focus_title"],
            "category": "strength",
            "duration_min": 25,
            "completion_status": "partial",
            "difficulty_rating": "too_difficult",
            "pain_flagged": True,
            "pain_area": "shoulder",
            "flagged_exercise_id": pain_ex["exercise_id"],
            "sets": [],
        },
    )
    assert fb_pain.status_code == 200, fb_pain.text
    assert fb_pain.json()["plan_adapted"] is True
    v3_plan = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert v3_plan["version"] == 3
    v3_ids = [ex["exercise_id"] for s in v3_plan["sessions"] if not s["is_rest_day"] for ex in s["prescribed_exercises"]]
    assert pain_ex["exercise_id"] not in v3_ids

    # Restore previous plan version cleanly restores version 2
    restored = client.post("/api/v1/plans/weight-training/restore", headers=_auth_header(tok))
    assert restored.status_code == 200
    assert restored.json()["version"] == 2

    # Skip a pending session without stacking next day or incrementing streak
    pending_after = next(s for s in restored.json()["sessions"] if not s["is_rest_day"] and s["status"] == "pending")
    streak_before = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()["user"]["current_streak_days"]
    skip_resp = client.post(f"/api/v1/plans/weight-training/sessions/{pending_after['id']}/skip", headers=_auth_header(tok))
    assert skip_resp.status_code == 200
    skipped_row = next(s for s in skip_resp.json()["sessions"] if s["id"] == pending_after["id"])
    assert skipped_row["status"] == "skipped"
    assert client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()["user"]["current_streak_days"] == streak_before

    # ML readiness starts inactive and excludes non-consented users, then counts consented users accurately
    ml_before = client.get("/api/v1/ml/readiness", headers=_auth_header(tok)).json()
    assert ml_before["ml_active"] is False
    assert ml_before["readiness_passed"] is False
    assert len(ml_before["blockers"]) >= 1
    consented_before = ml_before["measured_dataset"]["consented_users"]

    opt_in = client.patch("/api/v1/profile", headers=_auth_header(tok), json={"ml_training_consent": True})
    assert opt_in.status_code == 200
    assert opt_in.json()["status"] == "updated"
    assert client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()["profile"]["ml_training_consent"] is True

    ml_after = client.get("/api/v1/ml/readiness", headers=_auth_header(tok)).json()
    assert ml_after["measured_dataset"]["consented_users"] == consented_before + 1
    assert ml_after["ml_active"] is False


def test_social_oauth_providers_fail_closed_and_verified_login_flow(client: TestClient, monkeypatch):
    # 1. Provider status reports honestly & unconfigured providers fail closed with 503
    status_resp = client.get("/api/v1/auth/oauth/providers")
    assert status_resp.status_code == 200
    prov_map = status_resp.json()["providers"]
    assert prov_map["google"]["configured"] is False
    assert prov_map["facebook"]["configured"] is False
    assert prov_map["instagram"]["personal_api_deprecated"] is True

    for prov, body in (
        ("google", {"provider": "google", "id_token": "fake"}),
        ("apple", {"provider": "apple", "id_token": "fake"}),
        ("facebook", {"provider": "facebook", "access_token": "fake"}),
        ("instagram", {"provider": "instagram", "access_token": "fake"}),
    ):
        r = client.post("/api/v1/auth/oauth/login", json=body)
        assert r.status_code == 503, f"{prov} must fail closed when unconfigured"

    # 2. Configure providers and mock cryptographic OIDC / Graph API responses cleanly
    monkeypatch.setenv("FITHUB_GOOGLE_CLIENT_IDS", "google-web-id")
    monkeypatch.setenv("FITHUB_APPLE_CLIENT_IDS", "com.fithub.app")
    monkeypatch.setenv("FITHUB_FACEBOOK_APP_ID", "fb-app-123")
    monkeypatch.setenv("FITHUB_FACEBOOK_APP_SECRET", "fb-secret-xyz")
    monkeypatch.setenv("FITHUB_INSTAGRAM_APP_ID", "ig-biz-123")
    monkeypatch.setenv("FITHUB_INSTAGRAM_APP_SECRET", "ig-secret-xyz")
    from app.config import get_settings

    get_settings.cache_clear()
    try:
        g_email = f"kabir_{uuid.uuid4().hex[:8]}@gmail.com"

        def fake_decode_oidc(token: str, *, jwks_url: str, audience: list[str], issuers: tuple[str, ...]) -> dict:
            if "apple" in jwks_url:
                return {"sub": "apple-sub-001", "email": f"apple_{uuid.uuid4().hex[:6]}@privaterelay.appleid.com", "email_verified": True, "iss": issuers[0]}
            return {"sub": "google-sub-001", "email": g_email, "email_verified": True, "name": "Kabir Singh", "iss": issuers[0]}

        def fake_http_get(url: str, headers=None) -> dict:
            if "debug_token" in url:
                return {"data": {"is_valid": True, "app_id": "fb-app-123", "user_id": "fb-uid-77"}}
            if "graph.facebook.com/me" in url:
                return {"id": "fb-uid-77", "name": "Kabir Meta", "email": g_email}
            if "graph.instagram.com/me" in url:
                return {"user_id": "ig-biz-99", "username": "kabir_coach", "name": "Kabir Creator"}
            return {}

        monkeypatch.setattr("app.engines.oauth._decode_oidc_jwt", fake_decode_oidc)
        monkeypatch.setattr("app.engines.oauth._http_get_json", fake_http_get)

        # Google signup with onboarding profile saves onboarding_completed=True and active plan
        g_login = client.post(
            "/api/v1/auth/oauth/login",
            json={
                "provider": "google",
                "id_token": "valid-google-jwt",
                "profile": {
                    "country_code": "IN",
                    "gender": "male",
                    "body_type": "mesomorph",
                    "training_types": ["weight_training"],
                    "onboarding_completed": True,
                },
            },
        )
        assert g_login.status_code == 200, g_login.text
        gd = g_login.json()
        assert gd["provider"] == "google"
        assert gd["is_new_user"] is True
        assert gd["onboarding_completed"] is True
        assert gd["user"]["email"] == g_email

        # Facebook login with verified matching email links cleanly to same FitHub user
        fb_login = client.post(
            "/api/v1/auth/oauth/login",
            json={"provider": "facebook", "access_token": "valid-fb-tok"},
        )
        assert fb_login.status_code == 200, fb_login.text
        assert fb_login.json()["is_new_user"] is False
        assert fb_login.json()["user"]["id"] == gd["user"]["id"]

        # Apple/iOS login creates its own account cleanly
        ap_login = client.post(
            "/api/v1/auth/oauth/login",
            json={"provider": "apple", "id_token": "valid-apple-jwt", "full_name": "Asha Apple"},
        )
        assert ap_login.status_code == 200, ap_login.text
        assert ap_login.json()["provider"] == "apple"
        assert ap_login.json()["user"]["full_name"] == "Asha Apple"

        # Instagram Business login with unverified fallback_email must NEVER hijack existing g_email account
        ig_login = client.post(
            "/api/v1/auth/oauth/login",
            json={"provider": "instagram", "access_token": "valid-ig-tok", "fallback_email": g_email},
        )
        assert ig_login.status_code == 200, ig_login.text
        assert ig_login.json()["user"]["id"] != gd["user"]["id"]
        assert ig_login.json()["user"]["email"].endswith("@oauth.fithub.local")
    finally:
        get_settings.cache_clear()


def test_relocated_weight_training_settings_persistence_and_generation_integration(client: TestClient):
    # Register user completing the simplified 11-slide onboarding with default equipment/schedule
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"wt_settings_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Settings Relocation Tester",
            "country_code": "IN",
            "gender": "male",
            "body_type": "mesomorph",
            "diet_preference": "veg",
            "age": 29,
            "height_cm": 176.0,
            "weight_kg": 74.0,
            "fitness_level": "intermediate",
            "primary_goal": "muscle_gain",
            "available_equipment": ["dumbbell", "bodyweight"],
            "training_location": "home",
            "workout_days_per_week": 4,
            "preferred_duration_min": 35,
            "movement_restrictions": [],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201, reg.text
    tok = reg.json()["access_token"]

    initial_plan = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert initial_plan["version"] == 1
    assert initial_plan["days_per_week"] == 4
    assert initial_plan["session_duration_min"] == 35

    # Unchanged profile PATCH (e.g. saving Weight Training Settings with same values) must NOT bump plan version unnecessarily
    noop_patch = client.patch(
        "/api/v1/profile",
        headers=_auth_header(tok),
        json={
            "available_equipment": ["dumbbell", "bodyweight"],
            "training_location": "home",
            "workout_days_per_week": 4,
            "preferred_duration_min": 35,
            "movement_restrictions": [],
        },
    )
    assert noop_patch.status_code == 200
    assert client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()["version"] == 1

    # Update relocated Weight Training Settings (all 6 equipment types, schedule, duration, safety restrictions)
    upd = client.patch(
        "/api/v1/profile",
        headers=_auth_header(tok),
        json={
            "available_equipment": ["dumbbell", "bands", "bench"],
            "training_location": "home",
            "workout_days_per_week": 5,
            "preferred_duration_min": 20,
            "movement_restrictions": ["knee"],
        },
    )
    assert upd.status_code == 200, upd.text

    # Dashboard reloads persisted values cleanly and leaves unrelated baseline intact
    dash = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    prof = dash["profile"]
    assert prof["gender"] == "male"
    assert prof["body_type"] == "mesomorph"
    assert prof["diet_preference"] == "veg"
    assert prof["age"] == 29
    assert prof["height_cm"] == 176.0
    assert prof["available_equipment"] == ["dumbbell", "bands", "bench"]
    assert prof["workout_days_per_week"] == 5
    assert prof["preferred_duration_min"] == 20
    assert prof["movement_restrictions"] == ["knee"]

    # Weekly plan & quick single-session generator both reflect updated settings
    updated_plan = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert updated_plan["version"] == 2
    assert updated_plan["days_per_week"] == 5
    assert updated_plan["session_duration_min"] == 20
    assert len([s for s in updated_plan["sessions"] if not s["is_rest_day"]]) == 5
    all_plan_ids = [ex["exercise_id"] for s in updated_plan["sessions"] if not s["is_rest_day"] for ex in s["prescribed_exercises"]]
    assert not any(eid in {"ex-hw-squat", "ex-wt-split-squat"} for eid in all_plan_ids)

    quick_wk = client.post(
        "/api/v1/workouts/generate",
        headers=_auth_header(tok),
        json={"section": "heavy_weight", "mood_or_adapt": "standard"},
    )
    assert quick_wk.status_code == 200, quick_wk.text
    wk = quick_wk.json()
    assert wk["duration_min"] == 20
    assert not any(ex["exercise_id"] in {"ex-hw-squat", "ex-wt-split-squat"} for ex in wk["exercises"])


def test_stage0_subscription_security_razorpay_webhooks_and_alembic(client: TestClient, monkeypatch, tmp_path):
    import hashlib
    import hmac
    import json
    from pathlib import Path
    from alembic import command as alembic_command
    from alembic.config import Config as AlembicConfig
    from sqlalchemy import create_engine as sa_create_engine, inspect as sa_inspect, text
    from app.config import get_settings
    from app.database import engine
    from app.engines.payments import verify_gateway_signature

    # 1. Fail-closed signature check + SQLite PRAGMA foreign_keys=ON (S0-05 / S0-06)
    assert verify_gateway_signature(order_id="ord_1", payment_id="pay_1", signature="", secret="") is False
    assert verify_gateway_signature(order_id="ord_1", payment_id="pay_1", signature="any", secret="") is False
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1

    # 2. Clean DB initialized purely by Alembic upgrade head creates all canonical tables
    mig_db = tmp_path / "alembic_verify.db"
    backend_dir = Path(__file__).resolve().parents[1]
    alembic_cfg = AlembicConfig(str(backend_dir / "alembic.ini"))
    alembic_cfg.set_main_option("script_location", str(backend_dir / "alembic"))
    alembic_cfg.set_main_option("sqlalchemy.url", f"sqlite:///{mig_db}")
    alembic_command.upgrade(alembic_cfg, "head")
    mig_engine = sa_create_engine(f"sqlite:///{mig_db}")
    tables = set(sa_inspect(mig_engine).get_table_names())
    assert {"users", "user_profiles", "payment_orders", "payment_webhook_events", "workout_plans", "user_oauth_identities", "beta_invitations"}.issubset(tables)
    mig_engine.dispose()

    # 3. Order ownership, replay prevention & Razorpay HMAC verification
    u1 = client.post(
        "/api/v1/auth/register",
        json={"email": f"pay1_{uuid.uuid4().hex[:8]}@fithub.in", "password": "Password123!", "full_name": "Pay One"},
    ).json()["access_token"]
    u2 = client.post(
        "/api/v1/auth/register",
        json={"email": f"pay2_{uuid.uuid4().hex[:8]}@fithub.in", "password": "Password123!", "full_name": "Pay Two"},
    ).json()["access_token"]

    monkeypatch.setenv("FITHUB_PAYMENTS_ENABLED", "true")
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_stage0")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_secret_stage0_key")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "rzp_webhook_stage0_sec")
    get_settings.cache_clear()
    try:
        ord_res = client.post(
            "/api/v1/payments/checkout/create-order",
            headers=_auth_header(u1),
            json={"plan_id": "plan-pro-monthly", "payment_method": "upi_autopay"},
        )
        assert ord_res.status_code == 200
        order_id = ord_res.json()["order_id"]

        # Another user cannot claim user 1's order (403 IDOR block)
        idor = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(u2),
            json={"plan_id": "plan-pro-monthly", "order_id": order_id, "payment_id": "pay_x", "signature": "bad", "auto_debit_consent": True},
        )
        assert idor.status_code == 403 and idor.json()["error"]["code"] == "HTTP_403"

        # Invalid HMAC signature rejected (400)
        bad_sig = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(u1),
            json={"plan_id": "plan-pro-monthly", "order_id": order_id, "payment_id": "pay_real_1", "signature": "forged", "auto_debit_consent": True},
        )
        assert bad_sig.status_code == 400

        # Valid HMAC activates Pro once; replaying identical order fails with 409
        valid_sig = hmac.new(b"rzp_secret_stage0_key", f"{order_id}|pay_real_1".encode("utf-8"), hashlib.sha256).hexdigest()
        ok_ver = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(u1),
            json={"plan_id": "plan-pro-monthly", "order_id": order_id, "payment_id": "pay_real_1", "signature": valid_sig, "auto_debit_consent": True},
        )
        assert ok_ver.status_code == 200 and ok_ver.json()["subscription_tier"] == "pro"

        replay = client.post(
            "/api/v1/payments/checkout/verify",
            headers=_auth_header(u1),
            json={"plan_id": "plan-pro-monthly", "order_id": order_id, "payment_id": "pay_real_1", "signature": valid_sig, "auto_debit_consent": True},
        )
        assert replay.status_code == 409

        # Member can still downgrade cleanly to plan-free via /subscriptions/switch
        # Webhook refund.processed revokes tier idempotently
        wh_body = json.dumps({"event": "refund.processed", "payload": {"payment": {"entity": {"order_id": order_id}}}}).encode("utf-8")
        wh_sig = hmac.new(b"rzp_webhook_stage0_sec", wh_body, hashlib.sha256).hexdigest()
        wh1 = client.post(
            "/api/v1/payments/webhook",
            content=wh_body,
            headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": "evt_refund_01"},
        )
        assert wh1.status_code == 200 and wh1.json()["duplicate_ignored"] is False
        assert client.get("/api/v1/auth/me", headers=_auth_header(u1)).json()["subscription_tier"] == "free"

        # Replaying same X-Razorpay-Event-Id is idempotently ignored
        wh2 = client.post(
            "/api/v1/payments/webhook",
            content=wh_body,
            headers={"X-Razorpay-Signature": wh_sig, "X-Razorpay-Event-Id": "evt_refund_01"},
        )
        assert wh2.status_code == 200 and wh2.json()["duplicate_ignored"] is True
    finally:
        get_settings.cache_clear()


def test_stage1_three_phase_sessions_perfect_week_and_transient_adapt(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"s1_runner_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Stage1 Runner",
            "fitness_level": "intermediate",
            "primary_goal": "muscle_gain",
            "workout_days_per_week": 4,
            "preferred_duration_min": 45,
            "available_equipment": ["barbell", "dumbbell", "bench", "machine"],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201
    tok = reg.json()["access_token"]

    plan = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert plan["perfect_week"] == {"completed_days": 0, "planned_days": 4, "skipped_days": 0, "is_perfect_so_far": True}
    first_active = next(s for s in plan["sessions"] if not s["is_rest_day"])
    rest_day = next(s for s in plan["sessions"] if s["is_rest_day"])
    assert len(first_active["warmup_steps"]) >= 2
    assert len(first_active["cooldown_steps"]) >= 2
    assert len(first_active["prescribed_exercises"][0]["how_to_perform"]) >= 2
    assert len(first_active["prescribed_exercises"][0]["warmup_sets"]) >= 1
    assert rest_day["warmup_steps"] == [] and rest_day["cooldown_steps"] == []

    # Transient Adapt Session excludes sore muscle ("Chest") & shortens session without bumping persisted plan version
    adapted = client.post(
        f"/api/v1/plans/weight-training/sessions/{first_active['id']}/adapt",
        headers=_auth_header(tok),
        json={"mode": "express_15m", "excluded_muscles": ["Chest"]},
    )
    assert adapted.status_code == 200, adapted.text
    ad = adapted.json()
    assert ad["transient_override"] is True
    assert ad["session_duration_min"] == 20
    assert all(ex["primary_muscle"].lower() != "chest" for ex in ad["prescribed_exercises"])

    # Persisted plan remains v1 intact and completing a session updates perfect_week
    assert client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()["version"] == 1
    comp = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "planned_session_id": first_active["id"],
            "routine_title": first_active["focus_title"],
            "category": "strength",
            "duration_min": 40,
            "completion_status": "completed",
            "difficulty_rating": "appropriate",
            "sets": [],
        },
    )
    assert comp.status_code == 200
    after = client.get("/api/v1/plans/weight-training/active", headers=_auth_header(tok)).json()
    assert after["perfect_week"]["completed_days"] == 1
    assert after["perfect_week"]["is_perfect_so_far"] is True


def test_stage2_food_catalog_eating_out_and_dpdp_export(client: TestClient):
    # Vegan user with soy allergy gets vegan, soy-free swaps & expanded household foods
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"s2_diet_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Stage2 Tester",
            "country_code": "IN",
            "diet_preference": "vegan",
            "allergies": ["soy"],
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201, reg.text
    tok = reg.json()["access_token"]
    uid = reg.json()["user"]["id"]

    # Expanded Indian household food catalog is searchable (katori / bowl / roti)
    foods_dosa = client.get("/api/v1/foods?q=dosa").json()["foods"]
    assert any("sambar" in f["serving_label"].lower() or "katori" in f["serving_label"].lower() for f in foods_dosa)
    foods_curd = client.get("/api/v1/foods?q=curd").json()["foods"]
    assert any("katori" in f["serving_label"].lower() for f in foods_curd)

    # Eating Out smart swaps strictly respect vegan diet + soy allergy
    eout = client.get("/api/v1/diet/eating-out", headers=_auth_header(tok))
    assert eout.status_code == 200, eout.text
    payload = eout.json()
    assert len(payload["household_portions"]) >= 4
    swap_ids = {s["id"] for s in payload["swaps"]}
    assert "eo-north-dal-roti" in swap_ids
    assert "eo-south-idli-dosa" in swap_ids
    assert "eo-north-chicken" not in swap_ids
    assert "eo-south-egg-appam" not in swap_ids
    assert "eo-north-tandoori-paneer" not in swap_ids
    assert "eo-cafe-bowl" not in swap_ids  # soy allergen filtered out cleanly

    # Category filter returns matching category only
    eout_south = client.get("/api/v1/diet/eating-out?category=south_indian", headers=_auth_header(tok)).json()
    assert all(s["category"] == "south_indian" for s in eout_south["swaps"])

    # Log a meal and verify DPDP self-service JSON export contains user's records without secrets
    ml = client.post(
        "/api/v1/meals/log",
        headers=_auth_header(tok),
        json={
            "meal_slot": "lunch",
            "food_name": "Yellow Dal Tadka + 2 Phulkas",
            "servings": 1.0,
            "calories_kcal": 365,
            "protein_g": 16.5,
            "carbs_g": 60.0,
            "fat_g": 6.2,
            "source_method": "search",
        },
    )
    assert ml.status_code == 200

    # Also log one workout and enroll in 90-day challenge so export exercises every collection
    c90 = client.post("/api/v1/challenges/consistency-90/start", headers=_auth_header(tok), json={"timezone_name": "Asia/Kolkata"})
    assert c90.status_code == 200
    wl = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={"routine_title": "Stage2 Push Test", "category": "strength", "duration_min": 30, "sets": []},
    )
    assert wl.status_code == 200

    exp = client.get("/api/v1/account/export", headers=_auth_header(tok))
    assert exp.status_code == 200, exp.text
    exp_json = exp.json()
    assert exp_json["schema_version"] == "fithub-dpdp-export-v1"
    assert exp_json["account"]["id"] == uid
    assert "password_hash" not in json.dumps(exp_json)
    assert exp_json["profile"]["diet_preference"] == "vegan"
    assert len(exp_json["meal_logs"]) == 1
    assert exp_json["meal_logs"][0]["food_name"] == "Yellow Dal Tadka + 2 Phulkas"
    assert len(exp_json["workout_logs"]) == 1
    assert len(exp_json["consistency_challenge_90"]) == 1


def test_stage3_athlete_score_pillars_and_weekly_digest(client: TestClient):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"s3_fas_{uuid.uuid4().hex[:8]}@fithub.in",
            "password": "Password123!",
            "full_name": "Stage3 Athlete",
            "country_code": "IN",
            "weight_kg": 75.0,
            "workout_days_per_week": 4,
            "training_types": ["weight_training"],
            "onboarding_completed": True,
        },
    )
    assert reg.status_code == 201
    tok = reg.json()["access_token"]

    # Brand new user with zero logged workouts must not get fabricated strength/consistency scores
    fas_zero = client.get("/api/v1/analytics/athlete-score", headers=_auth_header(tok))
    assert fas_zero.status_code == 200, fas_zero.text
    z = fas_zero.json()
    assert z["workouts_90d"] == 0
    assert z["athlete_tier"] == "Baseline Ready"
    pillars_zero = {p["id"]: p["score"] for p in z["pillars"]}
    assert pillars_zero["consistency"] == 0
    assert pillars_zero["strength"] == 0
    assert pillars_zero["volume"] == 0
    assert pillars_zero["form"] == 0
    assert z["weekly_digest"]["workouts_completed_7d"] == 0

    # Complete a real weighted workout + feedback + meal and confirm FAS + Digest compute from real records
    done = client.post(
        "/api/v1/workouts/complete",
        headers=_auth_header(tok),
        json={
            "routine_title": "Barbell Push Strength",
            "category": "strength",
            "duration_min": 42,
            "completion_status": "completed",
            "difficulty_rating": "appropriate",
            "sets": [
                {"exercise_name": "Barbell Bench Press", "muscle_group": "Chest", "weight_kg": 60.0, "reps": 8, "rpe": 8.0},
                {"exercise_name": "Barbell Bench Press", "muscle_group": "Chest", "weight_kg": 60.0, "reps": 8, "rpe": 8.5},
            ],
        },
    )
    assert done.status_code == 200, done.text

    fas_after = client.get("/api/v1/analytics/athlete-score", headers=_auth_header(tok)).json()
    assert fas_after["workouts_90d"] == 1
    assert fas_after["prs_tracked"] == 1
    assert fas_after["athlete_score"] > 0
    assert fas_after["athlete_tier"] in {"Rookie", "Challenger", "Contender", "Apex Athlete"}
    pillars_after = {p["id"]: p["score"] for p in fas_after["pillars"]}
    assert pillars_after["consistency"] > 0
    assert pillars_after["strength"] > 0
    assert pillars_after["form"] == 100
    assert fas_after["weekly_digest"]["workouts_completed_7d"] == 1
    assert fas_after["weekly_digest"]["minutes_trained_7d"] == 42
    assert fas_after["weekly_digest"]["total_volume_kg_7d"] == 960.0
    assert fas_after["weekly_digest"]["prs_earned_7d"] == 1

    # Also embedded on /api/v1/dashboard without breaking existing payload
    dash = client.get("/api/v1/dashboard", headers=_auth_header(tok)).json()
    assert dash["athlete_score_summary"]["athlete_score"] == fas_after["athlete_score"]


def test_phase2_private_invite_only_registration_oauth_and_bruteforce(client: TestClient):
    import datetime as dt
    from app.database import SessionLocal
    from app.engines.invitations import hash_invite_code, reset_rate_limits
    from app.models import BetaInvitation

    reset_rate_limits()
    ptok = _demo_token(client, "demo-creator")

    # Non-admin user cannot create or list invitations
    reg_open = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"open_user_{uuid.uuid4().hex[:6]}@fithub.in",
            "password": "Password123!",
            "full_name": "Open Tester",
        },
    )
    assert reg_open.status_code == 201
    member_tok = reg_open.json()["access_token"]
    assert client.get("/api/v1/admin/invitations", headers=_auth_header(member_tok)).status_code == 403
    assert client.post("/api/v1/admin/invitations", headers=_auth_header(member_tok), json={}).status_code == 403

    # Admin creates hashed single-use invites
    inv1_res = client.post(
        "/api/v1/admin/invitations",
        headers=_auth_header(ptok),
        json={"invited_email": "beta1@fithub.in", "note": "Tester 1", "expires_in_days": 7},
    )
    assert inv1_res.status_code == 201
    inv1 = inv1_res.json()["invitation"]
    code1 = inv1["invite_code"]
    assert code1.startswith("FH-")

    inv2 = client.post(
        "/api/v1/admin/invitations",
        headers=_auth_header(ptok),
        json={"note": "Expired test invite", "expires_in_days": 7},
    ).json()["invitation"]
    code2 = inv2["invite_code"]

    inv3 = client.post(
        "/api/v1/admin/invitations",
        headers=_auth_header(ptok),
        json={"note": "Revoked test invite", "expires_in_days": 7},
    ).json()["invitation"]
    code3 = inv3["invite_code"]
    assert client.post(f"/api/v1/admin/invitations/{inv3['id']}/revoke", headers=_auth_header(ptok)).status_code == 200

    # Force inv2 expired in DB and verify DB stores SHA-256 hash rather than plaintext code
    with SessionLocal() as db:
        row1 = db.query(BetaInvitation).filter(BetaInvitation.id == inv1["id"]).first()
        assert row1 is not None
        assert row1.code_hash == hash_invite_code(code1)
        assert code1 not in row1.code_hash
        row2 = db.query(BetaInvitation).filter(BetaInvitation.id == inv2["id"]).first()
        assert row2 is not None
        row2.expires_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(hours=1)
        db.commit()

    # Enable invite-only mode and Google test verifier
    prev_invite = os.environ.get("FITHUB_PRIVATE_INVITE_ONLY")
    prev_gid = os.environ.get("FITHUB_GOOGLE_CLIENT_IDS")
    os.environ["FITHUB_PRIVATE_INVITE_ONLY"] = "true"
    os.environ["FITHUB_GOOGLE_CLIENT_IDS"] = "test-google-client-id"
    get_settings.cache_clear()
    try:
        health_res = client.get("/api/v1/health").json()
        assert health_res["private_invite_only"] is True
        assert health_res["payments_enabled"] is False

        # Missing / wrong / mismatched / expired / revoked invites are all rejected
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "noinv@fithub.in", "password": "Password123!", "full_name": "No Inv"},
        ).status_code == 403
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "wrong@fithub.in", "password": "Password123!", "full_name": "Wrong Inv", "invite_code": "FH-BAD0-0000-0000"},
        ).status_code == 403
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "other@fithub.in", "password": "Password123!", "full_name": "Mismatch Inv", "invite_code": code1},
        ).status_code == 403
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "expired@fithub.in", "password": "Password123!", "full_name": "Expired Inv", "invite_code": code2},
        ).status_code == 403
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "revoked@fithub.in", "password": "Password123!", "full_name": "Revoked Inv", "invite_code": code3},
        ).status_code == 403

        # Valid invite registers cleanly and is single-use
        ok_reg = client.post(
            "/api/v1/auth/register",
            json={"email": "beta1@fithub.in", "password": "Password123!", "full_name": "Beta One", "invite_code": code1},
        )
        assert ok_reg.status_code == 201
        assert client.post(
            "/api/v1/auth/register",
            json={"email": "beta1_again@fithub.in", "password": "Password123!", "full_name": "Reuse Try", "invite_code": code1},
        ).status_code == 403

        # Existing accounts continue to log in without an invitation
        existing_login = client.post(
            "/api/v1/auth/login",
            json={"email": "beta1@fithub.in", "password": "Password123!"},
        )
        assert existing_login.status_code == 200

        # Admin list never echoes plaintext secret
        listed = client.get("/api/v1/admin/invitations", headers=_auth_header(ptok)).json()["invitations"]
        assert all("invite_code" not in item for item in listed)

        # Brute-force protection triggers 429 on repeated invalid attempts
        bf_email = f"bf_{uuid.uuid4().hex[:6]}@fithub.in"
        statuses = [
            client.post(
                "/api/v1/auth/register",
                json={"email": bf_email, "password": "Password123!", "full_name": "Brute Force", "invite_code": "FH-0000-0000-0000"},
            ).status_code
            for _ in range(9)
        ]
        assert 429 in statuses

        # OAuth new-user onboarding must also respect invite_code while existing OAuth user bypasses invite check
        from app.engines.oauth import VerifiedOAuthClaims

        with pytest.MonkeyPatch.context() as mp:
            oauth_inv = client.post(
                "/api/v1/admin/invitations",
                headers=_auth_header(ptok),
                json={"invited_email": "oauthbeta@fithub.in", "note": "OAuth tester"},
            ).json()["invitation"]["invite_code"]

            mp.setattr(
                "app.main.verify_oauth_credentials",
                lambda **kwargs: VerifiedOAuthClaims(
                    provider="google",
                    subject="sub-oauth-beta-1",
                    email="oauthbeta@fithub.in",
                    email_verified=True,
                    full_name="OAuth Beta",
                ),
            )
            no_oauth_inv = client.post(
                "/api/v1/auth/oauth/login",
                json={"provider": "google", "id_token": "tok"},
            )
            assert no_oauth_inv.status_code == 403

            with_oauth_inv = client.post(
                "/api/v1/auth/oauth/login",
                json={"provider": "google", "id_token": "tok", "invite_code": oauth_inv},
            )
            assert with_oauth_inv.status_code == 200
            assert with_oauth_inv.json()["is_new_user"] is True

            # Re-login of same existing user succeeds without invite code
            relogin_oauth = client.post(
                "/api/v1/auth/oauth/login",
                json={"provider": "google", "id_token": "tok"},
            )
            assert relogin_oauth.status_code == 200
            assert relogin_oauth.json()["is_new_user"] is False
    finally:
        reset_rate_limits()
        for k, v in (("FITHUB_PRIVATE_INVITE_ONLY", prev_invite), ("FITHUB_GOOGLE_CLIENT_IDS", prev_gid)):
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        get_settings.cache_clear()


def test_phase2_gym_pass_security_https_guard_and_alembic_upgrade(client: TestClient):
    import datetime as dt
    import subprocess
    from app.database import SessionLocal
    from app.engines.invitations import reset_rate_limits
    from app.models import GymMemberPass

    reset_rate_limits()
    ptok = _demo_token(client, "demo-creator")

    # Outside demo mode, seeded/predictable codes cannot be redeemed
    u1_tok = client.post(
        "/api/v1/auth/register",
        json={"email": f"gsec1_{uuid.uuid4().hex[:6]}@fithub.in", "password": "Password123!", "full_name": "GSec 1"},
    ).json()["access_token"]
    u2_tok = client.post(
        "/api/v1/auth/register",
        json={"email": f"gsec2_{uuid.uuid4().hex[:6]}@fithub.in", "password": "Password123!", "full_name": "GSec 2"},
    ).json()["access_token"]

    for predictable in ("IRON-VIP01", "ZENITH-PRO100", "IRONPULSE-DESK"):
        assert client.post("/api/v1/gym/member/redeem", headers=_auth_header(u1_tok), json={"pass_code": predictable}).status_code == 403

    # Admin-approved deal allows admin-created expiring single-use pass and revocation
    deal = client.post(
        "/api/v1/admin/gym-deals",
        headers=_auth_header(ptok),
        json={
            "gym_name": "Phase2 Pass Gym",
            "partner_code": f"P2GYM{uuid.uuid4().hex[:4].upper()}",
            "owner_name": "P2 Owner",
            "owner_email": f"p2owner_{uuid.uuid4().hex[:5]}@gym.in",
            "seat_limit": 10,
            "payment_status": "admin_approved",
        },
    ).json()["deal"]

    pass_res = client.post(
        f"/api/v1/admin/gym-deals/{deal['id']}/passes",
        headers=_auth_header(ptok),
        json={"max_uses": 1, "batch_label": "Single Use Beta", "expires_in_days": 14},
    )
    assert pass_res.status_code == 201
    p_obj = pass_res.json()["pass"]
    assert p_obj["expires_at"] is not None

    # Non-admin cannot issue or revoke admin passes
    assert client.post(
        f"/api/v1/admin/gym-deals/{deal['id']}/passes",
        headers=_auth_header(u1_tok),
        json={"max_uses": 1},
    ).status_code == 403

    # Expired pass rejected
    exp_pass = client.post(
        f"/api/v1/admin/gym-deals/{deal['id']}/passes",
        headers=_auth_header(ptok),
        json={"max_uses": 5, "batch_label": "Will Expire"},
    ).json()["pass"]
    with SessionLocal() as db:
        row = db.query(GymMemberPass).filter(GymMemberPass.id == exp_pass["id"]).first()
        row.expires_at = dt.datetime.now(dt.timezone.utc) - dt.timedelta(minutes=5)
        db.commit()
    assert client.post("/api/v1/gym/member/redeem", headers=_auth_header(u1_tok), json={"pass_code": exp_pass["pass_code"]}).status_code == 400

    # Revoked pass rejected
    rev_pass = client.post(
        f"/api/v1/admin/gym-deals/{deal['id']}/passes",
        headers=_auth_header(ptok),
        json={"max_uses": 5, "batch_label": "Will Revoke"},
    ).json()["pass"]
    assert client.post(f"/api/v1/admin/gym-passes/{rev_pass['id']}/revoke", headers=_auth_header(ptok)).status_code == 200
    assert client.post("/api/v1/gym/member/redeem", headers=_auth_header(u1_tok), json={"pass_code": rev_pass["pass_code"]}).status_code == 400

    # Single-use pass succeeds once and rejects second user
    assert client.post("/api/v1/gym/member/redeem", headers=_auth_header(u1_tok), json={"pass_code": p_obj["pass_code"]}).status_code == 200
    assert client.post("/api/v1/gym/member/redeem", headers=_auth_header(u2_tok), json={"pass_code": p_obj["pass_code"]}).status_code == 400

    # Production Settings checks: reject placeholder postgres credentials & weak secrets
    with pytest.raises(ValueError):
        Settings(
            app_env="production",
            database_url="postgresql+psycopg2://fithub:change-me-strong-password@postgres:5432/fithub",
            jwt_secret="X9kP2mQ7vR4nL8wZ3jB6cN1yT5fH0sD",
            allow_demo_profiles=False,
        )

    # FITHUB_REQUIRE_HTTPS blocks plain HTTP API calls while permitting forwarded HTTPS
    prev_https = os.environ.get("FITHUB_REQUIRE_HTTPS")
    os.environ["FITHUB_REQUIRE_HTTPS"] = "true"
    get_settings.cache_clear()
    try:
        assert client.get("/api/v1/subscriptions/plans", headers=_auth_header(u1_tok)).status_code == 403
        assert client.get("/api/v1/subscriptions/plans", headers={**_auth_header(u1_tok), "x-forwarded-proto": "https"}).status_code == 200
    finally:
        if prev_https is None:
            os.environ.pop("FITHUB_REQUIRE_HTTPS", None)
        else:
            os.environ["FITHUB_REQUIRE_HTTPS"] = prev_https
        get_settings.cache_clear()

    # Alembic revision 2 upgrade head against fresh disposable SQLite database
    mig_fd, mig_db = tempfile.mkstemp(prefix="fithub_alembic_", suffix=".db")
    os.close(mig_fd)
    try:
        env = dict(os.environ)
        env["FITHUB_DATABASE_URL"] = f"sqlite:///{mig_db}"
        res = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=_BACKEND_DIR,
            env=env,
            capture_output=True,
            text=True,
            check=False,
        )
        assert res.returncode == 0, res.stderr
    finally:
        try:
            os.remove(mig_db)
        except OSError:
            pass
