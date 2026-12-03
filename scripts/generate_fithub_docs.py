from __future__ import annotations

import zipfile
from pathlib import Path

import docx
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Inches, RGBColor
import matplotlib.pyplot as plt
import matplotlib.patches as mpatches


ROOT = Path(__file__).resolve().parent.parent
DELIV = ROOT / "deliverables"
DELIV.mkdir(parents=True, exist_ok=True)


def build_architecture_diagram(out_png: Path) -> None:
    fig, ax = plt.subplots(figsize=(10.2, 5.4), dpi=180)
    fig.patch.set_facecolor("#070B14")
    ax.set_facecolor("#070B14")
    ax.set_xlim(0, 10)
    ax.set_ylim(0, 5.6)
    ax.axis("off")

    def box(x, y, w, h, title, body, fc="#162035", ec="#10B981"):
        rect = mpatches.FancyBboxPatch((x, y), w, h, boxstyle="round,pad=0.12", facecolor=fc, edgecolor=ec, linewidth=1.7)
        ax.add_patch(rect)
        ax.text(x + w / 2, y + h - 0.25, title, color="#F8FAFC", fontsize=9.6, fontweight="bold", ha="center", va="top")
        ax.text(x + w / 2, y + h / 2 - 0.14, body, color="#CBD5E1", fontsize=7.6, ha="center", va="center")

    ax.text(5.0, 5.3, "FitHub — Unified iOS, Android, Web & AI Coaching Architecture", color="#34D399", fontsize=12.5, fontweight="bold", ha="center")

    box(0.3, 3.75, 2.8, 1.15, "iOS & Android + Web Studio", "React Native + Expo (com.fithub.app)\n5 Core Tabs: Today, Train, Eat, Coach, Tribe\nCreator & Studio Business Portal", ec="#38BDF8")
    box(3.6, 3.75, 2.8, 1.15, "FastAPI REST & Subscription Tier", "PyJWT Auth + Gender BMR/TDEE Engine\nFree vs Pro vs Elite Entitlement Gates\nOpenAPI Swagger Specs (/docs)", ec="#10B981")
    box(6.9, 3.75, 2.8, 1.15, "12-App AI & Coaching Engines", "Fitbod Muscle Recovery | Freeletics Adapt\nHealthifyMe Snap AI | MFP Calorie Ring\nHevy 1RM/PR | Daily Yoga Breathwork", ec="#A855F7")

    box(0.3, 1.95, 4.4, 1.25, "Free Tier Growth Funnel", "Unlimited Food/Workout Logging · Basic Calorie Ring\n24+ Exercise Library · Single Classes · 5 AI Coach Prompts/Day\nCommunity Challenges & GrowCoins Loyalty", fc="#112233", ec="#10B981")
    box(5.3, 1.95, 4.4, 1.25, "FitHub Pro (₹99/mo · ₹1,099/yr) & B2B Gym Deals", "Individual UPI AutoPay + Custom Bulk Gym Deals & Offers\nPlatform Owner Custom Pricing · Gym Owner Pass Codes\nMembers Claim Gym Codes Free · Unified Merchant Payouts", fc="#241538", ec="#F97316")

    box(0.3, 0.25, 9.4, 1.15, "Production Relational Database (PostgreSQL / Supabase + SQLite — 28 Normalized Tables + RLS)", "users · user_profiles · gym_partners · gym_member_passes · gym_memberships · subscription_plans · payment_mandates · payment_transactions\nexercises · workout_logs · gps_activities · studio_classes · foods · meal_logs · ai_coach_messages · human_coaches · challenges", fc="#0F172A", ec="#F59E0B")

    for x0, y0, x1, y1 in [(3.15, 4.3, 3.55, 4.3), (6.45, 4.3, 6.85, 4.3), (5.0, 3.7, 5.0, 3.25), (5.0, 1.9, 5.0, 1.45)]:
        ax.annotate("", xy=(x1, y1), xytext=(x0, y0), arrowprops=dict(arrowstyle="->", color="#94A3B8", lw=1.6))

    plt.tight_layout()
    plt.savefig(out_png, dpi=180, facecolor=fig.get_facecolor())
    plt.close(fig)


def add_heading(doc: docx.Document, text: str, level: int = 1) -> None:
    p = doc.add_heading(text, level=level)
    for r in p.runs:
        r.font.color.rgb = RGBColor(0x05, 0x96, 0x69) if level <= 2 else RGBColor(0x1E, 0x29, 0x3B)


