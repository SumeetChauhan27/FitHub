# FitHub — Master Product Requirements Document (PRD)

> **Document Status:** Master Single Source of Truth (Documentation & Research Deliverable Only)
>
> **Target File Path:** `context/FITHUB_MASTER_PRD.md`
>
> **Repository:** `https://github.com/SumeetChauhan27/FitHub` (`test` baseline reconciled at commit `a452290`; `main` untouched at `70e3768`)
>
> **Research & Reconciliation Date:** December 12, 2026 (original Freeletics research: December 11, 2026)
>
> **Product Benchmark:** Freeletics (Training & Nutrition ecosystem) — adapted into an original, unified, India-first FitHub product

## Evidence Status Legend

Every requirement, codebase statement, and competitive finding in this PRD uses the following evidence tags consistently:

| Label | Definition |
| ----- | ----- |
| **`VERIFIED`** | Confirmed directly in FitHub repository source files, automated tests, or official Freeletics public documentation (`freeletics.com` / `help.freeletics.com`). |
| **`PARTIAL`** | Code, schema, or UI exists in the repository, but end-to-end integration, credentials, migrations, or physical device QA is incomplete. |
| **`PLANNED`** | Documented in FitHub roadmap/context files (`FITHUB_PROJECT_RECOMMENDATIONS.md`, `STAGE0_BASELINE_AND_BACKLOG.md`) and not yet implemented in code. |
| **`PROPOSED`** | Newly recommended capability derived from Freeletics UX benchmarking or India-first product analysis; requires implementation or Product Owner approval. |
| **`BLOCKED`** | Cannot proceed to production without an external credential, vendor choice, legal/policy check, or Product Owner decision. |
| **`UNKNOWN`** | Insufficient public evidence (e.g., proprietary Freeletics ML internals, unverified India store pricing, or uninspected files not present in workspace). |

## 1. Executive Summary

**FitHub** is a commercial, mobile-first, AI-assisted fitness and nutrition platform built initially for **Android (APK-first distribution)** and the **Indian market**, with future expansion to Google Play, iOS, wearables, and broader international markets (`VERIFIED` in `context/FITHUB_PROJECT_RECOMMENDATIONS.md`).

### 1.1 Strategic Purpose of This PRD

1. **Consolidate Reality:** Unify all verified repository code (`backend/`, `mobile-app/`, `sql/`, `deploy/`, `scripts/`), existing roadmap documents (`FITHUB_PROJECT_RECOMMENDATIONS.md`, `STAGE0_BASELINE_AND_BACKLOG.md`, `CODEBASE_AUDIT_AND_ARCHITECTURE.md`), and prior architectural blueprints into one authoritative specification (`VERIFIED`).

2. **Adopt Freeletics-Grade UX Without Copying IP:** Benchmark Freeletics' world-class dark-mode athletic UI, structured workout flows (Dynamic Warmup → Working Intervals/Sets → Active Cooldown), "Adapt Session" flexibility, post-workout feedback loop, Daily Athlete Score (DAS) consistency visualization, and progressive Training Journeys (`VERIFIED` via `help.freeletics.com` & `freeletics.com`), while preserving FitHub's unified single-app advantage (combining Training + Indian/Global Nutrition + AI Coach + Habits + B2B Gym Passes in one app rather than splitting Training and Nutrition into separate apps).

3. **Prevent Agent Hallucination:** Provide strict anti-hallucination guardrails, exact repository file paths, verified `/api/v1/*` routes, actual SQLAlchemy model names, and clear separation between rule-based engines (`rules-wt-v1.0`, keyword `coach_ai.py`, dictionary `nutrition_ai.py`) and future LLM/ML systems (`VERIFIED`).

## 2. Product Vision

### 2.1 Long-Term Vision

> **"FitHub — Your everyday AI-powered fitness companion."** (`VERIFIED` working positioning in `context/FITHUB_PROJECT_RECOMMENDATIONS.md`, Section 1.4; non-clinical, non-medical).

FitHub aims to serve beginners taking their first fitness steps through intermediate and advanced gym/home athletes by combining:

* Structured, equipment-aware, feedback-adaptive training plans (starting with **Weight Training** in Alpha/MVP and expanding to Cardio, Isometric, HIIT, Flexibility & Mobility, and Bodyweight) (`VERIFIED` in `mobile-app/src/data/trainingCategories.ts` & `backend/app/engines/weight_planner.py`).

* Integrated Indian and international nutrition logging, macro/calorie estimation, meal planning, and photo-assisted meal estimation with mandatory user confirmation (`PARTIAL` in `backend/app/engines/nutrition_ai.py`).

* Context-aware AI coaching, weekly progress synthesis, habit tracking, 5-category verified badges, and a tamper-resistant 90-Day Consistency Challenge (`VERIFIED` / `PARTIAL` across `backend/app/engines/*`).

* Individual Freemium/Pro subscriptions via Razorpay (`PARTIAL`) alongside B2B Gym Partner bulk deals (`VERIFIED` in `backend/app/engines/gym_deals.py`).

### 2.2 Core Product Principles

1. **Useful Before Impressive:** Reliable workout logging and macro tracking take precedence over speculative AI features (`VERIFIED`).

2. **Trust Before Automation:** Users can inspect, edit, swap, or override AI-generated workouts, meals, and calorie estimates (`VERIFIED` in `weight_planner.py`; `PLANNED` for LLM nutrition).

3. **Safe for Beginners:** No body-shaming copy, no extreme calorie deficits, conservative beginner RPE caps, and immediate pain-flag substitution (`VERIFIED` in `weight_planner.py` & `badges.py`).

4. **India-First, Globally Extensible:** 250-country ISO-3166 selector, 21 grouped diet options (including Vegetarian, Eggetarian, Jain, Sattvic, Halal), Indian household units (roti, katori, bowl, gram), INR billing, and English/Hindi/Hinglish support (`VERIFIED` / `PLANNED`).

5. **Solo-Maintainable Modular Monolith:** FastAPI + SQLAlchemy + PostgreSQL/SQLite backend and Expo React Native TypeScript mobile client — no premature microservices (`VERIFIED`).

## 3. Business Objectives

| Objective ID | Business Objective | Success Metric / Target (`PROPOSED` unless noted) | Stage |
| ----- | ----- | ----- | ----- |
| **BO-01** | Eliminate P0 security, billing, and schema drift blockers before inviting external users. | 0 client-side Pro bypasses; fail-closed Razorpay signatures; Alembic migrations clean on PostgreSQL & SQLite (`VERIFIED` target in `STAGE0_BASELINE_AND_BACKLOG.md`). | Stage 0 |
| **BO-02** | Validate core daily fitness loop (Onboarding → Weight Training → Workout Log → Meal Log) with a private Android alpha cohort (20–50 invited users). | $\ge 70\%$ onboarding completion; $\ge 40\%$ Day-7 retention among alpha cohort (`PROPOSED` benchmark; cohort size 20–50 recommended in `FITHUB_PROJECT_RECOMMENDATIONS.md` §9.1). | Stage 1 |
| **BO-03** | Launch a dependable public Android MVP with verified authentication (Google + Phone OTP), real AI provider behind strict quotas, and live INR subscription settlement. | Crash-free sessions $\ge 99.0\%$; 100% server-verified payment entitlements; positive unit margin per Pro subscriber (`PROPOSED`). | Stage 2 |
| **BO-04** | Drive weekly retention and organic growth through streaks, 5-category badges, 90-Day Consistency Challenge, and community motivation. | $\ge 3$ logged workouts/week among active users; $\ge 25\%$ challenge enrollment (`PROPOSED`). | Stage 3 |
| **BO-05** | Expand training modalities (Bodyweight, HIIT, Cardio, Mobility, Isometric), Health Connect wearable sync, ML personalization (post-consent threshold), and iOS. | Unlock remaining 5 training categories; pass 100-user / 500-feedback ML gate (`VERIFIED` gate in `weight_planner.py`). | Stage 4 |

## 4. Target Users and Personas

FitHub targets a broad Indian fitness audience initially, validated via a focused private Android cohort (`VERIFIED` in `FITHUB_PROJECT_RECOMMENDATIONS.md` §1.2):

### Persona 1: Aarav — The Urban Beginner / Returning Lifter (Primary Alpha/MVP Persona)

* **Demographics:** 24–32, Bengaluru / Mumbai / Pune / Delhi NCR, mid-range Android phone (4–6 GB RAM), commutes on 4G/5G with occasional basement-gym dead zones.

* **Goals:** Fat Loss or Body Recomposition; wants a structured 3–4 day/week gym or dumbbell plan without hiring an expensive personal trainer.

* **Pain Points:** Overwhelmed by complex gym splits; unsure about Indian home-cooked meal macros (dal, roti, paneer, poha); quits after 2 weeks when workouts feel too hard or inflexible.

* **FitHub Value:** 11/12-step guided onboarding, beginner RPE-capped 7-day Weight Training plan (`rules-wt-v1.0`), "Adapt Session" when short on time or equipment, Indian food logging, and 90-Day Consistency Challenge.

### Persona 2: Priya — The Vegetarian / Cultural-Diet Fitness Seeker

* **Demographics:** 26–38, Ahmedabad / Jaipur / Chennai / Hyderabad, vegetarian or Jain/eggetarian household.

* **Goals:** Muscle Gain / Toning or General Fitness while hitting adequate protein on an Indian vegetarian diet.

* **Pain Points:** Western fitness apps suggest chicken/beef meals and lack Indian household portions (katori, chapati, idli, dosa).

* **FitHub Value:** 21-option diet taxonomy + separate allergen exclusions, Indian regional meal plans, and AI Coach meal suggestions tailored to vegetarian protein sources.

### Persona 3: Rohan — The Intermediate Gym Regular

* **Demographics:** 22–35, trains 4–6 days/week with full barbell/dumbbell/cable access.

* **Goals:** Strength & Hypertrophy, progressive overload tracking, Personal Records (1RM), and muscle recovery management.

* **Pain Points:** Wants fast set/rep/weight logging, rest timers, exercise swaps when a gym machine is occupied, and clear strength progression trends.

* **FitHub Value:** Set-level logging, Brzycki 1RM PR tracking (`physiology.py`), instant exercise substitution (`weight_planner.py`), and muscle recovery states (`MuscleRecoveryState`).

### Persona 4: Vikram — Local Gym Owner (B2B Partner Persona)

* **Demographics:** Owner/operator of an independent neighborhood gym in India (50–300 members).

* **Goals:** Differentiate his gym by offering digital workout tracking and Pro app access to members under a bulk deal.

* **FitHub Value:** Existing B2B Gym Deal & Member Pass redemption portal (`gym_deals.py`, `/api/v1/gym/owner/*`, `/api/v1/gym/member/redeem`) (`VERIFIED`).

## 5. Competitive Research — Freeletics

> **Research Methodology & Integrity Statement:** All Freeletics findings below were gathered on **December 11, 2026** exclusively from public official Freeletics web properties (`https://www.freeletics.com/`, `https://help.freeletics.com/hc/en-us/`) and public third-party UX/product comparisons (`coachconnect.fit`, `uxdesign.cc`). Proprietary backend algorithms, internal ML architectures, and unverified India-specific store prices are explicitly marked `UNKNOWN` or separated from verified facts.

### 5.1 Ecosystem Architecture (`VERIFIED`)

* **Two Separate Apps in Freeletics:** Freeletics separates **Freeletics Training** (`com.freeletics.lite` on Google Play; `id654810212` on Apple App Store) and **Freeletics Nutrition** into two distinct mobile applications that share a single Freeletics account login (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/115004739849-Freeletics-Nutrition-Explained`).

  * *FitHub Advantage:* FitHub unifies Training, Nutrition, Habits, and AI Coaching inside **one single Android app** (`com.fithub.app`), eliminating app-switching friction and double storage footprint on budget/mid-range Android devices (`VERIFIED` in `FitHubApp.tsx`).

### 5.2 UI/UX & Navigation Architecture (`VERIFIED` / `PARTIAL`)

* **Visual Design Language:** Dark-mode-first, high-contrast athletic aesthetic (`VERIFIED` via `designrush.com` & Freeletics web/app previews). Exact proprietary hex tokens and typography scales are `UNKNOWN` (not publicly published in a design system spec), so FitHub establishes its own original dark-slate + emerald/amber design tokens (§10.1).

* **Bottom Navigation (Freeletics Training):** 3 primary tabs (`VERIFIED` via `freeletics.com/en/blog/posts/getting-started-with-freeletics/`):

  1. **Community** (social feed, workout posts, claps/interactions).

  2. **Coach** (center/primary tab: weekly calendar strip, streak counter, "Perfect Week" countdown, hexagon/card hero for today's Coach Day session, "Adapt Session", and "Explore All" library).

  3. **Profile** (Daily Athlete Score, total workouts, points/Level, Personal Bests, leaderboards, account & subscription settings).

  * *FitHub Mapping:* FitHub uses a 5-tab bar (`Today`, `Train`, `Diet`, `Coach`, `Profile`) (`VERIFIED` in `FitHubApp.tsx`), giving first-class tab access to Nutrition (`Diet`) and Conversational AI (`Coach`) which Freeletics either splits into a second app or omits.

* **Weekly Calendar & Visual Indicators (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/14322804624146-The-Daily-Athlete-Score-DAS`):**

  * Top horizontal calendar strip on the Coach screen uses distinct visual states:

    * **Blue circle:** Today's planned training session.

    * **Blue square:** Completed training session.

    * **Outline shape:** Future planned training days.

    * **Gray circle / dot:** Rest days (today vs. other rest days).

    * **Gray square:** Missed past training days.

  * Top-left displays **Streak Counter** and **Perfect Week** progress (`VERIFIED`).

### 5.3 Onboarding Sequence (`VERIFIED` via `help.freeletics.com` & `coachconnect.fit`)

Freeletics' onboarding follows a structured funnel (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/115004675229-Get-started-with-Freeletics-Training`):

1. **Value Proposition & Account Creation:** Email/password, Google Sign-In, or Apple Sign-In (`VERIFIED`).

2. **Primary Fitness Goal Selection:** Lose weight, get fit, gain strength/build muscle, improve endurance/speed (`VERIFIED`).

3. **Fitness Level & Background Assessment:** Current activity level and exercise capability self-assessment (`VERIFIED`).

4. **Biometrics:** Gender, age, height, and weight (`VERIFIED`).

5. **Training Modality & Journey Selection:** Bodyweight, Running, or Weights (Dumbbell, Kettlebell, Barbell, Hybrid) (`VERIFIED`).

