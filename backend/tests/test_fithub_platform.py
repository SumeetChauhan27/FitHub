from __future__ import annotations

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

from app.config import Settings, get_settings
from app.main import app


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

    # Upgrade to Pro unlocks unlimited coach + routines immediately
    up = client.post("/api/v1/subscriptions/switch", headers=_auth_header(tok), json={"plan_id": "plan-pro-monthly"})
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

    # Heavy weight generator vs Yoga generator + Muscle & Motion kinesiology fields
    hw = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"section": "heavy_weight"}).json()
    yg = client.post("/api/v1/workouts/generate", headers=_auth_header(tok), json={"section": "yoga"}).json()
    assert all(ex["section"] == "heavy_weight" for ex in hw["exercises"])
    assert all(ex["section"] == "yoga" for ex in yg["exercises"])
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
    assert st0.json()["gateway_mode"] == "sandbox_autopay"
    assert st0.json()["mandates"] == []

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

    no_consent = client.post(
        "/api/v1/payments/checkout/verify",
        headers=_auth_header(tok),
        json={
            "plan_id": "plan-pro-monthly",
            "order_id": om["order_id"],
            "payment_id": "pay_noconsent",
            "payment_method": "upi_autopay",
            "payer_handle": "harshad@okaxis",
            "auto_debit_consent": False,
        },
    )
    assert no_consent.status_code == 400

    ver_m = client.post(
        "/api/v1/payments/checkout/verify",
        headers=_auth_header(tok),
        json={
            "plan_id": "plan-pro-monthly",
            "order_id": om["order_id"],
            "payment_id": "pay_mo_01",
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

    ver_y = client.post(
        "/api/v1/payments/checkout/verify",
        headers=_auth_header(tok),
        json={
            "plan_id": "plan-pro-annual",
            "order_id": oy["order_id"],
            "payment_id": "pay_yr_01",
            "payment_method": "card_emandate",
            "payer_handle": "visa-4242",
            "auto_debit_consent": True,
        },
    )
    assert ver_y.status_code == 200
    vy = ver_y.json()
    assert vy["amount_debited_inr"] == 1099
    assert vy["net_to_merchant_inr"] == 1077.02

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

    # 3. Platform Owner customizes deal pricing to a flat bulk rate (2500 with 10% off = 2250)
    patched = client.patch(
        f"/api/v1/admin/gym-deals/{gym_id}",
        headers=_auth_header(ptok),
        json={
            "pricing_model": "flat_bundle",
            "custom_deal_price_inr": 2500,
            "discount_pct": 10,
            "offer_title": "Custom Titan Flat Deal",
        },
    )
    assert patched.status_code == 200
    assert patched.json()["deal"]["final_deal_price_inr"] == 2250
    assert patched.json()["deal"]["net_to_merchant_inr"] == 2205.0

    # 4. Gym Owner settles bulk deal auto-debit and issues pass + direct email seat
    pay_b2b = client.post(
        f"/api/v1/gym/owner/pay-deal?gym_id={gym_id}",
        headers=_auth_header(otok),
        json={"payment_method": "upi_autopay", "payer_handle": "karan@okhdfc", "auto_debit_consent": True},
    )
    assert pay_b2b.status_code == 200
    assert pay_b2b.json()["amount_debited_inr"] == 2250
    assert pay_b2b.json()["net_to_merchant_inr"] == 2205.0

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