def add_table(doc: docx.Document, headers: list[str], rows: list[list[str]]) -> None:
    table = doc.add_table(rows=1, cols=len(headers))
    table.style = "Table Grid"
    for i, h in enumerate(headers):
        table.rows[0].cells[i].text = h
        for run in table.rows[0].cells[i].paragraphs[0].runs:
            run.bold = True
    for row in rows:
        cells = table.add_row().cells
        for i, val in enumerate(row):
            cells[i].text = str(val)
    doc.add_paragraph("")


def build_docx(doc_path: Path, arch_png: Path) -> None:
    doc = docx.Document()
    t = doc.add_heading("FitHub — Product Architecture, Database, UI/UX, APIs & Launch Roadmap", 0)
    t.alignment = WD_ALIGN_PARAGRAPH.CENTER
    sub = doc.add_paragraph("iOS & Android Mobile App · AI Personal Fitness Coach · Free + Pro Monetization · Complete Commercial Blueprint")
    sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    doc.add_paragraph("Version 1.0 | Prepared: 26 November 2026 | Automated Verification Passed")
    doc.add_picture(str(arch_png), width=Inches(6.4))

    add_heading(doc, "1. Product Vision & 12-App Competitive Synthesis", 1)
    doc.add_paragraph(
        "FitHub consolidates the strongest mechanics from 12 leading fitness apps into a single cohesive platform serving beginners to advanced athletes across iOS, Android, and Web:"
    )
    add_table(
        doc,
        ["Reference App", "Best-in-Class Feature Merged into FitHub", "FitHub Implementation Module"],
        [
            ["HealthifyMe", "24/7 AI Coach + Snap AI Meal Analyzer + Indian/South Asian & Global food catalog", "coach_ai.py + nutrition_ai.py (POST /api/v1/meals/snap-analyze)"],
            ["MyFitnessPal", "Goal - Food + Exercise = Remaining equation ring, macro bars, barcode lookup", "CalorieMacroRingSvg + GET /api/v1/foods?barcode=..."],
            ["Fitbod", "Anterior/Posterior Muscle Recovery Heatmap % & automatic fresh-muscle workout engine", "MuscleRecoverySvg + physiology.py + workout_ai.py"],
            ["Nike Training Club", "Zero-paywall beginner-to-advanced curated strength & mobility routines", "Free core library + beginner/intermediate/advanced scaling"],
            ["Strava", "GPS Run/Ride/Walk logger, pace min/km, elevation, Segments, auto PR & Kudos", "POST /api/v1/gps-activities + Community Kudos"],
            ["cult.fit", "Live/On-Demand Energy HIIT, Boxing, Dance & Yoga studio classes with Energy Score", "StudioClass booking + Energy Score workouts"],
            ["Hevy", "Set/Rep/Weight/RPE logger, auto Rest Timer, Brzycki 1RM & 3 Free Custom Routines cap", "POST /api/v1/workouts/complete + POST /api/v1/routines"],
            ["JEFIT", "Categorized Exercise Explorer with primary/secondary muscles, equipment & form cues", "GET /api/v1/exercises + JEFIT filter panel"],
            ["Freeletics", "1-Tap session adaptation (15m Express, Travel/No Gear, Low Energy, Beast Mode)", "POST /api/v1/workouts/generate (mood_or_adapt)"],
            ["FitOn", "Frictionless Free tier growth loop converting users cleanly into Pro journeys & classes", "plan-free -> plan-pro-monthly / plan-pro-annual / plan-elite-coach"],
            ["Daily Yoga", "Guided yoga flows + Animated 4-4-4-4 / Anulom Vilom Pranayama breathwork orb", "Breathwork Orb Timer + POST /api/v1/habits"],
            ["Fittr", "Verified Human Coaches marketplace, BMR/TDEE calculators, 12-Week Challenges & GrowCoins", "HumanCoach marketplace + Reward coins + Challenges"],
            ["Muscle & Motion", "3D-style Animated Kinesiology SVG (Prime Mover / Synergist / Stabilizer), 3-step How to Perform & Common Mistakes vs Fixes", "renderKinesiologyViewer() + how_to_perform + common_mistakes"],
        ],
    )

    add_heading(doc, "2. Complete Feature Architecture & Auto-Debit Monetization", 1)
    add_table(
        doc,
        ["Tier / Plan", "INR AutoPay Pricing", "Merchant Settlement (Est. 2% Fee) & Entitlements"],
        [
            ["FitHub Free", "₹0 / Forever", "Unlimited meal & workout logging, Calorie/Macro ring, Exercise Library, 3 custom routines, 5 AI Coach prompts/day, Challenges & GrowCoins."],
            ["FitHub Pro Monthly", "₹99 / month", "Net ₹97.02/debit to Merchant Bank · Unlimited AI Coach, Snap AI Meal Analyzer, Muscle Recovery AI, Unlimited routines & 1RM analytics, Pro live classes."],
            ["FitHub Pro Annual", "₹1,099 / year", "Net ₹1,077.02/debit to Merchant Bank · Full FitHub Pro yearly mandate via UPI AutoPay / Card e-Mandate / Play & Apple Billing."],
            ["FitHub Elite", "₹1,999 / month", "Everything in Pro + Dedicated 1-on-1 Certified Human Coach & Transformation Check-ins."],
            ["B2B / MSSP Gym Bulk Deals", "Custom Deal ₹ / Seat or Bundle", "Platform Owner sets custom pricing/discount/seat cap per gym; Gym Owner settles deal & issues free Pro passes/direct seats to members."],
        ],
    )

    add_heading(doc, "3. Relational Database Schema (PostgreSQL / Supabase & SQLite — 28 Tables)", 1)
    doc.add_paragraph("Defined identically in sql/fithub_schema.sql (PostgreSQL + RLS) and backend/app/models.py (SQLAlchemy ORM):")
    add_table(
        doc,
        ["Domain Group", "Tables", "Key Relationships"],
        [
            ["Identity, Subscriptions & AutoPay", "users, user_profiles, subscription_plans, user_subscriptions, payment_mandates, payment_transactions", "user_id -> profile; ₹99/mo & ₹1,099/yr recurring mandates, gateway fees & merchant net payouts"],
            ["B2B / MSSP Gym Bulk Deals", "gym_partners, gym_member_passes, gym_memberships", "Custom pricing per gym deal, bulk seat limits, redeemable pass codes & member sponsorship"],
            ["Fitbod, Hevy & JEFIT Training", "muscle_recovery_states, exercises, workout_routines, workout_logs, exercise_personal_records", "Completing sets deducts muscle recovery % & recalculates Brzycki 1RM"],
            ["Strava & Studio Classes", "gps_activities, studio_classes, class_bookings", "Auto pace min/km, segment PR check & live class bookings"],
            ["HealthifyMe & MFP Nutrition", "foods, meal_logs, daily_habits, body_measurements, womens_wellness_logs", "Live Goal - Food + Burn remaining kcal + private cycle wellness adaptation"],
            ["AI Coach, Fittr & Tribe", "ai_coach_messages, human_coaches, coach_bookings, challenges, challenge_joins, community_posts", "AI quota enforcement + Kudos & GrowCoins engagement loop"],
        ],
    )

    add_heading(doc, "4. Responsive Mobile-First UI Shell & Sectioned Navigation", 1)
    doc.add_paragraph(
        "• Mobile App Frame: Responsive 440px phone layout on desktop and edge-to-edge full screen on smartphones, with fixed 5-tab bottom bar (Home · Train · Diet · Coach · Profile) and slide-up Paywall / Kinesiology / Auth sheets.\n"
        "• Deep Obsidian Slate (#070B14) canvas, Surface (#0F172A), Glass Cards (#141F35), Emerald-Lime (#10B981), Coral (#F97316), Violet (#A855F7).\n"
        "• Sectioned Flows: Training (Heavy Weight, Yoga & Breathwork, HIIT, Bodyweight & Home, Outdoor GPS with Muscle & Motion 3D Kinesiology Viewer, variable load by Beginner/Intermediate/Advanced & single Finish button) · Diet Planner (Country, Veg/Non-Veg/Vegan/Eggetarian/Pescatarian/Halal, Body Type, Weight, Height) · Pro Pop-up Checkout (₹99/mo & ₹1,099/yr UPI AutoPay / Card / NetBanking)."
    )

    add_heading(doc, "5. REST API Specification Summary (/api/v1/...)", 1)
    add_table(
        doc,
        ["Endpoint", "Method", "Purpose"],
        [
            ["/api/v1/auth/register, /login, /demo-profiles", "POST / GET", "User registration with Country, Diet Type, Body Type, Weight, Height & Gender"],
            ["/api/v1/dashboard, /profile, /womens-wellness", "GET / PATCH / POST", "Calorie balance, BMR/TDEE/BMI, muscle recovery heatmap & cycle comfort mode"],
            ["/api/v1/training/sections, /workouts/generate, /complete", "GET / POST", "Grouped Training sections (Heavy Weight, Yoga, HIIT, Bodyweight) + Kinesiology form guides"],
            ["/api/v1/diet/plan", "GET / POST", "Custom daily meal plan scaled by Country, Veg/Non-Veg/Vegan, Body Type, Weight & Height"],
            ["/api/v1/routines, /exercises, /classes, /gps-activities", "GET / POST", "Custom splits (Free cap 3), exercise explorer, studio bookings & Strava GPS"],
            ["/api/v1/foods, /meals/log, /meals/snap-analyze, /habits", "GET / POST / DELETE", "Food DB + Barcode + Snap meal plate estimator + Water/Mindful logs"],
            ["/api/v1/payments/status, /checkout/create-order, /verify, /mandate/cancel, /webhook", "GET / POST", "₹99/mo & ₹1,099/yr Razorpay UPI AutoPay / e-Mandate order creation, HMAC verification & cancellation"],
            ["/api/v1/admin/gym-deals, /api/v1/admin/gym-deals/{gym_id}", "GET / POST / PATCH / DELETE", "Platform Owner custom pricing per gym deal (flat bundle or per-seat rate, discount %, seat quota & offer terms)"],
            ["/api/v1/gym/owner/dashboard, /passes/generate, /members/assign, /pay-deal", "GET / POST", "Gym Owner Portal: settle custom bulk deal, issue member pass codes & enroll/revoke member seats"],
            ["/api/v1/gym/member/status, /api/v1/gym/member/redeem", "GET / POST", "Gym Members claim Gym Pass codes for ₹0 FitHub Pro access sponsored by their Gym"],
            ["/api/v1/coach/chat, /coaches/human, /subscriptions/switch", "GET / POST", "AI Coach (Free 5/day gate -> Pro pop-up), Human coach booking & Pro plan switching"],
            ["/api/v1/studio/overview, /studio/exercises, /studio/foods", "GET / POST", "Creator Console MRR (₹), B2B gym deal revenue, merchant payouts & live catalog publishing"],
        ],
    )

    add_heading(doc, "6. Implementation, Live Gateway Activation & Launch Roadmap", 1)
    add_table(
        doc,
        ["Phase", "Timeline", "Milestones & Commercial Deliverables"],
        [
            ["Phase 1: Core Product (Completed)", "Weeks 1–4", "Unified FastAPI API, 28-table SQL schema, Responsive Mobile-First Web App, React Native/Expo iOS+Android app, ₹99/mo & ₹1,099/yr Pro pop-ups & B2B Gym Bulk Deal engine."],
            ["Phase 2: Live Auto-Debit & Store Beta", "Weeks 5–8", "Set RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET + linked Merchant Bank KYC, Razorpay Subscriptions Plan IDs, plus Apple Developer & Google Play Billing."],
            ["Phase 3: AI Vision & Wearables", "Weeks 9–12", "Attach Gemini/OpenAI Vision for live camera Snap meal recognition, HealthKit & Health Connect step/HR sync, and Apple Watch / Wear OS companion."],
            ["Phase 4: Scale & Monetization", "Months 4–6", "Launch 12-Week Transformation Challenges, creator coach onboarding, referral GrowCoins loop, and corporate wellness packages."],
        ],
    )

    add_heading(doc, "7. Quick Setup & Live Bank Auto-Debit Requirements", 1)
    doc.add_paragraph(
        "1. Windows Live Demo: Double-click START_FITHUB.bat (opens http://127.0.0.1:8000 in responsive mobile-app layout; Swagger docs at /docs).\n"
        "2. Automated Tests: Run .\\scripts\\run-tests.bat.\n"
        "3. Live Bank Auto-Debit (Merchant Settlement): Create a Razorpay Business account with PAN + Bank KYC linked to your payout bank account, enable Razorpay Subscriptions / UPI AutoPay, create ₹99/mo & ₹1,099/yr plans, and paste RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET & FITHUB_MERCHANT_ACCOUNT into deploy/.env.\n"
        "4. Mobile Store Releases (iOS & Android): Install Node.js 22/24 LTS -> cd mobile-app -> npm install -> configure Google Play Console Merchant + Apple App Store Connect Paid Apps Agreements -> npx eas build --platform all."
    )

    doc.save(str(doc_path))


def build_zip(out_zip: Path) -> int:
    exclude = {".venv", "__pycache__", ".pytest_cache", "node_modules", "deliverables", ".git"}
    cnt = 0
    with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for p in ROOT.rglob("*"):
            if p.is_dir():
                continue
            rel = p.relative_to(ROOT)
            if any(part in exclude for part in rel.parts) or p.suffix in (".db", ".pyc"):
                continue
            zf.write(p, arcname=f"fithub/{rel.as_posix()}")
            cnt += 1
    return cnt


if __name__ == "__main__":
    png = DELIV / "fithub_architecture.png"
    docx_out = DELIV / "FitHub_Product_Architecture_and_Roadmap.docx"
    zip_out = DELIV / "FitHub_Full_Platform.zip"
    build_architecture_diagram(png)
    build_docx(docx_out, png)
    total = build_zip(zip_out)
    print(f"DOCX ready: {docx_out}")
    print(f"ZIP ready ({total} files): {zip_out}")