6. **Schedule & Constraints:** Days per week (e.g., 2–6 days), available equipment/spaces, session duration, and exercise exclusions (`VERIFIED` via `freeletics.com/en/blog/posts/getting-started-with-freeletics/`).

7. **Plan Generation & Paywall Introduction:** Presents the tailored Training Journey and introduces Coach subscription options before entering the first session (with a limited free tier fallback) (`VERIFIED`).

### 5.4 Workout Structure & Weights Experience (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/4407778541714` & `360001995859`)

Freeletics structures every Coach training session into **three mandatory phases** (`VERIFIED`):

1. **Dynamic Warmup:** Prepares cardiovascular, muscular, and nervous systems prior to loading (`VERIFIED`).

2. **Core Training Block:**

   * **Bodyweight / Conditioning:** Composed of *Intervals* (un-timed, form-focused), *Skill Progressions*, and *God Workouts* (named benchmark circuits like *Aphrodite* performed for fastest time to set Personal Bests; also assigned as partial workouts e.g., `2/5` rounds) (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/115004676045`).

   * **Weights Training Sessions:** Built around compound lifts (squats, deadlifts, bench press, push press, rows) plus accessory movements (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360001995859`).

     * Each weight interval begins with **3 to 5 progressive warm-up sets** ramping load up to the **working sets** (`VERIFIED`).

     * **No countdown timer during weight working sets** — emphasis is on lifting technique and full recovery rather than rushing against a clock (`VERIFIED`).

     * Users can **edit the suggested weight** before starting warm-up sets (`VERIFIED`).

     * **Intra-session set feedback:** During rest periods between weight sets, users can report if the weight was too heavy to automatically lower the next set's load (increasing load mid-session via feedback is intentionally disallowed for safety) (`VERIFIED`).

3. **Active Cooldown:** Static stretching to restore joint/muscle range of motion and accelerate recovery (`VERIFIED`).

4. **"Adapt Session" (1-Tap Daily Adjustment) (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360003933780` & `4407875324818`):**

   * Accessible at the bottom of the daily Coach session before starting.

   * Supported adjustments: *"I don't have equipment"* (switches to bodyweight), *"I don't have space"* (removes distance exercises), *"I need to train quietly"* (removes jumps/impact), *"Exclude up to 2 sore muscle groups"*, *"Change difficulty (easier/harder)"*, or shorter duration (`VERIFIED`).

5. **Post-Workout Feedback & Weekly Adaptation (`VERIFIED` via `coachconnect.fit`):**

   * After finishing a session, the user submits subjective performance/difficulty and technique feedback (e.g., earning a **Star** for clean execution without substitutions).

   * **Important Fact Check:** Freeletics' adaptation is driven by **post-workout self-reported ratings and completion history**, *not* real-time wearable HRV or biometric recovery sensors (`VERIFIED` via `coachconnect.fit/guides/coachconnect-vs-freeletics/`, Aug 2026). Proprietary ML/heuristic model weights are `UNKNOWN`.

### 5.5 Performance, Gamification & Community (`VERIFIED`)

* **Daily Athlete Score (DAS) (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/14322804624146`):**

  * Evaluates the past **90 days** of training across **5 pillars**: **Consistency** (planned vs. completed weekly workouts), **Skill** (self-rated technique feedback), **Endurance** (max reps in a single set), **Strength** (max bodyweight reps + estimated 1RM on weighted lifts), and **Speed** (completion pace on God/Running workouts).

* **Points, Levels & Base (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360004931040` & `16558820834578`):**

  * Cumulative points advance Athlete Levels (e.g., Level 40 milestone at \~20,000 points).

  * **"Base"** daily activity ring fills from in-app workouts or active workouts synced via Apple Health / Google Health Connect (passive step counts alone do not fill Base) (`VERIFIED`).

* **Weekly Training Update (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360014012739`):**

  * Automated Monday morning summary covering Workouts Done, Time Trained (excluding warmup/cooldown), God Workouts, Intervals, PBs Earned, and Current Level.

* **Community & Integrations (`VERIFIED` via `help.freeletics.com`):**

  * Social feed of followed athletes, workout completion sharing, claps/encouragement, leaderboards among followed users, Strava sync, Apple Health, and Google Health Connect.

  * **No Conversational AI Chatbot:** Freeletics explicitly states in its Help Center (*"Can I talk to the Coach?"*) that the Coach is an algorithmic digital program, not a conversational chat assistant (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360004957019`).

### 5.6 Freeletics Nutrition (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/115004739849` & `115004737365`)

* Separate app featuring personalized daily meal suggestions, 250+ vegetarian and 140+ vegan recipes, ingredient swipe/substitution, automated shopping list, **"Eating Out"** restaurant guidance option, **"Perfect Days"** / Nutrition Stars, and workout-linked calorie adjustments (`VERIFIED`).

### 5.7 Monetization & Pricing (`VERIFIED` / `UNKNOWN`)

