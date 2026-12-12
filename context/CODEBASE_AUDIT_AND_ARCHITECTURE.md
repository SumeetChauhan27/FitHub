# FitHub — Codebase Audit & Architecture Context

> **Updated Date:** 2026-12-11 (Stage 0–1 Complete + Stage 2 S2-03/S2-04 + Stage 3 S3-01 FitHub Athlete Score & Weekly Digest)
> **Repository Commit:** `70e3768` (`main...origin/main`)
> **Rule:** Every path, symbol, endpoint, and behavior below was directly verified in the repository source files.

---

## 1. Repository File Map

| Path | Role |
|---|---|
| [README.md](file:///d:/downloads/All/december-26/fithub/README.md) | Project overview and Windows quick-start instructions |
| [.gitignore](file:///d:/downloads/All/december-26/fithub/.gitignore) | Ignores `.venv/`, `node_modules/`, `__pycache__/`, `.pytest_cache/`, `*.db`, `.env*`, `deliverables/` |
| [START_FITHUB.bat](file:///d:/downloads/All/december-26/fithub/START_FITHUB.bat) | Calls `scripts/run-fithub.bat` |
| [scripts/run-fithub.bat](file:///d:/downloads/All/december-26/fithub/scripts/run-fithub.bat) | Creates external venv at `%USERPROFILE%\.venvs\fithub`, installs `backend/requirements.txt`, starts Uvicorn on `127.0.0.1`, opens browser |
| [scripts/run-tests.bat](file:///d:/downloads/All/december-26/fithub/scripts/run-tests.bat) | Runs `pytest tests/test_fithub_platform.py -v` inside `%USERPROFILE%\.venvs\fithub` |
| [scripts/setup-windows.bat](file:///d:/downloads/All/december-26/fithub/scripts/setup-windows.bat) | Writes `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000` to `mobile-app/.env` and runs `npm install` |
| [scripts/launcher_utils.py](file:///d:/downloads/All/december-26/fithub/scripts/launcher_utils.py) | Finds free local port and polls `/api/v1/health` before opening browser |
| [backend/requirements.txt](file:///d:/downloads/All/december-26/fithub/backend/requirements.txt) | Python dependencies (`fastapi==0.115.6`, `uvicorn[standard]==0.32.1`, `sqlalchemy==2.0.36`, `pydantic==2.10.3`, `pyjwt==2.10.1`, `cryptography==44.0.0`, `psycopg2-binary==2.9.10`, `alembic==1.14.0`, `pytest==8.3.4`, etc.) |
| [backend/app/config.py](file:///d:/downloads/All/december-26/fithub/backend/app/config.py) | `Settings` loaded via `os.getenv` (`app_env`, `database_url`, `jwt_secret`, `cors_origins`, `allow_demo_profiles` defaulting `false`, plus optional social OAuth client IDs) + `model_post_init` staging/production guards |
| [backend/app/database.py](file:///d:/downloads/All/december-26/fithub/backend/app/database.py) | SQLAlchemy `engine` (with SQLite `PRAGMA foreign_keys=ON` listener), `SessionLocal`, `Base`, `get_db()` |
| [backend/app/models.py](file:///d:/downloads/All/december-26/fithub/backend/app/models.py) | 42 SQLAlchemy ORM tables using `String(64)` primary keys (`PaymentOrder`, `PaymentWebhookEvent`, `UserOAuthIdentity`, `UserProfile`, `WorkoutPlan`, `PlannedWorkoutSession`, `WorkoutFeedbackEvent`, `PlanAdaptationEvent`, `BadgeDefinition`, `UserBadge`, `ConsistencyChallengeEnrollment`, `ConsistencyChallengeDay`, `PromotionalEntitlement`, `NotificationPreference`, `NotificationDeviceToken`, `NotificationEvent`, etc.) |
| [backend/app/schemas.py](file:///d:/downloads/All/december-26/fithub/backend/app/schemas.py) | Pydantic v2 request schemas (including onboarding fields on `RegisterRequest` / `ProfileUpdateRequest`) |
| [backend/app/security.py](file:///d:/downloads/All/december-26/fithub/backend/app/security.py) | PBKDF2-SHA256 password hashing, HS256 JWT encode/decode, `get_current_user`, `require_studio_admin`, `require_platform_admin` |
| [backend/app/seed.py](file:///d:/downloads/All/december-26/fithub/backend/app/seed.py) | `seed_fithub_if_empty()` & `ensure_exercise_catalog()`: 4 plans, 38 exercises spanning all 6 training categories, 27 foods, 6 classes, 3 human coaches, 3 challenges, 2 routines, 6 `demo-*` users, 2 B2B gym deals, 3 gym passes |
| [backend/app/main.py](file:///d:/downloads/All/december-26/fithub/backend/app/main.py) | FastAPI app (`lifespan`, CORS, security headers, 61 route handlers across `/api/v1/*` and `/`) |
| [backend/app/engines/coach_ai.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/coach_ai.py) | Rule/keyword-based AI coach reply generator (`generate_coach_reply`) |
| [backend/app/engines/nutrition_ai.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/nutrition_ai.py) | Regional diet plan builder (`generate_personalized_diet_plan`), keyword meal analyzer (`analyze_snap_plate`), calorie equation |
| [backend/app/engines/physiology.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/physiology.py) | Mifflin-St Jeor BMR/TDEE/macro calculator, Brzycki 1RM, live muscle recovery decay/recovery |
| [backend/app/engines/workout_ai.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/workout_ai.py) | Strict Weight-Training-only scope validation (`validate_requested_training_scope`), training section grouping (`build_training_sections`), and adaptive workout selection (`generate_adaptive_workout`) |
| [backend/app/engines/weight_planner.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/weight_planner.py) | Deterministic rules-based 7-day Weight Training planner (`rules-wt-v1.0`), feedback threshold adaptation, pain substitution, skip without stacking, exercise swap, version restore, and `compute_ml_readiness_report()` |
| [backend/app/engines/payments.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/payments.py) | 2% fee calculator, local order ID generator (`order_fh_*`), HMAC signature helpers |
| [backend/app/engines/gym_deals.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/gym_deals.py) | Partner/pass code generators and B2B gym bulk deal pricing math |
| [backend/app/engines/badges.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/badges.py) | Five-category badge catalog, real metrics aggregator, and idempotent evaluator |
| [backend/app/engines/consistency_challenge.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/consistency_challenge.py) | Server-authoritative 90-day challenge day evaluator, timezone helpers, and idempotent 30-day Pro promo entitlement |
| [backend/app/engines/notifications.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/notifications.py) | Notification preferences, quiet hours wraparound logic, rest/completed-day suppression, lock-screen redaction, SHA-256 token hashing |
| [backend/app/engines/athlete_score.py](file:///d:/downloads/All/december-26/fithub/backend/app/engines/athlete_score.py) | 90-day 5-pillar FitHub Athlete Score (FAS), tier/level progression & 7-day Weekly Training Digest (`fithub-fas-v1`) |
| [backend/tests/test_fithub_platform.py](file:///d:/downloads/All/december-26/fithub/backend/tests/test_fithub_platform.py) | 26 `TestClient` integration tests covering Stage 0–3 (`S0`, `S1-02`, `S2-03`/`S2-04`, `S3-01`) + Alembic, OAuth, Weight Training & billing security |
| [backend/web/index.html](file:///d:/downloads/All/december-26/fithub/backend/web/index.html) | Interactive single-file web preview & companion studio served at `/` |
| [mobile-app/package.json](file:///d:/downloads/All/december-26/fithub/mobile-app/package.json) | Expo `^58.1.1`, React Native `0.88.1`, React `19.3.0`, AsyncStorage `2.2.0`, `react-native-safe-area-context`, `react-native-svg` `15.16.0`, TypeScript `~6.0.3` (upgraded from SDK 53 for Expo Go SDK 58 compatibility) |
| [mobile-app/app.json](file:///d:/downloads/All/december-26/fithub/mobile-app/app.json) | App ID `com.fithub.app`, scheme `fithub`, dark mode, `ACCESS_FINE_LOCATION` + `ACTIVITY_RECOGNITION` |
| [mobile-app/eas.json](file:///d:/downloads/All/december-26/fithub/mobile-app/eas.json) | EAS profiles (`development`, `preview` APK, `production` app-bundle) |
| [mobile-app/App.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/App.tsx) | Root entry wrapping `FitHubApp` in `SafeAreaProvider` |
| [mobile-app/src/services/api.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/services/api.ts) | `AsyncStorage` token helpers + `fetch` wrapper (`EXPO_PUBLIC_API_URL` or `http://127.0.0.1:8000`) |
| [mobile-app/src/screens/OnboardingFlow.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/screens/OnboardingFlow.tsx) | 3-slide welcome carousel, privacy consent, 12-step guided onboarding (searchable 250-country dropdown, grouped searchable diet dropdown), AI plan curve, unified 6-category multi-select Journey screen, reminders & signup |
| [mobile-app/src/screens/FitHubApp.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/screens/FitHubApp.tsx) | 5-tab UI (`today`, `train`, `diet`, `coach`, `profile`), searchable country & diet dropdowns, 6-category training type generator, read-only baseline without padlock icons, `Edit Height` modal, 5-category badges, 90-day challenge & notifications inbox |
| [mobile-app/src/data/countries.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/data/countries.ts) | 250-entry ISO 3166-1 alpha-2 country catalog (`i18n-iso-countries`), alias search & legacy region fallback |
| [mobile-app/src/data/diets.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/data/diets.ts) | Organized 21-option diet catalog (`Other / Custom`, `Prefer not to say`, allergen separation) |
| [mobile-app/src/data/trainingCategories.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/data/trainingCategories.ts) | 6 training categories (`weight_training` enabled; `cardio`, `isometric`, `hiit`, `flexibility_mobility`, `bodyweight` disabled `"Coming soon"`), `sanitizeTrainingCategorySelection` & legacy mapper |
| [mobile-app/src/data/i18n.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/data/i18n.ts) | Offline English/हिन्दी (`EN`/`HI`) dictionary, `translateText()`, and `HOUSEHOLD_PORTION_PRESETS` |
| [mobile-app/src/components/SearchableSelectModal.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/components/SearchableSelectModal.tsx) | Virtualized searchable bottom-sheet dropdown modal with empty/loading/error states |
| [mobile-app/src/components/TrainingCategoryCard.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/components/TrainingCategoryCard.tsx) | Accessible selectable card with vector graphic, focus, examples, highlight border & checkmark |
| [mobile-app/src/components/WeeklyCalendarStrip.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/components/WeeklyCalendarStrip.tsx) | 7-day interactive weekly calendar strip with `STREAK`, `PERFECT WEEK` badge, and day-state markers |
| [mobile-app/src/components/ActiveWorkoutModal.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/components/ActiveWorkoutModal.tsx) | 3-phase guided workout player (Dynamic Warmup + transient adapt, un-timed working sets + Rest Timer + `Too Heavy? Lighten` + `AsyncStorage` draft recovery, Active Cooldown, completion feedback) |
| [mobile-app/src/components/AthleteScoreCard.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/components/AthleteScoreCard.tsx) | 90-day 5-pillar FitHub Athlete Score & 7-day Weekly Training Digest card (`NEW-04` / `S3-01`) |
| [mobile-app/src/utils/workoutRunner.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/utils/workoutRunner.ts) | Pure helpers `deriveWeeklyCalendarDayState()` and `computeReducedSetWeightKg()` |
| [mobile-app/tests/catalog_selection.test.mjs](file:///d:/downloads/All/december-26/fithub/mobile-app/tests/catalog_selection.test.mjs) | Node tests for 250 ISO countries, diet options, custom strings & 6-category multi-select logic |
| [mobile-app/src/utils/units.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/utils/units.ts) | Shared imperial/metric conversion and validation utilities (`cm <-> ft/in`, `kg <-> lb`, range validators) |
| [mobile-app/src/utils/notificationLogic.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/utils/notificationLogic.ts) | Pure local reminder scheduler gating, quiet hours check, and auth-guarded deep link resolver |
| [mobile-app/src/services/notifications.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/services/notifications.ts) | `expo-notifications` permission, Android channel, local reminder scheduler, and response listener |
| [mobile-app/tests/notifications.test.mjs](file:///d:/downloads/All/december-26/fithub/mobile-app/tests/notifications.test.mjs) | Node unit tests for notification quiet hours, opt-outs, rest days, privacy redaction, and deep links |
| [mobile-app/tests/units.test.mjs](file:///d:/downloads/All/december-26/fithub/mobile-app/tests/units.test.mjs) | Unit conversion accuracy, rounding carry (`5'12"` prevention), and validation tests |
| [mobile-app/tests/mobile_config.test.mjs](file:///d:/downloads/All/december-26/fithub/mobile-app/tests/mobile_config.test.mjs) | Node assertions on `app.json`, `eas.json`, `sql/fithub_schema.sql`, `FitHubApp.tsx`, and `OnboardingFlow.tsx` |
| [sql/fithub_schema.sql](file:///d:/downloads/All/december-26/fithub/sql/fithub_schema.sql) | Standalone PostgreSQL/Supabase DDL with `uuid` PKs and RLS enabled (no policies) |
| [deploy/Dockerfile](file:///d:/downloads/All/december-26/fithub/deploy/Dockerfile) | Python 3.12-slim container running `uvicorn app.main:app --host 0.0.0.0 --port 8000` |
| [deploy/docker-compose.yml](file:///d:/downloads/All/december-26/fithub/deploy/docker-compose.yml) | Postgres 16 + API service; mounts `sql/fithub_schema.sql` into `/docker-entrypoint-initdb.d/` |
| [deploy/.env.example](file:///d:/downloads/All/december-26/fithub/deploy/.env.example) | Placeholder environment variables for Postgres, JWT, demo flag, and Razorpay |

---

## 2. Subsystem Architecture & Verified Findings

### 2.1 Startup & Configuration
- **Backend (`backend/app/main.py` & `config.py`):**
  - `lifespan()` calls `get_settings()`, `Base.metadata.create_all(bind=engine)`, and `seed_fithub_if_empty(db)` on startup.
  - `FITHUB_ENV` defaults to `"development"` (valid: `development`, `test`, `staging`, `production`).
  - `FITHUB_ALLOW_DEMO_PROFILES` defaults to `"false"`. `Settings.model_post_init` rejects `allow_demo_profiles=True` when `app_env` is `staging` or `production`.
  - `FITHUB_JWT_SECRET` uses the dev fallback only in `development`/`test`; `staging`/`production` reject missing, default, placeholder (`replace-with-*`, `change-me*`), short (`< 32` chars), or low-entropy (`< 8` unique chars) secrets.
  - `FITHUB_CORS_ORIGINS` defaults to local dev origins (`localhost:8000`, `127.0.0.1:8000`, `localhost:8081`, `127.0.0.1:8081`, `localhost:19006`) in `development`/`test` and `[]` (native mobile-only) in `staging`/`production`. Wildcard `*` is rejected in `staging`/`production`, and `production` requires `https://` origins. `configure_cors_and_security()` sets explicit methods/headers and conditional HSTS on HTTPS production requests.
- **Mobile (`mobile-app/src/screens/FitHubApp.tsx` & `src/services/api.ts`):**
  - `bootstrap()` checks `AsyncStorage` key `fithub_mobile_token`. When missing (or after 401), it enters `"unauthenticated"` and renders the Sign In / Create Account screen (no auto demo login; dev demo accounts only appear in `__DEV__` when backend explicitly opts into `FITHUB_ALLOW_DEMO_PROFILES=true`).
  - `API_BASE` defaults to `"http://127.0.0.1:8000"` when `EXPO_PUBLIC_API_URL` is unset (pending S0-04). `apiRequest` throws `ApiError` with status and clears the stored token on HTTP 401 outside `/api/v1/auth/*`.

### 2.2 Authentication & Roles
- Roles in `models.py`: `member`, `coach`, `gym_owner`, `studio_admin`.
- Implemented auth endpoints: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/auth/demo-profiles` (404 unless `is_demo_allowed`), `POST /api/v1/auth/demo-login/{user_id}` (404 unless `is_demo_allowed` and `demo-%` user ID), `DELETE /api/v1/account?confirm=DELETE`.
- `mobile-app` implements a full multi-step onboarding flow (`OnboardingFlow.tsx`), Sign In, Sign Out, and Profile editing (`FitHubApp.tsx`); permanent baseline fields (`gender`, `biological_sex_ref`, `body_type`) remain locked after onboarding on both UI (clean read-only cards without padlock icons) and backend (`PATCH /api/v1/profile`, `POST /api/v1/diet/plan`), while `height_cm` (via explicit confirmation modal), `age`, `weight_kg`, `target_weight_kg`, `primary_goal`, `fitness_level`, `diet_preference`, `workout_days_per_week`, and `reminders_enabled` remain editable. Account deletion UI, Google Sign-In, and Phone OTP remain pending.

### 2.3 Database & Schema Drift
- `backend/app/database.py` connects to SQLite (`sqlite:///./fithub.db`) by default without executing `PRAGMA foreign_keys=ON`, so `ondelete="CASCADE"` on `User` children is not enforced by SQLite during `DELETE /api/v1/account`.
- **Critical schema drift:** `sql/fithub_schema.sql` defines `uuid` primary/foreign keys (`default gen_random_uuid()`), whereas `backend/app/models.py` defines `String(64)` PKs (`usr-*`, `demo-*`, `gym-*`, `gp-*`). Running `seed_fithub_if_empty` against a Postgres database initialized from `sql/fithub_schema.sql` (as configured in `deploy/docker-compose.yml`) will fail on UUID type mismatches.
- `sql/fithub_schema.sql` enables Row Level Security (`enable row level security`) on 20 tables (lines 383–402) without defining any RLS policies.
- No Alembic migrations exist.

### 2.4 AI & Nutrition Engines
- **Coach (`backend/app/engines/coach_ai.py`):** Purely deterministic keyword matching (`chest pain`, `400 kcal`, `prescribe`, `protein`/`meal`, `yoga`/`sleep`, `workout`/`sore`, fallback snapshot). No LLM API client exists.
- **Coach Quota (`backend/app/main.py` lines 189–199, 1223–1242):** Free tier allows 5 user messages/day (`free_ai_coach_daily_limit = 5`). Pro/Elite return `unlimited: True`. Note: `_ai_quota_info` combines local `dt.date.today()` with UTC timezone for `today_start` and has no database lock for concurrent requests.
- **Snap Meal Analyzer (`backend/app/engines/nutrition_ai.py`):** `analyze_snap_plate()` matches keywords in `plate_description` against a 15-item `SNAP_FOOD_KNOWLEDGE` dictionary (or returns a generic 380 kcal fallback). No image upload, vision model, or quota check is implemented.
- **Physiology & Adaptive Workouts (`physiology.py`, `workout_ai.py`):** Deterministic Mifflin-St Jeor BMR/TDEE, body-type macro splits, Brzycki 1RM, recovery % decay/recovery, and rule-based exercise selection.

### 2.5 Payments, Subscriptions, & B2B Gym Deals
- `POST /api/v1/subscriptions/switch` (`main.py` lines 583–591) lets any authenticated user switch `user.subscription_tier` to any plan (`plan-pro-monthly`, `plan-pro-annual`, `plan-elite-coach`) with `provider="direct"` and zero payment verification.
- `POST /api/v1/payments/checkout/create-order` (`payments.py` lines 19–36) generates random local hex IDs (`order_fh_*`, `sub_fh_*`) and does **not** call Razorpay's API even if keys are set.
- `POST /api/v1/payments/checkout/verify` (`main.py` lines 649–713):
  - `verify_gateway_signature` (`payments.py` lines 39–44) returns `True` if `secret` is empty, and `main.py` line 656 skips verification when `settings.razorpay_key_secret` is empty.
  - Does not verify that `order_id` was issued to the current `user.id` for `plan.id`, nor prevent replay of `payment_id`/`order_id`.
- `POST /api/v1/payments/webhook` (`main.py` lines 726–734) checks `X-Razorpay-Signature` (returning `503` if `razorpay_webhook_secret` is unset) and returns `{"status": "webhook_verified"}` without parsing events, deduplicating event IDs, or updating subscriptions/mandates.
- `POST /api/v1/gym/owner/pay-deal` (`main.py` lines 1705–1774) records a `PaymentMandate`, `PaymentTransaction`, and marks `gym.payment_status` as `"paid_live"` (if Razorpay env vars exist) or `"paid_sandbox"` without gateway verification.

---

## 3. Verified API Endpoint Inventory (`backend/app/main.py`)

- **Web & Health:** `GET /`, `GET /favicon.ico`, `GET /api/v1/health`
- **Auth & Account:** `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/auth/demo-profiles`, `POST /api/v1/auth/demo-login/{user_id}`, `DELETE /api/v1/account`
- **Subscriptions & Payments:** `GET /api/v1/subscriptions/plans`, `POST /api/v1/subscriptions/switch`, `GET /api/v1/payments/status`, `POST /api/v1/payments/checkout/create-order`, `POST /api/v1/payments/checkout/verify`, `POST /api/v1/payments/mandate/cancel`, `POST /api/v1/payments/webhook`
- **Profile & Dashboard:** `GET /api/v1/dashboard`, `PATCH /api/v1/profile`, `POST /api/v1/womens-wellness`
- **Training & Activities:** `GET /api/v1/training/sections`, `POST /api/v1/workouts/generate`, `POST /api/v1/workouts/complete`, `GET /api/v1/workouts/history`, `POST /api/v1/routines`, `GET /api/v1/exercises`, `GET /api/v1/gps-activities`, `POST /api/v1/gps-activities`, `GET /api/v1/classes`, `POST /api/v1/classes/{class_id}/book`
- **Nutrition & Habits:** `GET /api/v1/diet/plan`, `POST /api/v1/diet/plan`, `GET /api/v1/foods`, `GET /api/v1/meals/today`, `POST /api/v1/meals/log`, `DELETE /api/v1/meals/{meal_id}`, `POST /api/v1/meals/snap-analyze`, `POST /api/v1/habits`, `GET /api/v1/measurements`, `POST /api/v1/measurements`
- **Coaches & Community:** `GET /api/v1/coach/history`, `POST /api/v1/coach/chat`, `GET /api/v1/coaches/human`, `POST /api/v1/coaches/book`, `GET /api/v1/community`, `POST /api/v1/community/posts`, `POST /api/v1/community/posts/{post_id}/kudos`, `POST /api/v1/challenges/{challenge_id}/join`
- **Studio CMS & B2B Gym Admin/Owner/Member:** `GET /api/v1/studio/overview`, `POST /api/v1/studio/exercises`, `POST /api/v1/studio/foods`, `POST /api/v1/studio/classes`, `GET /api/v1/admin/gym-deals`, `POST /api/v1/admin/gym-deals`, `PATCH /api/v1/admin/gym-deals/{gym_id}`, `DELETE /api/v1/admin/gym-deals/{gym_id}`, `GET /api/v1/gym/owner/dashboard`, `POST /api/v1/gym/owner/passes/generate`, `POST /api/v1/gym/owner/members/assign`, `POST /api/v1/gym/owner/members/{membership_id}/revoke`, `POST /api/v1/gym/owner/pay-deal`, `GET /api/v1/gym/member/status`, `POST /api/v1/gym/member/redeem`

---

## 4. Implementation Status Summary

| Capability | Status |
|---|---|
| Email/password + JWT auth (backend) | **Implemented** |
| Demo profile switcher | **Gated (opt-in dev/test only; disabled by default, rejected in staging/prod)** |
| Mobile Onboarding, Sign-In, Profile Lock & 5-Tab UI | **Implemented (guided 12-step onboarding + permanent-field locks; account deletion UI pending)** |
| Google Sign-In & Phone OTP | **Missing** |
| Core Workout, Diet Plan, Habits, Meals, Measurements APIs | **Implemented** |
| AI Coach & Snap Meal Analyzer | **Mocked / Rule-based** |
| Razorpay Checkout, Webhooks, & B2B Deal Settlement | **Mocked / Insecure** |
| PostgreSQL + Versioned Migrations | **Partial / Diverged** (`models.py` vs `fithub_schema.sql`) |
| Android Health Connect / Wearables | **Missing** |
| Hindi / Hinglish Localization | **Missing** |
| Automated Backend & Mobile Config Tests | **Verified passing locally (SQLite + mocks)** |
| Physical Android Device / EAS APK Validation | **Not verified** |

---

## 5. Top 10 Risks (Priority Order)

1. **P0 — Client-side free Pro/Elite upgrade:** `POST /api/v1/subscriptions/switch` and `POST /api/v1/gym/owner/pay-deal` grant paid tiers/paid status without payment verification.
2. **P0 — Payment signature fails open:** `verify_gateway_signature` returns `True` when `secret` is empty; `checkout/verify` skips signature checks if `razorpay_key_secret` is unset; `payments/webhook` does not update state or enforce idempotency.
3. **Resolved in S0-02 (was P0 — Demo auth defaults on + mobile auto-login):** `FITHUB_ALLOW_DEMO_PROFILES` now defaults to `false`, staging/production reject `true`, and `FitHubApp.tsx` / `web/index.html` no longer auto-login to demo profiles. Remaining note: `seed.py` still seeds `demo-*` accounts with default password `fithub123` on empty DBs.
4. **Resolved in S0-03 (was P0 — Hardcoded JWT fallback secret & no env guard):** `staging`/`production` now fail startup if `FITHUB_JWT_SECRET` is missing, default, placeholder, `< 32` chars, or low-entropy.
5. **P0 — SQLite vs. PostgreSQL schema incompatibility:** `sql/fithub_schema.sql` (`uuid` PKs, RLS without policies) conflicts with `models.py` (`String(64)` IDs), and `create_all()` is used instead of migrations.
6. **Resolved in S0-03 (was P0 — Wildcard CORS):** Replaced `allow_origins=["*"]` with explicit `FITHUB_CORS_ORIGINS` allowlists (local origins in dev/test, empty or `https://`-only in production).
7. **P0 — Localhost mobile API fallback:** `api.ts` defaults to `http://127.0.0.1:8000`, which breaks on physical Android devices and APKs.
8. **P1 — SQLite FK cascades disabled:** `database.py` does not enable `PRAGMA foreign_keys=ON` for SQLite.
9. **P1 — Missing mobile error/timeout/offline/auth UX:** `api.ts` has no timeouts and `FitHubApp.tsx` silently catches errors in multiple user actions.
10. **P1 — Unmetered `snap-analyze`, non-atomic AI quota, unused Android permissions:** `snap-analyze` lacks quota/tier checks; `_ai_quota_info` mixes local date with UTC; `app.json` declares `ACCESS_FINE_LOCATION` and `ACTIVITY_RECOGNITION` without implemented flows.