* **Free Tier:** Access to a curated subset of single exercises, workouts, and runs via "Explore all", basic tracking, and community (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/360004928220`).

* **Paid Tiers:** **Training Coach** subscription and **Training & Nutrition Bundle** (offered in multi-month/annual durations); website-only **Lifetime Access (LTA)** is explicitly **not available in India** (`VERIFIED` via `help.freeletics.com/hc/en-us/articles/14314749801106`).

* **Current INR Pricing:** Exact live Google Play India INR prices as of December 2026 are `UNKNOWN` (not verified from an authoritative India store checkout); per anti-hallucination rules, no fabricated Freeletics INR prices are listed.

## 6. Product Differentiation: FitHub vs. Freeletics

| Dimension | Freeletics (`VERIFIED`) | FitHub (`VERIFIED` / `PROPOSED`) | Competitive Advantage for FitHub |
| ----- | ----- | ----- | ----- |
| **App Architecture** | Split into 2 separate apps (Training + Nutrition). | **Unified single mobile app** (Today, Train, Diet, Coach, Profile). | Zero app-switching; shared calorie/burn balance (`Goal - Food + Burn`) on one screen (`VERIFIED`). |
| **AI Coach** | Algorithmic plan generator only; no conversational chat. | **Hybrid Engine:** Deterministic weekly planner (`rules-wt-v1.0`) + **Conversational AI Coach** (`coach_ai.py` -> LLM upgrade) + **Meal Photo Estimator**. | Users can ask natural-language fitness/diet questions in English, Hindi, or Hinglish (`PLANNED`). |
| **Indian Diet & Food** | Western "Clean Eating" recipe library; lacks Indian household units & regional meals. | **India-First Nutrition:** Regional Indian meal plans, 21 diet types (Veg, Jain, Eggetarian, Halal, Sattvic), household servings (roti, katori), plus international foods. | Directly solves the #1 pain point for Indian fitness users (`VERIFIED` / `PROPOSED`). |
| **Weights Training** | Full-body interval focus; cannot exclude individual exercises in Weights Journeys (`help.freeletics.com/hc/en-us/articles/360019851400`). | **Flexible Weight Training (`rules-wt-v1.0`):** Supports exercise swap, dislike/blacklist, movement-restriction safety filters, and immediate pain-flag substitution. | Safer and less frustrating for Indian gym/home users with busy equipment or joint sensitivity (`VERIFIED`). |
| **Payments & B2B** | International card/store subscriptions; Lifetime Access unavailable in India. | **India-Native Monetization:** Razorpay UPI AutoPay / e-Mandates (`PARTIAL`) + **B2B Gym Partner Bulk Deals & Free Member Passes** (`VERIFIED`). | Unlocks distribution through thousands of local Indian neighborhood gyms (`VERIFIED`). |
| **Consistency & Safety** | Weekly streaks & points; no dedicated injury-return or structured 90-day challenge reward. | **5-Category Verified Badges** + **90-Day Consistency Challenge** (earning 30-day Pro promo) + explicit **non-punitive safety rules** (no weight-loss shaming badges). | Higher trust and retention for beginners (`VERIFIED`). |

## 7. Existing FitHub Repository Audit

> **Audit Basis:** Direct inspection of `backend/`, `mobile-app/`, `sql/`, `deploy/`, `scripts/`, and `context/` (`CODEBASE_AUDIT_AND_ARCHITECTURE.md`, `STAGE0_BASELINE_AND_BACKLOG.md`, `FITHUB_PROJECT_RECOMMENDATIONS.md`).

### 7.1 Implementation Status Matrix

| Area / Feature | Status | Repository Evidence (`VERIFIED` Paths & Symbols) | Gaps, Bugs & Notes |
| ----- | ----- | ----- | ----- |
| **1. Email/Password + JWT Auth** | **`VERIFIED`** | `backend/app/main.py` (`/api/v1/auth/register`, `/login`, `/me`, `DELETE /api/v1/account`), `backend/app/security.py` (PBKDF2-SHA256, HS256 JWT) | Tested in `backend/tests/test_fithub_platform.py`. |
| **2. Demo Auth Hardening (S0-02)** | **`VERIFIED`** | `backend/app/config.py` (`allow_demo_profiles: bool = False`), `backend/app/main.py` (404 unless dev/test opt-in & `demo-%`), `mobile-app/src/screens/FitHubApp.tsx` | `seed.py` still seeds `demo-*` rows with default password `fithub123` on empty DBs. |
| **3. Production Config Guard (S0-03)** | **`VERIFIED`** | `backend/app/config.py` (`model_post_init` rejects weak/default JWT secret & wildcard CORS in `staging`/`production`), `backend/app/main.py` (HSTS) | Verified by unit tests. |
| **4. Mobile Guided Onboarding & Profile Locks** | **`VERIFIED`** | `mobile-app/src/screens/OnboardingFlow.tsx`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/src/utils/units.ts`, `mobile-app/tests/units.test.mjs` | Gender & Body Type locked post-onboarding without padlock icons; `Edit Height` modal with exact metric/imperial conversions. |
| **5. Country (250) & Diet (21) Dropdowns** | **`VERIFIED`** | `mobile-app/src/data/countries.ts`, `mobile-app/src/data/diets.ts`, `mobile-app/src/components/SearchableSelectModal.tsx`, `backend/app/data/countries_en.json` | Offline ISO 3166-1 picker + 21 grouped diets + separate allergen field; verified in `catalog_selection.test.mjs`. |
| **6. 6 Training Categories (Weight Training Only)** | **`VERIFIED`** | `mobile-app/src/data/trainingCategories.ts`, `mobile-app/src/components/TrainingCategoryCard.tsx`, `backend/app/engines/workout_ai.py` (`validate_requested_training_scope`) | `weight_training` active; other 5 categories disabled `"Coming soon"`; API returns HTTP 400 on disabled categories. |
| **7. Weight Training Weekly Planner (`rules-wt-v1.0`)** | **`VERIFIED`** | `backend/app/engines/weight_planner.py`, `backend/app/models.py` (`WorkoutPlan`, `PlannedWorkoutSession`, `WorkoutFeedbackEvent`, `PlanAdaptationEvent`) | 7-day deterministic plan, RPE guidance, rest days, exercise swap, skip without stacking, version restore, feedback adaptation (`>=2` consecutive difficulty or immediate pain substitution). |
| **8. 5-Category Badges & 90-Day Challenge** | **`VERIFIED`** | `backend/app/engines/badges.py`, `backend/app/engines/consistency_challenge.py`, `backend/app/models.py` (`BadgeDefinition`, `UserBadge`, `ConsistencyChallengeEnrollment`, `ConsistencyChallengeDay`, `PromotionalEntitlement`) | 13 verified badges across 5 categories; 90-day ledger grants 30-day `PromotionalEntitlement` isolated from payment tables. |
| **9. Local Notifications & Preferences** | **`PARTIAL`** | `backend/app/engines/notifications.py`, `mobile-app/src/services/notifications.ts`, `mobile-app/src/utils/notificationLogic.ts`, `mobile-app/tests/notifications.test.mjs` | Quiet hours, rest/completed-day suppression, lock-screen redaction, local `expo-notifications` implemented. **Remote push (`remote_push_configured: false`) is `PLANNED`.** |
| **10. B2B Gym Bulk Deals & Member Passes** | **`PARTIAL`** | `backend/app/engines/gym_deals.py`, `backend/app/main.py` (`/api/v1/admin/gym-deals*`, `/api/v1/gym/owner/*`, `/api/v1/gym/member/*`) | Backend pass/deal logic implemented & auto-tested in `test_fithub_platform.py`; `pay-deal` records sandbox/live status without live gateway signature verification. |
| **11. Database Schema & Migrations (S0-05)** | **`PARTIAL`** | `backend/app/models.py` (43 tables, `String(64)` PKs), `backend/app/database.py` (`PRAGMA foreign_keys=ON`), `backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py` (43 tables), `sql/fithub_schema.sql` (marked deprecated) | SQLite `PRAGMA foreign_keys=ON`, Alembic discovery, offline SQL generation, and clean SQLite `alembic upgrade head` test verified. **Pending:** real PostgreSQL migration execution & table/constraint inspection; legacy `sql/fithub_schema.sql` still defines `uuid` PKs + empty RLS. |
| **12. Mobile API Environment Config (S0-04)** | **`PARTIAL`** | `mobile-app/src/services/api.ts` (`resolveApiConfig()`, `isInvalidOrLoopbackUrl()`, 15s `AbortController` timeout, `formatApiErrorDetail()`), `mobile-app/tests/mobile_config.test.mjs` | Implemented & checked by TypeScript/Node tests (blocks empty/localhost/`your_pc_ip` in release builds). **Pending:** physical Android device / APK verification over LAN and cellular (`S1-01`). |
| **13. Subscriptions & Razorpay Payments (S0-06)** | **`PARTIAL`** | `backend/app/main.py` (`/api/v1/subscriptions/switch`, `/api/v1/payments/*`), `backend/app/engines/payments.py`, `backend/app/models.py` (`PaymentOrder`, `PaymentWebhookEvent`) | Paid upgrades on `/subscriptions/switch` return `HTTP 403` unless `platform_admin`; `PaymentOrder` enforces `user_id`/`plan_id`/replay checks; `verify_gateway_signature` & webhook check fail closed (`400`/`503`); webhook state updates are idempotent in pytest. **Pending:** `payments.py` still generates local `order_fh_*`/`sub_fh_*` references without calling Razorpay's live HTTP SDK; sandbox/live Razorpay checkout not tested. |
| **14. AI Coach & Snap Meal Analyzer** | **`PARTIAL` (Rule/Mock)** | `backend/app/engines/coach_ai.py`, `backend/app/engines/nutrition_ai.py` (`SNAP_FOOD_KNOWLEDGE`) | **Placeholder/rule-based:** `coach_ai.py` uses deterministic keyword branches; `analyze_snap_plate()` matches text against a 27-entry dictionary (`SNAP_FOOD_KNOWLEDGE`). No live LLM or Vision API client yet (`S2-02` `BLOCKED`). |
| **15. Social OAuth & Phone OTP** | **`PARTIAL`** | `backend/app/engines/oauth.py`, `backend/app/models.py` (`UserOAuthIdentity`), `mobile-app/src/components/SocialAuthButtons.tsx`, `mobile-app/app.json` (`usesAppleSignIn: true`) | Fail-closed Google/Apple/Facebook/Instagram OAuth backend routes & mobile buttons implemented and mock-tested in `test_fithub_platform.py`. **Pending:** live OAuth credentials & provider round-trip testing; India Phone Number + SMS OTP not implemented (`S2-01` `BLOCKED`). |
| **16. Health Connect / Wearables** | **`PLANNED`** | `mobile-app/app.json` (`"permissions": []`) | Unused `ACTIVITY_RECOGNITION` and `ACCESS_FINE_LOCATION` permissions removed in `S0-07`. No Health Connect SDK or sync service in `mobile-app/src/` (`S3-02`). |
| **17. Hindi & Hinglish Localization** | **`PARTIAL`** | `mobile-app/src/data/i18n.ts` (`TRANSLATIONS` `en`/`hi`, `translateText()`), `mobile-app/src/screens/FitHubApp.tsx` | Offline English/हिन्दी dictionary & Profile toggle implemented for tabs and core labels (`catalog_selection.test.mjs`). **Pending:** `OnboardingFlow`, sub-modals, full copy coverage, `i18next`, Hinglish AI Coach comprehension, and Devanagari Android QA. |
| **18. ML Model Training Pipeline** | **`BLOCKED`** | `backend/app/engines/weight_planner.py` (`compute_ml_readiness_report`, `GET /api/v1/ml/readiness`) | Intentionally `ml_active: false` until $\ge 100$ consented users and $\ge 500$ feedback events exist (`VERIFIED`). |
| **19. Physical Android Device / APK QA** | **`PARTIAL`** | `mobile-app/eas.json` (`development`, `preview`, `production`), `npx expo-doctor` passed (20/20) | `adb devices` showed 0 connected devices in `STAGE0_BASELINE_AND_BACKLOG.md`; physical Android Expo Go / APK smoke test (`S1-01`) **pending**. |
| **20. Guided 3-Phase Workout Runner, Calendar Strip & Athlete Score** | **`PARTIAL`** | `mobile-app/src/components/{WeeklyCalendarStrip.tsx,ActiveWorkoutModal.tsx,AthleteScoreCard.tsx}`, `mobile-app/src/utils/workoutRunner.ts`, `backend/app/engines/athlete_score.py`, `backend/app/main.py` (`/sessions/{id}/adapt`, `/analytics/athlete-score`) | Implemented & automatically tested (`pytest`, `tsc`, `npm test`). **Pending:** physical Android UI/timer/AsyncStorage draft QA and automated Monday weekly push digest. |
| **21. Indian Food Expansion, Eating Out & DPDP Data Export** | **`PARTIAL`** | `backend/app/seed.py` (`ensure_food_catalog`: 38 foods), `backend/app/engines/nutrition_ai.py` (`get_eating_out_guidance`), `backend/app/main.py` (`/api/v1/diet/eating-out`, `/api/v1/account/export`), `mobile-app/src/screens/FitHubApp.tsx` | Food search + household multipliers, diet/allergen-safe Eating Out swaps, DPDP JSON Export modal, and Delete Account UI implemented & auto-tested. **Pending:** Android QA, IFCT nutrition audit, and Sentry monitoring. |

## 8. Product Scope & Feature Classification

Every capability across FitHub is classified strictly into one of five categories:

### 8.1 Existing & Verified (`VERIFIED`)

* Email/password registration, login, PBKDF2-SHA256 hashing, JWT auth, and `DELETE /api/v1/account?confirm=DELETE` (`backend/app/main.py`).

* Guided onboarding flow (`OnboardingFlow.tsx`) with biometric inputs, unit conversion (`units.ts`), 250-country selector (`countries.ts`), 21-option diet selector (`diets.ts`), and 6-category training selector (`trainingCategories.ts`).

* Read-only post-onboarding locks on Gender and Body Type (without padlock icons) and `Edit Height` confirmation modal (`FitHubApp.tsx`).

* Deterministic 7-day Weight Training planner (`rules-wt-v1.0` in `weight_planner.py`) with equipment/restriction filtering, exercise swap, skip without stacking, plan version restore, and feedback-driven progression + pain substitution.

* Daily habits logging, food search, meal logging, BMR/TDEE/macro calculation (`physiology.py`), workout history, Brzycki 1RM PRs, 5-category badges (`badges.py`), 90-Day Consistency Challenge + 30-day Pro promo (`consistency_challenge.py`), local notifications (`notifications.ts`), and B2B gym deals (`gym_deals.py`).

### 8.2 Improvements to Existing Features (`PARTIAL` -> Target State)

* **IMP-01 (`S0-04` — Implemented & Auto-Tested; Pending Device QA):** `mobile-app/src/services/api.ts` implements `resolveApiConfig()`, release localhost/`your_pc_ip` block, 15s `AbortController` timeout, `formatApiErrorDetail()`, and `Retry` UI (`FitHubApp.tsx`); physical Android LAN/APK connectivity check pending (`S1-01`).

* **IMP-02 (`S0-05` — Partial: SQLite & Alembic Initialized; Pending PostgreSQL Test):** Enabled SQLite `PRAGMA foreign_keys=ON` (`database.py`), deprecated `sql/fithub_schema.sql` (`docker-compose.yml` runs `alembic upgrade head`), and added Alembic migration `d716f86ad5e5_initial_fithub_schema.py` (43 tables, offline SQL + SQLite `upgrade head` verified); PostgreSQL validation still pending.

* **IMP-03 (`S0-06` — Partial: Security Hardening Done; Live Razorpay SDK Pending):** `POST /api/v1/subscriptions/switch` blocks paid upgrades for non-`platform_admin` (`403`), `PaymentOrder` enforces `user_id`/`plan_id`/replay checks, `verify_gateway_signature` & webhook fail closed, and `PaymentWebhookEvent` updates state idempotently in pytest. Live Razorpay HTTP order creation and sandbox/production gateway tests remain pending (`BLOCKED` on merchant keys).

* **IMP-04 (`S2-02` — Planned / Blocked):** Upgrade `coach_ai.py` and `nutrition_ai.py` from keyword/dictionary rules to a provider-agnostic LLM + Vision adapter (`CoachProvider`, `NutritionVisionProvider`) with atomic server-side quotas and mandatory user confirmation before saving photo-estimated meals.

* **IMP-05 (`S2-01` — Partial / Blocked):** `oauth.py` and `SocialAuthButtons.tsx` scaffold/verify OAuth claims fail-closed (`pytest` mock-verified); still pending live Google/Meta/Apple credentials and rate-limited India Phone Number + OTP authentication.

* **IMP-06 (`S3-02` — Planned):** Add remote push delivery (FCM / Expo Push) on top of the existing `NotificationEvent` and `NotificationDeviceToken` models (`notifications.py`).

### 8.3 New Feature Recommendations — Freeletics-Inspired (`PROPOSED` -> Current Status)

* **NEW-01 (`S1-02`) — Freeletics-Style Weekly Calendar Strip (`PARTIAL` — Code & Auto Tests Done; Pending Android QA):** Implemented in `WeeklyCalendarStrip.tsx` & `workoutRunner.ts` and wired to `Today` tab with streak, Perfect Week progress bar, and distinct shape/color markers.

* **NEW-02 (`S1-02`) — 3-Phase Guided Workout Execution Screen (`PARTIAL` — Code & Auto Tests Done; Pending Android QA):** Implemented in `ActiveWorkoutModal.tsx` & `weight_planner.py` (**Dynamic Warmup → Progressive Warm-up Sets → Un-timed Working Sets with Rest Timer & `Too Heavy? Lighten` → Active Cooldown** + `AsyncStorage` draft recovery).

* **NEW-03 (`S1-02`) — 1-Tap "Adapt Today's Session" (`PARTIAL` — Code & Auto Tests Done; Pending Android QA):** Implemented as transient `POST /api/v1/plans/weight-training/sessions/{session_id}/adapt` and integrated into `ActiveWorkoutModal.tsx` (`No Equipment`, `Express 15–20m`, `Lower Intensity`, exclude up to 2 sore muscles without overwriting persisted `WorkoutPlan`).

* **NEW-04 (`S3-01`) — FitHub Athlete Score (FAS) & Weekly Training Digest (`PARTIAL` — Code & Auto Tests Done; Pending Android QA & Automated Monday Push):** Implemented in `backend/app/engines/athlete_score.py` (`GET /api/v1/analytics/athlete-score`, `dashboard.athlete_score_summary`) and `AthleteScoreCard.tsx` (rolling 90-day 5 pillars + 7-day digest).

* **NEW-05 (`S2-03`) — Indian "Eating Out" & Household Portion Assistant (`PARTIAL` — Code & Auto Tests Done; Pending Android QA):** Implemented via `get_eating_out_guidance()` (`GET /api/v1/diet/eating-out`), `HOUSEHOLD_PORTION_GUIDES`, expanded `FoodItem` seed (`38` items), and `Diet` tab food search + swap cards.

* **NEW-06 (`S3-02`) — Android Health Connect Read-Only Sync (`PLANNED`):** Sync active workouts and step counts from Health Connect with source attribution, deduplication, and explicit user disconnect controls (requires EAS dev/preview build).

### 8.4 Future Expansion (`PLANNED` — Stage 4)

* Unlocking the remaining 5 training modalities (**Bodyweight**, **HIIT**, **Cardio**, **Flexibility & Mobility**, **Isometric**).

* Voice AI fitness assistant (English & Hindi STT/TTS).

* Supervised ML progression & recommendation models (strictly gated behind $\ge 100$ consented users and $\ge 500$ feedback events).

* Community social feeds, athlete profiles, follow-based leaderboards, and challenge sharing.

* Apple iOS App Store release and Apple HealthKit integration.

### 8.5 Items Requiring Product-Owner Approval (`BLOCKED` / `UNDECIDED`)

1. Final Pro monthly/annual INR pricing (current `₹99/mo` and `₹1,099/yr` in code are unvalidated placeholders) and exact Free vs. Pro AI quotas.

2. Primary LLM & Vision API vendor selection and monthly spend ceiling.

3. Indian SMS/OTP provider selection and Play Store vs. direct APK billing compliance strategy.

4. Resolution of the 6 open profile/notification/badge UX polish items (`Edit Height` exact decimals, onboarding goals parity, weekly community notification schedule).

## 9. User Journeys

### Journey 1: First-Time User Onboarding & First Workout (Critical Path)

1. **Launch & Auth:** User opens FitHub APK → Splash screen checks stored JWT (`fithub_mobile_token`) → Unauthenticated user lands on Welcome/Auth screen → Signs in with Google, Phone OTP, or Email/Password (`VERIFIED` for Email/Password; `PLANNED` for Google/OTP).

2. **Guided Onboarding (`OnboardingFlow.tsx`):** User completes consent + profile setup: Primary Goal (6 options), Gender & Body Type (disclosed as permanent baseline), Age, Height (cm or ft/in), Weight & Target Weight (kg or lb), Region (250 ISO countries), Diet Preference (21 grouped options) + Allergies, Training Mode (`Weight Training` selected; 5 modes shown as `"Coming soon"`), Training Days/Week, Available Equipment, and Movement Restrictions (`VERIFIED`).

3. **Plan Generation:** Backend generates a personalized 7-day Weight Training plan (`rules-wt-v1.0`) and calculates Mifflin-St Jeor BMR/TDEE/macros (`VERIFIED`).

4. **Today Dashboard:** User sees today's scheduled workout card, weekly calendar strip, calorie/macro summary ring, and daily habits checklist (`PARTIAL` — calendar strip `PROPOSED`).

5. **Guided Workout & Feedback:** User taps **Start Workout** → Reviews exercises (with option to swap an exercise or tap **Adapt Session**) → Logs sets, reps, and weight with rest timer → Completes session → Submits difficulty/pain feedback → Backend logs workout, updates daily streak (max +1/UTC day), checks 5-category badges, advances 90-Day Consistency Challenge ledger, and adapts future sessions if thresholds trigger (`VERIFIED` backend logic; active timer/adapt UI `PROPOSED`).

### Journey 2: Daily Indian Meal Logging & Macro Tracking

1. User navigates to **Diet** tab → Views daily calorie equation (`Goal - Food + Exercise Burn = Remaining`) (`VERIFIED`).

2. User searches Indian or international foods (e.g., *Paneer Bhurji*, *Chapati*, *Dal Tadka*, *Chicken Breast*) or uses **Snap Meal** (`VERIFIED` text search; camera Vision `PLANNED`).

3. User selects household serving size (grams, pieces, katori, bowl) → Reviews estimated calories/protein/carbs/fats → Confirms and logs meal → Daily totals and nutrition badges update (`VERIFIED`).

### Journey 3: Pro Subscription Upgrade & Entitlement Verification

1. Free user hits an AI quota limit (e.g., 5/5 daily AI Coach prompts) or taps **Upgrade to Pro** in Profile (`VERIFIED` quota gate).

2. App displays Free vs. Pro comparison (`PARTIAL`).

3. User selects Monthly or Annual plan → Backend creates a Razorpay order/subscription bound to `user_id` and `plan_id` (`PARTIAL` -> `IMP-03`).

4. User completes UPI AutoPay / Card / NetBanking checkout → Backend verifies Razorpay HMAC signature and webhook idempotently → Updates `UserSubscription` → Mobile app refreshes `/api/v1/auth/me` and unlocks Pro features (`IMP-03`).

## 10. Complete Screen-by-Screen UI/UX Requirements

### 10.1 FitHub Design System (`VERIFIED` Baseline + `PROPOSED` Refinement)

To achieve Freeletics-grade visual clarity and athletic focus while maintaining FitHub's established dark theme (`app.json` + `FitHubApp.tsx`), all screens must adhere to the following design tokens (`PROPOSED` formalization of existing dark slate palette):

* **Color Palette:**

  * Canvas Background: Deep Obsidian Slate `#070B14` (`VERIFIED` in `FitHub_Product_Architecture_and_Roadmap.docx`)

  * Elevated Surface / Cards: `#0F172A` and `#141F35` with `1px` subtle border `rgba(148, 163, 184, 0.14)` (`VERIFIED`)

  * Primary Action / Success Accent: Emerald `#10B981` (`VERIFIED`)

  * High-Intensity / Streak / Warning Accent: Amber-Coral `#F97316` / `#F59E0B` (`VERIFIED`)

  * AI Coach / Pro Tier Accent: Violet `#A855F7` (`VERIFIED`)

  * Text Hierarchy: Primary `#F8FAFC`, Secondary `#94A3B8`, Muted `#64748B`, Destructive `#EF4444` (`PROPOSED`)

* **Typography & Accessibility:** System sans-serif (`Roboto` on Android) with tabular numerals (`fontVariant: ['tabular-nums']`) for timers, weights, reps, and calories; minimum `48x48dp` touch targets; dynamic font scaling support up to `1.3x` without clipping in English or Hindi (`PROPOSED`).

* **Navigation Shell:** Fixed 5-tab bottom navigation (`Today`, `Train`, `Diet`, `Coach`, `Profile`) + modal sheets for Active Workout, Exercise Demo, Adapt Session, Edit Height, and Pro Upgrade (`VERIFIED` in `FitHubApp.tsx`).

### 10.2 Detailed Specifications for All 22 Core Screens

| \# | Screen Name | Purpose & Layout Structure | Key Components & Information Displayed | Available Actions & Destinations | Loading / Empty / Error States & Free vs. Pro Rules |
| ----- | ----- | ----- | ----- | ----- | ----- |
| **1** | **Splash Screen** (`VERIFIED`) | Brand entry & session bootstrap (`FitHubApp.tsx`). Centered FitHub emblem on `#070B14`. | FitHub logo, subtle loading indicator, offline diagnostic if unreachable. | Auto-routes to **Home Dashboard** (valid JWT) or **Authentication** (no/expired JWT). | **Loading:** Spinner (`< 2s`). **Empty:** N/A. **Error:** "Cannot reach server" + Retry button (`IMP-01`). **Tier:** Free & Pro. |
| **2** | **Authentication** (`PARTIAL`) | Secure sign-in & registration (`FitHubApp.tsx`). Single-column form + OAuth buttons. | Email/Password inputs, Google Sign-In button, Phone + OTP option, privacy policy link, dev-only demo toggle (`__DEV__` + backend enabled). | Sign In, Create Account (routes to **Onboarding**), Forgot Password, Social/OTP auth. | **Loading:** Button disabled + spinner. **Empty:** Form placeholders. **Error:** Inline field validation + banner on 401/429 rate limit. **Tier:** Free & Pro. |
| **3** | **Onboarding (11 Steps)** (`VERIFIED` Code / Auto-Tests; Pending Android QA) | Collect baseline biometrics, goals, diet, equipment & safety (`OnboardingFlow.tsx`: `totalSteps = 11`, Slide 11 Equipment/Schedule/Safety relocated to `Train -> ⚙`). | Welcome slides, consent checkbox, Goal cards (6), Gender & Body Type selectors (with permanent-baseline notice, no lock icons), Age/Height/Weight/Target Weight (`KG`/`LB`, `CM`/`FT-IN`), Region dropdown (250), Diet dropdown (21) + Allergies, Training Category cards (`Weight Training` active; 5 `"Coming soon"`), style & nutrition submit. | Step Next/Back, unit toggles, searchable modal pickers, Submit -> **Home Dashboard**. | **Loading:** "Building your 7-day plan..." skeleton. **Empty:** Search modal empty state ("No matching country/diet"). **Error:** Range validation messages (`units.ts`) + API retry. **Tier:** Free & Pro. |
| **4** | **Home Dashboard (`Today`)** (`PARTIAL` — Code & Auto-Tests Done; Pending Android QA) | Daily command center inspired by Freeletics Coach tab (`FitHubApp.tsx` + `WeeklyCalendarStrip.tsx`). ScrollView with top header, 7-day calendar strip, Hero Workout Card, Calorie Ring, Habits card. | Greeting, Streak badge, Perfect Week bar, 7-day status pills (Planned/Done/Rest/Missed), Today's Workout Hero Card, `Goal - Food + Burn = Remaining` SVG ring, Daily Habits quick-check, 90-Day Challenge progress pill. | Tap **Start Session** -> **Active Workout**; tap **Log Meal** -> **Diet**; tap Habits -> **Habits**; tap Challenge -> **Badges/Challenge**; tap Bell -> **Notifications**. | **Loading:** Card shimmer skeletons. **Empty:** Rest-day recovery card with optional mobility/habit prompt. **Error:** Offline cached view + Retry banner. **Tier:** Core Free; advanced AI insights Pro. |
| **5** | **Daily Workout (`Train` Hub)** (`VERIFIED` Code / Pending Android QA) | Weekly training plan & modality hub (`FitHubApp.tsx` + `WeightTrainingSettingsModal.tsx`). Header with `⚙ Settings` icon, 7-day session list, Training Modes grid. | Current `rules-wt-v1.0` 7-day split, session cards (Day, Focus, Duration, Exercise count, Status), 6 Training Categories (Weight Training active; 5 disabled `"Coming soon"`), Plan Version history/restore trigger. | Tap **Start 3-Phase Guided Workout** -> **Active Workout**; tap `⚙` -> **Settings** (Equipment, Schedule & Safety); tap Skip -> skips without stacking; tap Restore -> reverts plan version. | **Loading:** Plan skeleton. **Empty:** "Generate Your 7-Day Plan" CTA. **Error:** HTTP 400 toast if disabled category triggered. **Tier:** Free (standard plan); Pro (unlimited regenerations & advanced adaptation). |
| **6** | **Training Selection** (`VERIFIED`) | Choose training modality & session generator parameters (`TrainingCategoryCard.tsx`). 2-column responsive grid + session duration/focus filter. | 6 category cards with vector icons, examples, active checkmark (`Weight Training`), and `"Coming soon"` badges on Cardio, Isometric, HIIT, Flexibility & Mobility, Bodyweight. | Select `Weight Training`, configure duration/equipment -> **Workout Details**. Disabled cards cannot be selected. | **Loading:** Catalog spinner. **Empty:** N/A (6 static categories). **Error:** Inline alert if equipment list is empty. **Tier:** Free & Pro. |
| **7** | **Workout Details / Adapt** (`PARTIAL` — Code & Auto-Tests Done; Pending Android QA) | Pre-workout overview & transient adaptation (`ActiveWorkoutModal.tsx` warmup stage + `weight_planner.py`). | Session title, target muscles, estimated duration, RPE target, Dynamic Warmup steps, Swap icon on `Train` card, and **Adapt Session** controls (No Equipment, 15–20m Express, Lower Intensity, up to 2 sore muscles). | Tap Swap -> inline alternative picker; tap **Adapt Session** -> `/sessions/{id}/adapt` transient override; tap **Next** -> **Working Sets**. | **Loading:** Exercise list skeleton. **Empty:** "No exercises match equipment — tap Adapt Session". **Error:** Failed swap fallback message. **Tier:** Basic swap & transient adapt Free (future Pro tiering optional). |
| **8** | **Active Workout** (`PARTIAL` — Code & Auto-Tests Done; Pending Android QA) | Distraction-free 3-phase workout player (`ActiveWorkoutModal.tsx`). Dynamic Warmup -> Working Sets -> Active Cooldown -> Feedback. | Exercise name & form cues, Progressive Warm-up sets vs. Working sets badge, editable Weight (`KG`/`LB`) & Reps inputs, Set checkboxes, **un-timed working sets** (form focus), configurable **Rest Timer** between sets, intra-set **"Too Heavy? Lighten"** button, `AsyncStorage` draft save. | Complete Set, adjust weight/reps, skip/`+15s` rest timer, view form demo, finish cooldown -> **Workout Completion**. | **Loading:** Transition spinner (<200ms). **Empty:** N/A. **Error:** Local draft persisted in AsyncStorage if interrupted. **Tier:** Free & Pro. |
| **9** | **Exercise Demonstration** (`PARTIAL`) | Visual & step-by-step form guide (`KinesiologyViewer` in `FitHubApp.tsx` + `PROPOSED` video/animation). Modal or full screen. | Animated SVG kinesiology / demonstration visual, Prime Mover / Synergist / Stabilizer muscle tags, 3-step *How to Perform*, *Common Mistakes vs. Fixes*, equipment required, and beginner substitutions. | Play/Pause visual, toggle angle/muscles, select substitute exercise, Close back to **Workout Details** or **Active Workout**. | **Loading:** Media placeholder. **Empty:** Text cues fallback if animation asset unavailable. **Error:** "Visual unavailable — follow form cues below". **Tier:** Core library Free; advanced form cues Pro. |
| **10** | **Workout Completion** (`VERIFIED` / `PARTIAL`) | Post-session summary & mandatory feedback loop (`POST /api/v1/workouts/complete` + `WorkoutFeedbackEvent`). Celebration header + stats card + feedback form. | Total volume lifted, sets/reps completed, active duration, new Brzycki 1RM Personal Records earned, updated Streak & 90-Day Challenge day credit, newly unlocked Badges, and **Feedback Prompt** (Difficulty 1–5 / Too Easy–Just Right–Too Hard + **Pain/Discomfort Flag** by joint/muscle). | Submit Feedback (triggers `weight_planner.py` adaptation rules), Share Achievement card, Done -> **Home Dashboard**. | **Loading:** Saving & evaluating badges spinner. **Empty:** N/A. **Error:** Queued offline submission with idempotent `client_event_id` deduplication (`VERIFIED`). **Tier:** Free & Pro. |
| **11** | **Training Calendar** (`PROPOSED`) | Monthly & weekly adherence view inspired by Freeletics' color-coded calendar. Month grid + selected day drawer. | Color-coded days: Completed (Emerald square), Today Planned (Blue/Emerald circle), Future Planned (Outline), Rest Day (Gray dot), Missed (Muted square); monthly workout count & Perfect Week streak. | Tap past date -> view completed workout log; tap future date -> preview planned session; tap **Reschedule** -> shift workout day. | **Loading:** Calendar skeleton. **Empty:** "No workouts logged in this month". **Error:** Retry fetch banner. **Tier:** History Free; future rescheduling Pro. |
| **12** | **Progress Dashboard** (`PARTIAL` — Athlete Score Auto-Tested; Pending Android QA) | Long-term body & performance analytics (`FitHubApp.tsx` + `AthleteScoreCard.tsx`). | **FitHub Athlete Score (FAS)** 5-pillar bars (Consistency, Strength, Volume & Endurance, Form, Habits) + **Weekly Training Digest**, Weight & Target Weight (`KG`/`LB`), Muscle Recovery heatmap (`MuscleRecoveryState`). | Toggle metric/imperial units, inspect Athlete Score & 7-day Digest on `Profile`, log measurements. | **Loading:** Card skeleton. **Empty:** Honest `Baseline Ready` (0 consistency/strength/volume) until workouts logged. **Error:** Retry banner. **Tier:** Core Free (advanced curves future Pro). |
| **13** | **Personal Records** (`VERIFIED` / `PARTIAL`) | Exercise-by-exercise strength PR tracker (`ExercisePersonalRecord` in `models.py`). Searchable lift list + detail modal. | Exercise name, Best Weight lifted, Best Reps, Estimated 1RM (Brzycki formula), Date achieved, and historical PR progression list. | Search/filter by muscle group, tap exercise -> view PR history & warm-up percentage calculator. | **Loading:** List skeleton. **Empty:** "Log your first weighted set to record a Personal Best". **Error:** Retry banner. **Tier:** Top PRs Free; full 1RM curve & percentage calculator Pro. |
| **14** | **Nutrition Dashboard (`Diet`)** (`VERIFIED` / `PARTIAL`) | Daily calorie, macro & Indian/Global meal planner (`FitHubApp.tsx`, `nutrition_ai.py`). Top summary card + Meal slots (Breakfast, Lunch, Snack, Dinner). | Daily Calorie target (Mifflin-St Jeor), Consumed vs. Burned vs. Remaining, Protein/Carb/Fat progress bars, active Diet badge (e.g., Vegetarian, Jain), logged meals per slot, **"Eating Out"** quick guide button. | Tap `+ Add Food` -> **Food Logging**; tap **Generate Meal Plan** -> regional Indian/Global plan; tap **Eating Out** -> restaurant swap sheet; delete logged meal. | **Loading:** Macro ring skeleton. **Empty:** "No meals logged today — tap + Add Food". **Error:** Retry banner. **Tier:** Manual logging & basic plan Free; AI Meal Plan & Eating Out Pro. |
| **15** | **Food Logging** (`VERIFIED` / `PARTIAL`) | Fast Indian & international food search, barcode & photo estimator (`nutrition_ai.py`). Search bar + Recent/Favorites tabs + Portion editor sheet. | Search input (supports English & Hindi food aliases e.g., *Roti/Chapati*, *Dahi/Curd*), Verified nutrition badge, Serving unit selector (`g`, `piece`, `katori`, `bowl`, `cup`), live macro preview, Allergen warning banner, **Snap Meal** photo/text estimator with mandatory confirmation editor. | Search food, adjust quantity/unit, review Snap Meal candidates & edit portions, Confirm & Log -> **Nutrition Dashboard**. | **Loading:** Search spinner. **Empty:** "No exact match — log custom calories/macros". **Error:** Unknown barcode/food safe fallback (never fabricates nutrition). **Tier:** Search/Manual Free; Photo Vision AI quota-gated (`3/mo` Free, higher Pro). |
| **16** | **AI Coach (`Coach`)** (`PARTIAL`) | Conversational fitness & nutrition assistant (`coach_ai.py` -> LLM adapter). Chat thread + suggested prompt chips + bottom input bar. | Message history, free-tier daily quota pill (`X/5 prompts remaining today`), quick prompt chips ("Adapt today's workout", "High-protein veg dinner", "Fix squat form"), interactive **Action Proposal Cards** (e.g., "Save suggested meal" requiring explicit user tap). | Send text message, confirm/dismiss proposed plan/meal action, upgrade when quota exhausted -> **Subscription & Pro Upgrade**. | **Loading:** Typing indicator (`Coach is thinking...`). **Empty:** Welcome card with 4 starter prompts & medical disclaimer. **Error:** Provider timeout message (does **not** deduct user quota on failed request). **Tier:** 5 msgs/day Free; higher daily/monthly allowance Pro. |
| **17** | **Habits** (`VERIFIED`) | Daily wellness & recovery habit tracker (`POST /api/v1/habits` in `FitHubApp.tsx`). Card list with interactive steppers & checkmarks. | Water intake (glasses/liters), Sleep hours, Step count (manual or Health Connect), Mindful/Mobility minutes, daily completion score. | Increment/decrement water, log sleep/steps, sync Health Connect -> updates **Home Dashboard** & badges. | **Loading:** Card skeleton. **Empty:** Default 0 values ready for 1-tap logging. **Error:** Retry toast. **Tier:** Free & Pro. |
| **18** | **Challenges & Badges** (`VERIFIED`) | Retention & gamification hub (`badges.py`, `consistency_challenge.py` in `FitHubApp.tsx`). Two sub-tabs: *90-Day Challenge* & *Badges (5 Categories)*. | **90-Day Challenge:** Day `X/90` progress ring, rest-day allowance tracker (`planned_workouts_per_week`), rules disclosure (no silent grace days), Restart button, **Claim 30-Day Pro Reward** CTA at Day 90. **Badges:** 5 category filters (*Consistency, Strength, Endurance, Nutrition, Community*) with earned/locked states & progress bars. | Start/Restart 90-Day Challenge, Claim 30-day Pro promo entitlement, tap badge -> view exact verification criteria. | **Loading:** Ledger skeleton. **Empty:** "Start your 90-Day Consistency Challenge today!". **Error:** Server validation alert if claim prerequisites unmet. **Tier:** Free & Pro (Challenge rewards Free users with 30 days of Pro). |
| **19** | **Notifications** (`VERIFIED` / `PARTIAL`) | In-app alert inbox & reminder status (`notifications.py` in `FitHubApp.tsx`). Chronological feed + link to reminder settings. | Workout reminders, streak/challenge nudges, badge unlock alerts, weekly report notices, unread indicators. | Tap notification -> auth-guarded deep link (`Train`, `Diet`, `Coach`, `Profile`); Mark all read; configure schedule -> **Settings**. | **Loading:** Feed spinner. **Empty:** "You're all caught up!". **Error:** Retry fetch. **Tier:** Free & Pro. |
| **20** | **Profile** (`VERIFIED`) | Athlete identity, biometrics & account overview (`FitHubApp.tsx`). Header card + Biometrics section + Subscriptions & Integrations links. | Name, email/phone, Subscription Tier badge (`Free` / `Pro` / `Promo Pro`), read-only **Gender** & **Body Type** rows (**no padlock icons**), **Height** row with `Edit Height` button, editable Age/Weight/Target Weight (`KG`/`LB`), Region (250 countries) & Diet (21 options) selectors. | Tap `Edit Height` -> confirmation modal; edit weight/goals/diet/region; open **Challenges & Badges**, **Settings**, or **Subscription & Pro Upgrade**. | **Loading:** Profile skeleton. **Empty:** N/A. **Error:** HTTP 400/422 validation feedback if client attempts to alter immutable fields. **Tier:** Free & Pro. |
| **21** | **Settings & Privacy** (`PARTIAL` — Backend/Web/Mobile Logic Auto-Tested; Pending Android QA) | Training configuration, notifications, privacy, language & account controls (`FitHubApp.tsx` + `Train -> ⚙`). Grouped settings list. | **Training Settings (`Train -> ⚙`):** Training days/week, Equipment checklist, Movement restrictions. **Notifications:** Master toggle, category opt-outs, Quiet Hours, Lock-screen redaction. **Privacy & Language:** `ml_training_consent` opt-in (`false` default), **App Language (`English` / `हिन्दी`)**, **Export My Data (JSON)** modal, **Delete Account** (`confirm=DELETE`), Sign Out. | Update training preferences, toggle notifications/privacy, switch English/हिन्दी, export JSON data, permanently delete account. | **Loading:** Save spinner. **Empty:** N/A. **Error:** Confirmation dialog required for destructive account deletion. **Tier:** Free & Pro. |
| **22** | **Subscription & Pro Upgrade** (`PARTIAL`) | Transparent Freemium vs. Pro comparison & Razorpay checkout (`IMP-03`). Hero value card + Plan toggle (Monthly/Annual) + Feature matrix. | Side-by-side Free vs. Pro table, Monthly vs. Annual savings badge (prices `UNDECIDED` pending PO approval), current subscription status/renewal/expiry date, promo entitlement status, Razorpay checkout trigger (UPI AutoPay / Card / NetBanking). | Select plan -> initiate verified Razorpay order -> complete payment -> refresh entitlements; Cancel renewal; Redeem Gym Partner Pass code. | **Loading:** Order creation spinner. **Empty:** N/A. **Error:** Fail-closed payment verification error message ("Payment not verified — no charge applied"). **Tier:** Free -> Pro conversion. |

## 11. Functional Requirements

| Req ID | Domain | Requirement Description | Status |
| ----- | ----- | ----- | ----- |
| **FR-01** | Onboarding & Profile | Persist all onboarding fields (`primary_goal`, `gender`, `body_type`, `age`, `height_cm`, `weight_kg`, `target_weight_kg`, `country_code`, `diet_preference`, `allergies`, `training_categories`, `workout_days_per_week`, `equipment`, `restrictions`) atomically upon account creation/profile update. | **`VERIFIED`** |
| **FR-02** | Profile Immutability | Enforce non-editability of `gender` (`biological_sex_ref`) and `body_type` after onboarding on both UI and backend (`PATCH /api/v1/profile`), without rendering padlock (`🔒`) icons in the UI. | **`VERIFIED`** |
| **FR-03** | Unit Conversions | Maintain exact mathematical conversions (`1 in = 2.54 cm`, `1 ft = 12 in`, `1 kg = 2.2046226218 lb`) across Onboarding, Profile, `Edit Height` modal, Diet Builder, and Workout logging without rounding drift (`5'12"` prevention). | **`VERIFIED`** |
| **FR-04** | Training Modes Gate | Display all 6 training categories (`Cardio`, `Weight Training`, `Isometric`, `HIIT`, `Flexibility & Mobility`, `Bodyweight`), allowing selection **only** of `weight_training` and rejecting disabled categories on the backend with HTTP 400. | **`VERIFIED`** |
| **FR-05** | 7-Day Weight Planner | Generate personalized, deterministic 7-day Weight Training plans (`rules-wt-v1.0`) tailored to user goal, fitness level, training days/week, available equipment, and movement restrictions, including beginner-safe RPE caps and scheduled rest days. | **`VERIFIED`** |
| **FR-06** | Workout Adaptation & Swaps | Allow users to swap individual exercises for biomechanically compatible alternatives, skip a session without stacking missed volume onto the next day, restore prior plan versions, and automatically adapt future loads/exercises after `>=2` consecutive difficulty flags or immediate pain flags. | **`VERIFIED`** |
| **FR-07** | Active Session Execution | Provide a guided 3-phase workout runner (Dynamic Warmup, Working Sets with editable weights/reps and rest timer, Active Cooldown) plus a pre-workout *Adapt Session* sheet. | **`PARTIAL`** (Implemented & auto-tested in `ActiveWorkoutModal.tsx` & `weight_planner.py`; pending Android QA `S1-01`) |
| **FR-08** | Streak & Challenge Integrity | Increment daily workout streak at most once per UTC calendar day (`POST /api/v1/workouts/complete`), deduplicate offline retries via `client_event_id`, and enforce the server-authoritative 90-Day Consistency Challenge day ledger without silent grace days. | **`VERIFIED`** |
| **FR-09** | 5-Category Badges | Evaluate and award badges idempotently across `consistency`, `strength`, `endurance`, `nutrition`, and `community` categories using verified metrics only (excluding weight-loss or calorie-restriction badges). | **`VERIFIED`** |
| **FR-10** | Nutrition & Food Logging | Support daily calorie/macro tracking (`Goal - Food + Burn`), regional Indian and international meal plans (`38` seeded foods), 21 diet preferences, separate allergy warnings, household serving multipliers, food search, and *Eating Out* swaps. | **`PARTIAL`** (Backend/UI auto-tested; pending IFCT audit & Android QA) |
| **FR-11** | AI Coach & Photo Meal AI | Replace rule-based placeholders (`coach_ai.py`, `nutrition_ai.py`) with a provider-agnostic LLM & Vision adapter enforcing server-side quotas, structured output validation, safety guardrails, and mandatory user confirmation before saving photo-estimated meals. | **`PLANNED`** / **`BLOCKED`** |
| **FR-12** | Notifications | Enforce master/category notification opt-outs, quiet hours (including midnight wraparound), rest-day and worked-out-today suppression, lock-screen content redaction by default, local reminders, and future remote push delivery. | **`VERIFIED`** (Local) / **`PLANNED`** (Remote) |
| **FR-13** | Authentication & Linking | Support Email/Password + JWT (`VERIFIED`), Google/Meta/Apple OAuth (`PARTIAL` — fail-closed backend & UI implemented; live keys pending), and rate-limited Phone Number + OTP (`PLANNED` / `BLOCKED`) with secure account linking and explicit `DELETE /api/v1/account?confirm=DELETE`. | **`PARTIAL`** |
| **FR-14** | Subscriptions & Payments | Enforce server-authoritative Pro entitlements, restrict `/subscriptions/switch` paid upgrades, enforce fail-closed Razorpay HMAC verification, bind orders to `user_id`+`plan_id`, implement idempotent webhook processing, and preserve B2B Gym Pass redemptions. | **`PARTIAL`** (Security gates auto-tested; live Razorpay HTTP API & merchant sandbox QA pending) |
| **FR-15** | Health Connect Sync | Integrate Android Health Connect with read-only permissions (steps, active workout sessions), source attribution, record deduplication, and clean user disconnect. | **`PLANNED`** |
| **FR-16** | Bilingual Support | Provide complete English and Hindi UI localization (`mobile-app/src/data/i18n.ts` adds offline EN/HI for tabs & core actions; Onboarding/full modals pending) and English/Hindi/Hinglish conversational support in AI Coach (`PLANNED`). | **`PARTIAL`** |

## 12. Workout and Training Engine (`rules-wt-v1.0` & Evolution)

### 12.1 Verified Current Engine (`backend/app/engines/weight_planner.py` & `workout_ai.py`)

* **Rule Version:** `rules-wt-v1.0` (deterministic, auditable, non-ML rule engine) (`VERIFIED`).

* **Inputs:** `primary_goal` (6 goals), `fitness_level` (`beginner`, `intermediate`, `advanced`), `workout_days_per_week`, `equipment` list, `restrictions` (e.g., knee, lower back, shoulder sensitivity), `disliked_exercises`, and historical `WorkoutFeedbackEvent` records (`VERIFIED`).

* **7-Day Structure:** Produces a `WorkoutPlan` containing 7 `PlannedWorkoutSession` entries (training days + explicit rest days), preventing consecutive-day overload of identical primary muscle groups (`VERIFIED`).

* **Safety & Beginner Guardrails:** Caps target RPE for beginners, excludes exercises conflicting with user movement restrictions, and triggers **immediate exercise substitution** if a user logs a pain/discomfort flag during feedback (`VERIFIED`).

* **Progressive Overload & Adaptation:** Tracks consecutive difficulty ratings (`too_easy` / `too_hard`); requires `>= 2` consecutive matching difficulty events before stepping prescribed volume/intensity up or down (preventing single-session noise) (`VERIFIED`).

* **Session Control:** Supports per-exercise swapping (`POST /api/v1/workouts/plan/swap-exercise` or equivalent verified planner method), skipping a session without stacking extra exercises onto subsequent days, and rolling back to prior `WorkoutPlan` versions (`VERIFIED`).

### 12.2 Proposed Freeletics-Inspired Enhancements (`PROPOSED`)

1. **3-Phase Session Envelope:** Automatically prepend a 3–5 minute **Dynamic Warmup** (joint mobility + light activation) and append a 3–5 minute **Active Cooldown** (static stretches targeting trained muscle groups) to every `PlannedWorkoutSession`.

2. **Progressive Warm-Up Sets for Compound Lifts:** For primary barbell/dumbbell compound movements (Squat, Bench Press, Deadlift, Overhead Press, Row), generate 2–3 ramped warm-up sets (e.g., `50% x 8`, `70% x 5`, `85% x 2`) prior to working sets, mirroring Freeletics Weights Journeys (`VERIFIED` benchmark in `help.freeletics.com/hc/en-us/articles/360001995859`).

3. **"Adapt Today's Session" Transient Overrides:** Generate a single-day temporary session variant without permanently overwriting the user's weekly plan when the user selects *"No Equipment"*, *"15-Min Express"*, or *"Sore Muscle Exclusion (up to 2 areas)"*.

## 13. AI and Personalization Architecture

### 13.1 Strict Separation of Intelligence Tiers (`VERIFIED` Policy)

FitHub explicitly separates four distinct mechanisms so neither developers nor users confuse heuristics with machine learning:

1. **Deterministic Rule Engines (`VERIFIED`):** `physiology.py` (Mifflin-St Jeor BMR/TDEE, Brzycki 1RM), `weight_planner.py` (`rules-wt-v1.0`), `badges.py`, and `consistency_challenge.py`.

2. **LLM-Powered Conversational & Structured Assistance (`PLANNED`):** Replacing keyword branches in `coach_ai.py` and dictionary lookups in `nutrition_ai.py` via a vendor-neutral adapter (`CoachProvider`, `NutritionVisionProvider`).

3. **Heuristic Recommendation Systems (`PARTIAL`):** Exercise substitution matching (`weight_planner.py`) and regional diet template matching (`nutrition_ai.py`).

4. **Supervised ML Model Training (`BLOCKED` until threshold):** Future personalized progression/load prediction models.

### 13.2 LLM & Vision Integration Guardrails (`PLANNED`)

* **Minimal Context Injection:** Send only required fitness profile attributes (goal, level, diet, allergies, recent workout/macro summary); **never** transmit passwords, JWTs, phone numbers, emails, or payment identifiers to external AI APIs (`VERIFIED` rule in `FITHUB_PROJECT_RECOMMENDATIONS.md` §5.3).

* **Structured Output & Action Proposals:** Validate all LLM responses against strict Pydantic schemas. When the AI suggests a new meal log or workout change, render an interactive confirmation card so the user explicitly approves before any database write occurs (`PLANNED`).

* **Safety Escalation:** Detect medical red-flag keywords (e.g., chest pain, dizziness, sharp joint pain, eating-disorder triggers) and return conservative safety guidance advising the user to stop training and consult a qualified medical professional (`VERIFIED` baseline in `coach_ai.py`).

* **Atomic Quota & Cost Controls:** Enforce server-side daily/monthly quotas with database row locking; failed provider calls must **not** decrement user quota (`PLANNED`).

### 13.3 ML Training Consent & Readiness Gate (`VERIFIED`)

* **Explicit Opt-In:** `UserProfile.ml_training_consent` defaults to `False` and can be toggled anytime in Settings (`VERIFIED` in `models.py`).

* **Minimum Data Thresholds (`GET /api/v1/ml/readiness`):** `compute_ml_readiness_report()` keeps `ml_active: false` until the platform reaches $\ge 100$ **explicitly consented users** AND $\ge 500$ **verified workout feedback events** (`VERIFIED` in `weight_planner.py`).

## 14. Nutrition Requirements

* **Calorie & Macro Engine (`VERIFIED`):** Uses Mifflin-St Jeor BMR $\times$ activity multiplier (`physiology.py`), adjusted by goal (Fat Loss deficit, Muscle Gain surplus, Recomposition/General Fitness maintenance) with safe minimum calorie floors (`>= 1200 kcal` female / `>= 1500 kcal` male reference floor; never prescribes starvation diets).

* **21 Diet Preferences & Strict Allergen Separation (`VERIFIED`):** Supports Vegetarian, Egg-Vegetarian (Eggetarian), Vegan, Jain, Sattvic, Halal, Kosher, Pescatarian, Keto, Low-Carb, High-Protein, Paleo, Mediterranean, Gluten-Free, Dairy-Free, Flexitarian, Non-Vegetarian, Other/Custom, and Prefer Not to Say — kept strictly separate from medical allergens (peanuts, tree nuts, dairy, soy, gluten, shellfish, eggs, sesame) (`VERIFIED` in `mobile-app/src/data/diets.ts`).

* **Indian & International Food Database (`PARTIAL`):** Seeded with **38 foods** via idempotent `ensure_food_catalog()` (`backend/app/seed.py`), **27 `SNAP_FOOD_KNOWLEDGE` entries**, household portion guides (`1 katori 150ml`, `1 medium roti 35g`, `1 bowl 250-300ml`), and diet/allergen-filtered *Eating Out* swaps (`GET /api/v1/diet/eating-out`). Must expand further to IFCT-reviewed provenance labels (`Verified DB` vs. `AI Estimate`) and pass physical Android QA (`PARTIAL`).

* **Meal Photo Estimation Workflow (`PLANNED`):** Compress image on device ($\le 1\text{ MB}$ JPEG/WebP) $\rightarrow$ Vision provider returns detected dishes, estimated household portions, macro ranges, and confidence indicator $\rightarrow$ User reviews/edits portions before saving to `MealLog`.

## 15. Progress and Analytics

* **Verified Existing Metrics (`VERIFIED`):** Daily calorie balance (`Goal - Food + Burn`), body weight & measurement logs (`BodyMeasurement`), daily workout streak, Brzycki 1RM Personal Records (`ExercisePersonalRecord`), muscle recovery percentages (`MuscleRecoveryState`), and 90-day consistency ledger (`ConsistencyChallengeDay`).

* **FitHub Athlete Score (FAS) (`PARTIAL` — Code & Auto-Tested; Pending Android QA):** Inspired by Freeletics' Daily Athlete Score (`help.freeletics.com/hc/en-us/articles/14322804624146`), implemented in `backend/app/engines/athlete_score.py` (`GET /api/v1/analytics/athlete-score` & `dashboard.athlete_score_summary`) and `AthleteScoreCard.tsx` across 5 weighted rolling-90-day components:

  1. **Consistency (30%):** Ratio of completed vs. planned weekly workouts over the trailing 90 days.

  2. **Strength (25%):** Normalized progression in estimated 1RM across primary compound lifts.

  3. **Volume & Endurance (20%):** Weekly completed tonnage and active minutes relative to expected baseline.

  4. **Execution & Form (15%):** Percentage of sessions completed without pain flags or excessive difficulty drops.

  5. **Habit Adherence (10%):** Daily water, steps, and sleep habit completion rate.

* **Weekly Performance Digest (`PARTIAL` — Code & Auto-Tested; Automated Monday Push Pending):** 7-day rolling digest (`weekly_digest` in `athlete_score.py`, rendered in `AthleteScoreCard.tsx`) summarizing workouts completed, active minutes, total volume lifted, PRs broken, meals logged, and weekly target adherence; automated Monday push dispatch remains `PLANNED` (`S3-02`).

## 16. Community and Engagement

* **5-Category Badge System (`VERIFIED`):** 13 verified badges across **Consistency**, **Strength**, **Endurance**, **Nutrition**, and **Community** (`backend/app/engines/badges.py`), evaluated idempotently on activity completion with zero weight-shaming or extreme-deficit triggers.

* **90-Day Consistency Challenge (`VERIFIED`):** Server-authoritative 90-day streak challenge (`consistency_challenge.py`) respecting user-configured rest days (`planned_workouts_per_week`), requiring explicit restart on missed workout days, and awarding a tamper-proof 30-day `PromotionalEntitlement` upon completion.

* **Community Feed & Kudos (`PARTIAL`):** Backend endpoints (`GET /api/v1/community`, `POST /api/v1/community/posts`, `POST /api/v1/community/posts/{post_id}/kudos`, `POST /api/v1/challenges/{challenge_id}/join`) exist (`VERIFIED`); mobile social UI, opt-in privacy controls (default private profile until user opts in), and content moderation are deferred to **Stage 3/4** (`PLANNED`).

## 17. Notifications

* **Verified Architecture (`VERIFIED`):**

  * Database models: `NotificationPreference`, `NotificationDeviceToken` (SHA-256 hashed tokens), and `NotificationEvent` (with `dedupe_key` uniqueness) (`backend/app/models.py`).

  * Engine (`backend/app/engines/notifications.py`) & Mobile Logic (`mobile-app/src/utils/notificationLogic.ts`, `src/services/notifications.ts`): Supports master toggle, category toggles, quiet hours (handling overnight wraparound e.g., `22:00` to `07:00`), automatic suppression on rest days or after today's workout is already completed, **lock-screen sensitive content redaction enabled by default**, and auth-guarded deep links (`VERIFIED` in `notifications.test.mjs`).

* **Planned Remote Push (`PLANNED`):** Wire Expo Push / Firebase Cloud Messaging (FCM) worker to dispatch server-generated `NotificationEvent` records when `remote_push_configured` is enabled in Stage 3 (`STAGE0_BASELINE_AND_BACKLOG.md`).

## 18. Authentication and User Management

* **Email / Password + JWT (`VERIFIED`):** PBKDF2-SHA256 password hashing and HS256 JWT tokens (`backend/app/security.py`). Production startup enforces high-entropy `FITHUB_JWT_SECRET` ($\ge 32$ chars) (`VERIFIED` in `config.py`).

* **Google Sign-In (`PARTIAL`):** Scaffolding exists (`oauth.py`, `SocialAuthButtons.tsx`); backend must verify Google ID tokens via Google's official token verification endpoint/keys (`aud`, `iss`, `exp`, `email_verified`) before issuing a FitHub JWT (`PLANNED` credential activation).

* **Phone Number + OTP (`PLANNED`):** India-first mobile authentication using cryptographically random 6-digit OTPs, hashed at rest, 5-minute TTL, max 3 verification attempts, 60-second resend cooldown, IP + phone rate limiting, and anti-enumeration responses (`FITHUB_PROJECT_RECOMMENDATIONS.md` §5.2).

* **Secure Account Linking (`PLANNED`):** Link Google/Phone identities to an existing `User.id` via a dedicated `UserIdentity` table only after verifying ownership of both credentials; never merge accounts blindly on unverified email strings.

* **Account Deletion & Data Export (`PARTIAL` — Code & Auto-Tested; Pending PostgreSQL & Android QA):** `DELETE /api/v1/account?confirm=DELETE` (with SQLite `PRAGMA foreign_keys=ON` enabled in `database.py`), self-service DPDP export (`GET /api/v1/account/export`), **Export My Data (JSON)** Share modal, and **Delete Account** confirmation flow in `FitHubApp.tsx` are implemented and verified in `test_fithub_platform.py` on SQLite. Pending: physical Android device test and disposable PostgreSQL cascade verification.

## 19. Freemium and Monetization

### 19.1 Feature Entitlement Matrix

| Capability | FitHub Free | FitHub Pro | Backend Enforcement & Upgrade UX |
| ----- | ----- | ----- | ----- |
| **Account, Onboarding, Profile & Unit Tools** | Full access | Full access | Never paywalled (`VERIFIED` principle). |
| **7-Day Weight Training Plan (`rules-wt-v1.0`)** | Active 7-day plan + 1 regeneration/week + basic exercise swap | Unlimited plan regenerations + full *Adapt Session* (time/equipment/sore muscles) + full version history | Enforced in `weight_planner.py` & `main.py` (`PROPOSED` quota split). |
| **Workout & PR Logging + Rest Timer** | Unlimited workout logging + top 1RM PRs | Full 1RM progression curves, muscle recovery heatmap & FitHub Athlete Score breakdown | Core logging always Free; deep analytics gated server-side. |
| **Nutrition & Indian Food Logging** | Unlimited manual food search & meal logging + calorie/macro ring | Personalized AI Indian/Global meal plans, *Eating Out* assistant & higher meal photo scans | Manual logging always Free; AI meal generation & Vision gated (`PLANNED`). |
| **AI Coach Chat** | `5` prompts / day (`VERIFIED` in `main.py`) | Higher daily/monthly allowance (exact cap `UNDECIDED`) | Atomic server-side quota check; displays upgrade sheet at limit (`VERIFIED`). |
| **Meal Photo Estimation (Vision)** | `3` scans / month (`PROPOSED` trial) | Higher monthly allowance (exact cap `UNDECIDED`) | Enforced before calling Vision provider (`PLANNED`). |
| **5-Category Badges & 90-Day Challenge** | Full access (completing 90 days grants **30-day Pro promo**) | Full access | `PromotionalEntitlement` isolated from paid tables (`VERIFIED`). |
| **B2B Gym Partner Pass Redemption** | Redeem valid gym code for `₹0` sponsored Pro | Sponsored Pro active | Verified via `gym_deals.py` (`VERIFIED`). |

### 19.2 Pricing & Subscription Lifecycle States

* **Pricing Status (`UNDECIDED`):** Existing code/tests contain `₹99/month` and `₹1,099/year` (`Pro`) and `₹1,999/month` (`Elite`) placeholders (`VERIFIED` in `seed.py`), which are **not final validated commercial prices**. Final INR pricing requires Product Owner approval after LLM/OTP unit-cost modeling (`FITHUB_PROJECT_RECOMMENDATIONS.md` §5.6).

* **Subscription Lifecycle States (`PARTIAL` in `S0-06` — initial paid/refund/cancel states implemented in `main.py`; automated renewal grace window & dispute webhooks `PLANNED`):**

  1. `free` (default)

  2. `promo_active` (30-day 90-Day Challenge reward or B2B Gym Pass; stacked cleanly after any paid term)

  3. `pending_payment` (Razorpay order/subscription created, awaiting webhook/capture)

  4. `active` (verified signature + captured payment; valid until `current_period_end`)

  5. `renewal_pending` (UPI AutoPay / e-Mandate recurring debit in progress; short 3-day grace window)

  6. `cancelled` (auto-renew disabled; retains Pro access until `current_period_end`)

  7. `payment_failed` (recurring debit failed after grace window; downgrades to `free`)

  8. `expired` (period ended without renewal; downgrades cleanly to `free`)

  9. `refunded` / `disputed` (immediate revocation upon verified refund/chargeback webhook)

## 20. Technical Architecture

### 20.1 Preserved Stack (`VERIFIED`)

Do **not** replace the existing stack (`FITHUB_PROJECT_RECOMMENDATIONS.md` §0.1 & §4):

* **Mobile Client (`mobile-app/`):** React Native `0.88.2` + Expo SDK `~58.1.3` + React `19.3.0` + TypeScript `~6.0.3`, `expo-secure-store`, `AsyncStorage`, `react-native-svg`, `expo-notifications`, `i18n-iso-countries` (`VERIFIED` in `mobile-app/package.json`).

* **Backend API (`backend/`):** Python `3.12` + FastAPI `0.115.6` + Uvicorn `0.32.1` + SQLAlchemy `2.0.36` + Alembic `1.14.0` + Pydantic `2.10.3` + PyJWT `2.10.1` (`VERIFIED` in `backend/requirements.txt`).

* **Database (`backend/app/database.py` & `backend/alembic/`):** SQLite for zero-friction local dev/tests (`VERIFIED` in pytest); **PostgreSQL 16** configured in `deploy/docker-compose.yml` (`migration & runtime validation pending`).

### 20.2 Required Technical Upgrades (Change Impact Matrix)

| Change ID | Technical Change | Why Required | Stack Compatible? | DB Migration? | External Dependency / Credentials? | Priority |
| ----- | ----- | ----- | ----- | ----- | ----- | ----- |
| **TC-01** (`S0-04`) | Explicit `EXPO_PUBLIC_API_URL` config, release localhost block, 15s request timeout & error normalization in `api.ts`. | Physical Android devices cannot reach laptop `127.0.0.1`; prevents silent hangs. | Yes | No | No | **P0** |
| **TC-02** (`S0-05`) | Enable SQLite `PRAGMA foreign_keys=ON`, reconcile `models.py` (`String(64)`) vs `sql/fithub_schema.sql`, and add Alembic migrations. | Eliminates Postgres UUID vs String(64) crash on `seed_fithub_if_empty` and enables safe schema evolution. | Yes | **Yes** (Initial Alembic baseline) | `alembic` package (free OSS) | **P0** |
| **TC-03** (`S0-06`) | Lock down `/subscriptions/switch`, integrate live Razorpay Orders/Subscriptions API, fail-closed HMAC verification & idempotent webhook ledger. | Closes critical free-Pro privilege escalation vulnerability. | Yes | **Yes** (`PaymentWebhookEvent` / order binding columns) | `razorpay` SDK + Razorpay Merchant Keys (`BLOCKED` on credentials) | **P0** |
| **TC-04** | Add `UserIdentity` & `OtpChallenge` tables + Google ID token verifier + SMS OTP adapter. | Enables passwordless India-first onboarding without duplicate accounts. | Yes | **Yes** | Google OAuth Client ID + SMS/OTP vendor (`BLOCKED` on vendor approval) | **P1** |
| **TC-05** | Provider-agnostic AI Orchestration (`CoachProvider`, `NutritionVisionProvider`) + atomic quota table/locking + object storage for meal photos. | Replaces keyword/dictionary mocks with real LLM & Vision intelligence while capping API spend. | Yes | **Yes** (`AiUsageLedger` / photo metadata) | LLM/Vision API key + S3/R2 bucket (`BLOCKED` on vendor approval) | **P1** |
| **TC-06** | Android Health Connect read-only integration (`react-native-health-connect` or Expo plugin) + deduplicated activity sync. | Enables automatic step & workout import on Android without background GPS battery drain. | Yes (requires EAS dev/preview build) | **Yes** (`ExternalActivitySync`) | Android Health Connect (no paid key; requires Play Console declaration for Play Store) | **P2** |
| **TC-07** | Sentry / crash reporting + structured JSON request logging + `i18next` localization (`en`, `hi`). | Production observability and Hindi language support. | Yes | No | Sentry DSN (free tier available) | **P1** |

## 21. Database and API Requirements

### 21.1 Database Integrity Rules (`VERIFIED` + `S0-05`)

* **Canonical Source (`PARTIAL` — `S0-05`):** `backend/app/models.py` (43 SQLAlchemy tables using `String(64)` PKs) + Alembic migrations (`backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py`, 43 tables) are established as the canonical ORM migration path; `sql/fithub_schema.sql` is marked **DEPRECATED REFERENCE ONLY** and removed from `deploy/docker-compose.yml` entrypoint mounting (`api` container runs `alembic upgrade head && uvicorn ...`). Offline SQL generation and SQLite `upgrade head` test pass; **real PostgreSQL migration validation and `sql/fithub_schema.sql` parity review remain pending**.

* **Foreign Key Enforcement:** Register an SQLAlchemy `connect` event listener in `backend/app/database.py` executing `PRAGMA foreign_keys=ON` for SQLite connections so `DELETE /api/v1/account` cascades cleanly in both SQLite and PostgreSQL.

* **Required Indexes & Constraints:** Unique constraints on `(user_id, badge_id)`, `(enrollment_id, day_number)`, `(provider, provider_subject)`, and `PaymentWebhookEvent.event_id`; composite indexes on `(user_id, created_at)` for `workout_logs`, `meal_logs`, `ai_coach_messages`, and `notification_events`.

### 21.2 API Contract Standards (`/api/v1/*`)

* Preserve existing `/api/v1/*` routes (`CODEBASE_AUDIT_AND_ARCHITECTURE.md` §3).

* **Standardized Error Envelope (`IMP-01`):** All `4xx`/`5xx` responses must return:

  ```
  {
    "error": {
      "code": "TRAINING_CATEGORY_DISABLED",
      "message": "Only Weight Training is currently enabled.",
      "request_id": "req_8f92a1b0"
    }
  }

  ```

* **Pagination:** All unbounded list endpoints (`/workouts/history`, `/meals/today` history, `/coach/history`, `/notifications`, `/community`) must accept `limit` (default `20`, max `100`) and `offset` / cursor parameters.

## 22. Security and Privacy

1. **Authentication & Token Storage (`VERIFIED` Code / `S0-07`):** Native mobile JWT storage migrated from plaintext `AsyncStorage` to `expo-secure-store ~58.0.4` (Android Keystore-backed with seamless legacy `AsyncStorage` migration and web fallback in `mobile-app/src/services/api.ts`); physical device keystore smoke test pending (`S1-01`).

2. **Authorization (IDOR Prevention):** Every endpoint accessing user profiles, workout plans, meal logs, measurements, badges, notifications, or payment orders must filter strictly by `current_user.id` (`VERIFIED` pattern in `main.py`).

3. **Rate Limiting:** Apply sliding-window rate limits on `/auth/login`, `/auth/register`, OTP send/verify, `/coach/chat`, `/meals/snap-analyze`, and `/payments/*` (`PLANNED`).

4. **Permissions Audit (`mobile-app/app.json` — `VERIFIED` Config / `S0-07`):** Unused `ACCESS_FINE_LOCATION` and `ACTIVITY_RECOGNITION` permissions have been removed (`"permissions": []`) until GPS activities or Health Connect are actively shipped in the UI.

5. **Privacy & Indian DPDP Readiness:** Provide clear purpose disclosure during onboarding, default `ml_training_consent = False`, default lock-screen notification redaction (`notifications.py`), data export (`GET /api/v1/account/export`), and full cascading account deletion (`DELETE /api/v1/account?confirm=DELETE`).

## 23. Non-Functional Requirements

| Category | Requirement & Measurable Target (`PROPOSED` Engineering Targets) |
| ----- | ----- |
| **Performance** | Local UI interactions (logging a set, switching tabs, unit conversion) `< 100ms`; p95 REST API latency `< 300ms` (excluding external LLM/Vision calls); LLM response streaming or `< 6s` timeout fallback. |
| **Offline & Poor Network** | Active workout state and unsent workout completions persist locally in storage and sync idempotently via `client_event_id` when connectivity returns; food/country/diet catalogs work 100% offline (`VERIFIED` for country/diet catalogs). |
| **Android Compatibility** | Support Android 10 (API 29) through Android 15+ (API 35) on `arm64-v8a` and `armeabi-v7a`, responsive from `360dp` compact phones to `440dp+` large phones. |
| **Reliability & Data Integrity** | Multi-step writes (workout completion + streak + badges + 90-day challenge ledger; payment verification + subscription activation) must execute inside atomic database transactions. |
| **Maintainability** | Backend pytest suite and mobile TypeScript + unit test suites must pass in CI on every commit; zero secrets committed to Git. |

## 24. India-First Requirements

* **Dietary & Cultural Inclusivity:** Full support for Vegetarian, Eggetarian, Jain (no root vegetables), Sattvic, Halal, and regional cuisines (North, South, East, West Indian staples) alongside international dishes (`VERIFIED` taxonomy in `diets.ts`).

* **Household Measurements:** Supports Indian portion units (`1 katori 150ml`, `1 medium roti 35g`, `1 bowl 250-300ml`, `1 idli`, `1 dosa`, `grams`, `ml`) and household multipliers (`0.5×`–`2×`) across the 38 seeded foods and *Eating Out* guides (`PARTIAL` — implemented & auto-tested; IFCT provenance review & Android QA pending).

* **Payments & Pricing:** All consumer and B2B gym pricing denominated in **INR (`₹`)**; Razorpay checkout supporting **UPI Intent / UPI AutoPay**, RuPay/Visa/Mastercard, and NetBanking (`PARTIAL`).

* **Language Support:** Offline English and Hindi (`Devanagari`) dictionary (`mobile-app/src/data/i18n.ts`) implemented for bottom tabs and core dashboard/diet/privacy headings (`PARTIAL`); full onboarding/modal Hindi coverage, `i18next`, Devanagari Android QA, and Hinglish comprehension in AI Coach remain `PLANNED`.

* **Low-Bandwidth Optimization:** Payload compression (GZip), on-device meal photo compression ($\le 1\text{ MB}$), and offline-first static catalogs (`countries.ts`, `diets.ts`, exercise instructions) (`PARTIAL`).

## 25. Product Roadmap (Stages 0–4)

| Stage | Objective | Key Deliverables & Exit Gate |
| ----- | ----- | ----- |
| **Stage 0 — Stabilization & Security** (`Code & SQLite Auto-Tests Complete; Live PostgreSQL & Razorpay Validation Pending`) | Make codebase safe, consistent, and device-ready. | `S0-01`–`S0-04`, `S0-07` implemented & auto-tested; `S0-05` has SQLite `PRAGMA foreign_keys=ON` + Alembic baseline (`d716f86ad5e5`, 43 tables) verified on SQLite (real PostgreSQL validation **pending**); `S0-06` closes public `/subscriptions/switch` bypass & enforces fail-closed HMAC + idempotent webhooks (live Razorpay HTTP SDK & sandbox/prod checkout **pending**). |
| **Stage 1 — Private Android Alpha** (`S1-02 Code & Auto-Tests Complete; S1-01 Physical Android QA Pending`) | Validate core Weight Training + Nutrition + Habits loop with 20–50 invited Android testers. | `S1-02` Weekly Calendar Strip (`NEW-01`), 3-Phase Guided Workout Player (`NEW-02`), and transient *Adapt Session* (`NEW-03`) implemented & auto-tested; **exit gate pending:** physical Android Expo Go & `preview` APK smoke test (`S1-01`). |
| **Stage 2 — Public Android MVP** (`S2-03/S2-04 Partially Implemented & Auto-Tested; S2-01/S2-02 Blocked on Credentials`) | Launch dependable public Android release with real AI, auth, and billing. | Expanded Indian food catalog + *Eating Out* (`S2-03`/`NEW-05`), DPDP JSON Export + Delete Account UI, and offline EN/HI dictionary (`S2-04`) implemented; **still pending/blocked:** live Google OAuth + Phone OTP (`S2-01`), live LLM/Vision AI (`S2-02`), live Razorpay HTTP checkout, Sentry crash reporting, full Hindi UI, and Android QA. |
| **Stage 3 — Retention & Monetization** (`S3-01 Partially Implemented & Auto-Tested; S3-02 Planned`) | Maximize weekly active retention and Pro conversion. | 90-day FitHub Athlete Score (`NEW-04`) & 7-day Weekly Training Digest (`S3-01`) + transient *Adapt Session* (`NEW-03`) implemented & auto-tested; **still pending:** automated Monday weekly push dispatch, FCM/Expo remote push (`S3-02`), Android Health Connect sync (`TC-06`), and Android QA. |
| **Stage 4 — Expansion** (`Deferred`) | Broaden modalities, intelligence, and platforms. | Unlock Bodyweight, HIIT, Cardio, Flexibility & Mobility, and Isometric modes; Voice AI assistant; supervised ML progression models (post 100-user / 500-feedback gate); Apple iOS release. |

## 26. Prioritized Backlog

| Task ID | Priority | Stage | Description | Status | Dependencies |
| ----- | ----- | ----- | ----- | ----- | ----- |
| **S0-04** | **P0** | Stage 0 | Configure explicit `EXPO_PUBLIC_API_URL` (emulator/LAN/preview/prod), block localhost in release builds, add 15s request timeout & retry UI in `mobile-app/src/services/api.ts`. | **`PARTIAL`** *(Implemented & auto-tested in `api.ts`/`mobile_config.test.mjs`; physical Android LAN/APK check pending `S1-01`)* | None |
| **S0-05** | **P0** | Stage 0 | Enable SQLite `PRAGMA foreign_keys=ON`, reconcile `models.py` vs `sql/fithub_schema.sql`, and create versioned Alembic migrations tested on PostgreSQL & SQLite. | **`PARTIAL`** *(SQLite FK pragma, deprecated `sql/fithub_schema.sql` header, `d716f86ad5e5` 43-table baseline, offline SQL & SQLite test complete; **real PostgreSQL migration validation still pending**)* | None |
| **S0-06** | **P0** | Stage 0 | Remove/restrict unverified `POST /api/v1/subscriptions/switch`, enforce fail-closed Razorpay HMAC verification, bind orders to `user_id`+`plan_id`, and implement idempotent webhook state updates. | **`PARTIAL`** *(Auth guard, `PaymentOrder` binding, fail-closed HMAC & idempotent webhooks implemented + pytest-tested; **live Razorpay HTTP SDK & sandbox/prod gateway testing pending credentials**)* | `S0-05` |
| **S0-07** | **P1** | Stage 0 | Migrate mobile JWT storage from `AsyncStorage` to `expo-secure-store` and audit unused permissions in `mobile-app/app.json`. | **`PARTIAL`** *(Migrated in `api.ts` & `"permissions": []` verified in `mobile_config.test.mjs`; runtime Android Keystore verification pending `S1-01`)* | `S0-04` |
| **S1-01** | **P0** | Stage 1 | Execute full physical Android device smoke test (Expo Go + `eas build -p android --profile preview`) across onboarding, Weight Training plan, workout completion, and meal logging. | **`PLANNED`** *(Pending physical Android device; `adb devices` showed 0 devices)* | `S0-04`, `S0-05`, `S0-06` |
| **S1-02** | **P1** | Stage 1 | Implement Freeletics-inspired 7-day calendar status strip (`NEW-01`) on Today dashboard and 3-phase Active Workout runner with set/rest timers (`NEW-02`). | **`PARTIAL`** *(Code & auto-tests complete across `WeeklyCalendarStrip.tsx`, `ActiveWorkoutModal.tsx`, `workoutRunner.ts`, `weight_planner.py`; physical Android QA pending `S1-01`)* | `S1-01` |
| **S2-01** | **P0** | Stage 2 | Activate live Google Sign-In token verification and implement rate-limited India Phone Number + OTP authentication with secure account linking. | **`BLOCKED`** *(Fail-closed OAuth scaffold & mock pytest complete; live OAuth credentials & India SMS/OTP gateway missing)* | OAuth & SMS vendor credentials |
| **S2-02** | **P0** | Stage 2 | Implement `CoachProvider` & `NutritionVisionProvider` adapters replacing keyword/dictionary mocks, with atomic quotas and confirmation cards. | **`BLOCKED`** *(Keyword/dictionary placeholders active; awaiting LLM/Vision vendor approval)* | LLM/Vision vendor approval |
| **S2-03** | **P1** | Stage 2 | Expand Indian & international food database with household serving units (`katori`, `roti`, `bowl`) and *Eating Out* swap guidance (`NEW-05`). | **`PARTIAL`** *(38 seeded foods, household multipliers & `GET /api/v1/diet/eating-out` implemented + auto-tested; IFCT provenance audit & Android QA pending)* | None |
| **S2-04** | **P1** | Stage 2 | Add English/Hindi localization, self-service JSON data export UI, Account Deletion UI, and Sentry crash monitoring. | **`PARTIAL`** *(DPDP JSON export, Delete UI & offline `i18n.ts` EN/HI dictionary implemented + auto-tested; full Onboarding/modal Hindi coverage, `i18next`, & Sentry pending)* | `S1-01` |
| **S3-01** | **P1** | Stage 3 | Implement FitHub Athlete Score (FAS) (`NEW-04`), Monday Weekly Training Digest, and 1-tap pre-workout *Adapt Session* sheet (`NEW-03`). | **`PARTIAL`** *(FAS, 7-day Weekly Digest & transient *Adapt Session* implemented + auto-tested; Monday automated push & Android QA pending)* | `S1-02` |
| **S3-02** | **P2** | Stage 3 | Wire remote push delivery (FCM/Expo Push) to `NotificationEvent` and implement read-only Android Health Connect sync (`TC-06`). | **`PLANNED`** | `S2-04` |
| **S4-01** | **P2** | Stage 4 | Enable remaining 5 training modes (`Bodyweight`, `HIIT`, `Cardio`, `Flexibility & Mobility`, `Isometric`) and Voice AI assistant. | **`PLANNED`** | Stage 3 |
| **S4-02** | **P3** | Stage 4 | Train & evaluate supervised ML progression model once `GET /api/v1/ml/readiness` passes `>=100` consented users and `>=500` feedback events. | **`BLOCKED`** | Consent & data thresholds |

## 27. Acceptance Criteria

| AC ID | Feature Area | Testable Acceptance Criteria (Positive, Negative & Edge Cases) |
| ----- | ----- | ----- |
| **AC-01** | Onboarding & Profile Locks | **Positive:** User completes all onboarding steps and biometric values persist accurately. **Negative:** `PATCH /api/v1/profile` attempting to change `gender` or `body_type` returns HTTP 400/422; UI displays zero padlock icons. **Edge:** `Edit Height` converts `185 cm` $\leftrightarrow$ `6 ft 1 in` without `5'12"` rounding bug. |
| **AC-02** | Training Mode Guard | **Positive:** `weight_training` generates a valid 7-day plan matching user days/week and equipment. **Negative:** Submitting `cardio`, `hiit`, `isometric`, `flexibility_mobility`, or `bodyweight` to `/api/v1/workouts/generate` or `/plan` returns HTTP 400 without silent fallback. |
| **AC-03** | Workout Feedback & Adaptation | **Positive:** Submitting `>= 2` consecutive `too_easy` ratings increases prescribed load/volume on next plan adaptation; submitting a pain flag immediately substitutes the offending exercise. **Negative:** A single `too_hard` rating does not prematurely destabilize the weekly split. |
| **AC-04** | Streak & 90-Day Challenge | **Positive:** Completing 2 workouts on the same UTC date increments `current_streak` by `1` (not `2`) and records 1 day on the 90-Day Challenge; completing Day 90 issues a 30-day `PromotionalEntitlement`. **Negative:** Missing a scheduled workout day without rest allowance breaks the 90-Day Challenge and requires explicit restart. |
| **AC-05** | Subscription & Payment Security | **Positive:** Valid Razorpay webhook with verified HMAC signature activates `UserSubscription` once. **Negative:** Calling `/subscriptions/switch` as a regular member is rejected (`403`/`404`); empty `razorpay_key_secret` or invalid signature returns `400`/`503` (fail-closed); replaying an identical `event_id` webhook is a safe no-op (`200` idempotent). |
| **AC-06** | AI Quota & Safety | **Positive:** Free user can send 5 AI Coach prompts/day; 6th prompt returns HTTP 429 with upgrade prompt. **Negative:** If the external LLM provider times out (`504`), the user's daily quota is **not** decremented; photo meal estimates are never written to `MealLog` without user confirmation. |
| **AC-07** | Privacy & Account Deletion | **Positive:** `ml_training_consent` defaults to `false`; quiet hours suppress non-critical notifications; `DELETE /api/v1/account?confirm=DELETE` cascades and deletes user data in both SQLite and PostgreSQL. **Negative:** Calling `DELETE /api/v1/account` without `confirm=DELETE` is rejected. |

## 28. QA and Testing Strategy

* **Automated Backend Suite (`backend/tests/test_fithub_platform.py`):** Covers auth, profile locks, `rules-wt-v1.0` planner, feedback adaptation, badges, 90-day challenge, notifications, fail-closed payment verification, webhook idempotency, Food/Eating Out, DPDP export, Athlete Score, and SQLite Alembic `upgrade head` (`26 passed` in SQLite TestClient at commit `a452290`; disposable PostgreSQL migration test **pending**).

* **Automated Mobile Unit & Config Suite (`mobile-app/tests/*.mjs` + `tsc --noEmit`):** Run `npm run typecheck` and `npm test` (`mobile_config.test.mjs`, `units.test.mjs`, `notifications.test.mjs`, `catalog_selection.test.mjs`) on every PR (`VERIFIED`).

* **Physical Android Device Smoke Protocol (Mandatory Gate Before External Users):**

  1. Install signed `preview` APK on physical Android device over cellular/Wi-Fi LAN.

  2. Complete full registration & 11-step onboarding (`KG`/`LB`, `CM`/`FT-IN`, India/International country, Vegetarian/Jain/Non-Veg diet).

  3. Verify `Train -> ⚙` equipment/schedule persistence and generate/view 7-day Weight Training plan.

  4. Execute workout, submit difficulty + pain feedback, and verify streak/badge/plan adaptation.

  5. Log Indian and international meals, test AI Coach quota boundary, test Razorpay sandbox checkout, and verify `DELETE /api/v1/account`.

## 29. Dependencies and Risks

| Risk ID | Risk Description | Severity | Mitigation Strategy |
| ----- | ----- | ----- | ----- |
| **RSK-01** | **Payment Settlement & B2B Gateway Integration (`S0-06` Partial):** Unverified `/subscriptions/switch` upgrades and fail-open signature bypasses are closed in code/pytest, but `payments.py` still creates local IDs without live Razorpay HTTP API calls and `/api/v1/gym/owner/pay-deal` lacks gateway signature checks. | **High (P0 before live billing)** | Keep staging/production Razorpay secrets required (`503` fail-closed), integrate live Razorpay Orders/Subscriptions SDK, and test sandbox/live webhooks before enabling real payments. |
| **RSK-02** | **PostgreSQL Migration Validation Pending (`S0-05` Partial):** Alembic baseline (`d716f86ad5e5`, 43 `String(64)` tables) passes offline SQL & SQLite tests, while deprecated `sql/fithub_schema.sql` (`uuid` PKs) has been detached from `docker-compose.yml` — however, `alembic upgrade head` has **not** yet run against a live PostgreSQL instance. | **Critical (P0 before Postgres deploy)** | Validate `alembic upgrade head` + startup + downgrade in a disposable PostgreSQL container before any staging/production Postgres deployment. |
| **RSK-03** | **LLM & SMS Variable Cost Overrun:** Unbounded AI chat, Vision scans, or SMS OTP retries could exceed solo-developer budget. | **High (P1)** | Enforce atomic server-side quotas, per-user/global spend caps, image compression, and OTP resend/IP rate limits. |
| **RSK-04** | **Google Play Billing Policy Compliance in India:** Distributing via Google Play while using external Razorpay checkout for digital subscriptions may violate Play Billing policies. | **High (P1)** | Confirm Google Play India User Choice Billing / alternative billing rules prior to Play Store upload (distinguishing direct APK distribution vs. Play Store AAB). |
| **RSK-05** | **Nutritional & Fitness Liability:** Inaccurate AI meal macros or aggressive lifting suggestions could frustrate or injure beginners. | **Medium (P1)** | Display explicit estimate disclaimers, keep beginner RPE caps and pain substitution active, and require user confirmation on all AI meal logs. |

## 30. Open Product Decisions (`UNDECIDED` — Requires Product Owner Input)

1. **Final Pro Pricing & Quotas:** Confirm exact INR monthly/annual prices (replacing `₹99/mo` and `₹1,099/yr` placeholders) and exact Free vs. Pro limits for AI Coach chat, Meal Photo Vision scans, and Workout regenerations.

2. **External Vendor Approvals:** Approve specific providers and monthly spend caps for (a) LLM + Vision AI, (b) Indian SMS/OTP gateway, (c) Production cloud hosting + PostgreSQL + object storage, and (d) Crash/analytics tooling.

3. **Profile, Notifications & Badges Polish Items:** Resolve the 6 minor UX items from the earlier audit (`Edit Height` exact decimal handling, onboarding goals parity, and weekly community notification schedule).

4. **Health Connect & Permissions Scope:** Confirm exact read-only Health Connect data types (Steps + Exercise Sessions recommended) when Stage 3 adds Health Connect (`ACCESS_FINE_LOCATION` and `ACTIVITY_RECOGNITION` have already been removed in `S0-07`).

5. **Distribution Channel Strategy:** Confirm initial distribution strictly via signed direct APK (`eas build --profile preview`) for the 20–50 user private cohort before Google Play Console submission.

## 31. Research Sources and References

### 31.1 FitHub Repository Artifacts (`VERIFIED`)

* `context/FITHUB_PROJECT_RECOMMENDATIONS.md` — Product direction, agent rules, phased roadmap, and open decisions.

* `context/CODEBASE_AUDIT_AND_ARCHITECTURE.md` — Verified file map, 43-table ORM inventory, 84 route handlers, implementation status, and risks (reconciled to `a452290`).

* `context/STAGE0_BASELINE_AND_BACKLOG.md` — Verified toolchain baseline, Stage 0–3 implementation log, auto-test results, and pending device/Postgres/vendor approvals.

* `context/README.md` — Context hub index and quick-start commands.

* `FitHub_Product_Architecture_and_Roadmap.docx` — Initial 12-app competitive synthesis and commercial architecture blueprint.

### 31.2 Freeletics Public Research Sources (Accessed December 11, 2026)

* **Official Website:** `https://www.freeletics.com/` (`VERIFIED` — platform overview, 700+ exercises, Training & Nutrition split).

* **Official Blog — Getting Started:** `https://www.freeletics.com/en/blog/posts/getting-started-with-freeletics/` (`VERIFIED` — 3-tab bottom navigation: Community, Coach, Profile; weekly calendar circles/squares; streak & Perfect Week counter; Adapt Session; Explore All categories).

* **Help Center — Get Started & Free Tier:** `https://help.freeletics.com/hc/en-us/articles/115004675229-Get-started-with-Freeletics-Training` and `https://help.freeletics.com/hc/en-us/articles/360004928220-Is-the-app-free` (`VERIFIED` — onboarding sequence and free content scope).

* **Help Center — Training Journeys & Weights:** `https://help.freeletics.com/hc/en-us/articles/360001805519-Choose-your-Freeletics-Training-Journey`, `https://help.freeletics.com/hc/en-us/articles/360001995859-Freeletics-Weights-Journeys`, `https://help.freeletics.com/hc/en-us/articles/4407778541714-Understand-Your-Weights-Training-Session`, and `https://help.freeletics.com/hc/en-us/articles/360019851400-Can-I-exclude-certain-exercises-from-my-Training-Journey` (`VERIFIED` — Dynamic Warmup, 3–5 progressive warm-up sets, un-timed working sets, intra-set weight reduction feedback, Active Cooldown, and inability to exclude individual weights exercises).

* **Help Center — Adapt Session:** `https://help.freeletics.com/hc/en-us/articles/360003933780-Adapt-your-Bodyweight-training-session` and `https://help.freeletics.com/hc/en-us/articles/4407875324818-Adapt-your-Weights-Training-Session` (`VERIFIED` — no equipment, no space, quiet mode, exclude up to 2 sore muscle groups).

* **Help Center — Daily Athlete Score (DAS), Points & Weekly Update:** `https://help.freeletics.com/hc/en-us/articles/14322804624146-The-Daily-Athlete-Score-DAS`, `https://help.freeletics.com/hc/en-us/articles/360004931040-Why-are-there-so-many-points-required-to-reach-Level-40`, `https://help.freeletics.com/hc/en-us/articles/16558820834578-What-is-Base`, and `https://help.freeletics.com/hc/en-us/articles/360014012739-Understand-Your-Weekly-Training-Update-Statistics` (`VERIFIED` — 90-day DAS across Consistency, Skill, Endurance, Strength, Speed; calendar day visual states; Monday weekly stats).

* **Help Center — Coach Chat & Nutrition:** `https://help.freeletics.com/hc/en-us/articles/360004957019-Can-I-talk-to-the-Coach`, `https://help.freeletics.com/hc/en-us/articles/115004739849-Freeletics-Nutrition-Explained`, and `https://help.freeletics.com/hc/en-us/articles/115004737365-Use-the-Eating-Out-feature` (`VERIFIED` — confirmation that Freeletics Coach has no chat interface; Nutrition is a separate app with Eating Out and ingredient swaps).

* **Help Center — Lifetime Access & Health Sync:** `https://help.freeletics.com/hc/en-us/articles/14314749801106-Freeletics-Lifetime-Access-LTA` and `https://help.freeletics.com/hc/en-us/articles/15550274001554-Sync-workout-data-from-other-apps` (`VERIFIED` — LTA excluded in India; Apple Health, Health Connect, and Strava sync).

* **Third-Party Comparative UX Analysis:** `https://coachconnect.fit/guides/coachconnect-vs-freeletics/` (Aug 20, 2026) and `https://uxdesign.cc/freeletics-ux-a-refinement-study-case-d1b9c4240c63` (`VERIFIED` third-party UX analysis confirming self-reported rating adaptation vs. HRV).

## 32. Glossary

* **Alembic:** Schema migration tool for SQLAlchemy used to version and apply database changes safely (`S0-05`).

* **Brzycki Formula:** Deterministic 1-Repetition Maximum (1RM) estimation formula ($\text{1RM} = w / (1.0278 - 0.0278 \times r)$) implemented in `backend/app/engines/physiology.py`.

* **DAS / FAS:** Freeletics' *Daily Athlete Score* (90-day 5-pillar fitness score) and FitHub's proposed *FitHub Athlete Score* (`NEW-04`).

* **DPDP Act:** India's Digital Personal Data Protection framework governing consent, purpose limitation, data export, and erasure.

* **Health Connect:** Android's unified on-device health & fitness data API for reading/writing steps, workouts, and biometrics across fitness apps.

* **IDOR:** Insecure Direct Object Reference — a security vulnerability prevented by enforcing `user_id == current_user.id` on all resource queries.

* **Mifflin-St Jeor:** Standard predictive equation for Basal Metabolic Rate (BMR) implemented in `backend/app/engines/physiology.py`.

* **RPE:** Rate of Perceived Exertion (`1–10` effort scale used in `rules-wt-v1.0` to keep beginner strength sessions safe).

* **`rules-wt-v1.0`:** FitHub's current deterministic, versioned 7-day Weight Training planner and feedback adaptation engine (`backend/app/engines/weight_planner.py`).