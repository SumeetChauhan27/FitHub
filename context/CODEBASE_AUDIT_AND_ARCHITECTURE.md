# FitHub — Codebase Audit & Architecture Context

> **Updated Date:** 2026-12-12 (Reconciled to `test` baseline commit `a452290`: Stages 0–3 implementation & auto-tests; physical Android QA, live PostgreSQL migration test, and external credentials pending)
> **Repository Commit:** `a452290` (`test...origin/test`; `main` untouched at `70e3768`)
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
| [backend/app/models.py](file:///d:/downloads/All/december-26/fithub/backend/app/models.py) | 43 SQLAlchemy ORM tables using `String(64)` primary keys (`PaymentOrder`, `PaymentWebhookEvent`, `UserOAuthIdentity`, `UserProfile`, `WorkoutPlan`, `PlannedWorkoutSession`, `WorkoutFeedbackEvent`, `PlanAdaptationEvent`, `BadgeDefinition`, `UserBadge`, `ConsistencyChallengeEnrollment`, `ConsistencyChallengeDay`, `PromotionalEntitlement`, `NotificationPreference`, `NotificationDeviceToken`, `NotificationEvent`, etc.) |
| [backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py](file:///d:/downloads/All/december-26/fithub/backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py) | Initial Alembic schema migration creating all 43 canonical tables (offline SQL & SQLite `upgrade head` tested; PostgreSQL run pending) |
| [backend/app/schemas.py](file:///d:/downloads/All/december-26/fithub/backend/app/schemas.py) | Pydantic v2 request schemas (including onboarding fields and `allergies` on `RegisterRequest` / `ProfileUpdateRequest`) |
| [backend/app/security.py](file:///d:/downloads/All/december-26/fithub/backend/app/security.py) | PBKDF2-SHA256 password hashing, HS256 JWT encode/decode, `get_current_user`, `require_studio_admin`, `require_platform_admin` |
| [backend/app/seed.py](file:///d:/downloads/All/december-26/fithub/backend/app/seed.py) | `seed_fithub_if_empty()`, `ensure_exercise_catalog()`, `ensure_food_catalog()`: 4 plans, 46 exercises spanning all 6 training categories, 38 foods, 6 classes, 3 human coaches, 3 challenges, 2 routines, 6 `demo-*` users, 2 B2B gym deals, 3 gym passes |
| [backend/app/main.py](file:///d:/downloads/All/december-26/fithub/backend/app/main.py) | FastAPI app (`lifespan`, CORS, security headers, 84 route handlers across `/api/v1/*` and `/`) |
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
| [mobile-app/package.json](file:///d:/downloads/All/december-26/fithub/mobile-app/package.json) | Expo `~58.1.3`, React Native `0.88.2`, React `19.3.0`, AsyncStorage `2.2.0`, `expo-secure-store ~58.0.4`, `react-native-safe-area-context`, `react-native-svg` `15.16.0`, TypeScript `~6.0.3` |
| [mobile-app/app.json](file:///d:/downloads/All/december-26/fithub/mobile-app/app.json) | App ID `com.fithub.app`, scheme `fithub`, dark mode, `android.permissions: []` (`usesAppleSignIn: true`) |
| [mobile-app/eas.json](file:///d:/downloads/All/december-26/fithub/mobile-app/eas.json) | EAS profiles (`development`, `preview` APK, `production` app-bundle) |
| [mobile-app/App.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/App.tsx) | Root entry wrapping `FitHubApp` in `SafeAreaProvider` |
| [mobile-app/src/services/api.ts](file:///d:/downloads/All/december-26/fithub/mobile-app/src/services/api.ts) | `expo-secure-store` (native) + `AsyncStorage` (web) token helpers, `resolveApiConfig()`, release localhost block & 15s `AbortController` `fetch` wrapper |
| [mobile-app/src/screens/OnboardingFlow.tsx](file:///d:/downloads/All/december-26/fithub/mobile-app/src/screens/OnboardingFlow.tsx) | 3-slide welcome carousel, privacy consent, 11-step guided onboarding (searchable 250-country dropdown, grouped searchable diet dropdown, Weight-Training-only 6-category view, reminders & signup; Slide 11 Equipment/Schedule/Safety relocated to `WeightTrainingSettingsModal`) |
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
| [sql/fithub_schema.sql](file:///d:/downloads/All/december-26/fithub/sql/fithub_schema.sql) | Legacy/deprecated PostgreSQL/Supabase DDL (`uuid` PKs + RLS enabled with 0 policies; detached from `docker-compose.yml` in S0-05) |
| [deploy/Dockerfile](file:///d:/downloads/All/december-26/fithub/deploy/Dockerfile) | Python 3.12-slim container running `uvicorn app.main:app --host 0.0.0.0 --port 8000` |
| [deploy/docker-compose.yml](file:///d:/downloads/All/december-26/fithub/deploy/docker-compose.yml) | Postgres 16 + API service running `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000` |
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
  - `bootstrap()` checks `getStoredToken()` (`expo-secure-store` on native, `AsyncStorage` on web with seamless migration). When missing (or after 401), it enters `"unauthenticated"` and renders Onboarding / Sign In (no auto demo login; dev demo accounts only appear in `__DEV__` when backend explicitly opts into `FITHUB_ALLOW_DEMO_PROFILES=true`).
  - `resolveApiConfig()` blocks empty, `127.0.0.1`, `localhost`, and `your_pc_ip` URLs in release (`!__DEV__`) builds, infers Metro LAN host in dev, enforces a 15s `AbortController` timeout, and normalizes `error.message` & `detail` responses.

### 2.2 Authentication & Roles
- Roles in `models.py`: `member`, `coach`, `gym_owner`, `studio_admin` (`platform_admin` check used for paid `/subscriptions/switch`).
- Implemented auth/account endpoints: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `GET /api/v1/auth/me`, `GET /api/v1/auth/oauth/providers`, `POST /api/v1/auth/oauth/login` (fail-closed without provider config), `GET /api/v1/auth/demo-profiles`, `POST /api/v1/auth/demo-login/{user_id}`, `GET /api/v1/account/export` (DPDP JSON export), `DELETE /api/v1/account?confirm=DELETE`.
- `mobile-app` implements 11-step onboarding (`OnboardingFlow.tsx`), Sign In, Social OAuth buttons (`SocialAuthButtons.tsx` — awaiting live credentials), Profile editing (`FitHubApp.tsx`), Weight Training settings (`WeightTrainingSettingsModal.tsx`), DPDP JSON Export modal, and Delete Account confirmation UI. Permanent baseline fields (`gender`, `biological_sex_ref`, `body_type`) stay locked post-onboarding on UI and backend (`PATCH /api/v1/profile`, `POST /api/v1/diet/plan`). Phone + SMS OTP remains unimplemented (`BLOCKED`).

### 2.3 Database & Migrations (`S0-05` Partial)
- `backend/app/database.py` registers a SQLAlchemy `connect` event executing `PRAGMA foreign_keys=ON` for SQLite connections so `DELETE /api/v1/account` cascades cleanly.
- Canonical ORM schema (`backend/app/models.py`, 43 tables with `String(64)` PKs) is paired with Alembic baseline `backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py` (verified via offline SQL & SQLite `alembic upgrade head` test in pytest).
- `sql/fithub_schema.sql` (`uuid` PKs + empty RLS on 20 tables) is marked **DEPRECATED REFERENCE ONLY** and removed from `deploy/docker-compose.yml` mounting.
- **Pending:** Executing `alembic upgrade head`, app startup, and downgrade validation against a real disposable PostgreSQL container.

### 2.4 AI & Nutrition Engines
- **Coach (`backend/app/engines/coach_ai.py`):** Deterministic keyword/rule matcher (placeholder — no live LLM client yet).
- **Coach Quota (`backend/app/main.py` lines 339–361, 1860–1880):** Free tier allows 5 user messages/day (`free_ai_coach_daily_limit = 5`); Pro/Elite return `unlimited: True`.
- **Snap & Diet Nutrition (`backend/app/engines/nutrition_ai.py`):** `analyze_snap_plate()` matches keywords against a 27-entry `SNAP_FOOD_KNOWLEDGE` dictionary (or generic 380 kcal fallback; no image upload/Vision API yet). `get_eating_out_guidance()` serves diet- & allergen-filtered Indian/global smart swaps (`GET /api/v1/diet/eating-out`).
- **Physiology, Weight Planner & Athlete Score (`physiology.py`, `weight_planner.py`, `athlete_score.py`):** Deterministic Mifflin-St Jeor BMR/TDEE, Brzycki 1RM, recovery %, `rules-wt-v1.0` 7-day Weight Training planner (`ml_active: false`), and 90-day 5-pillar FitHub Athlete Score (`fithub-fas-v1`).

### 2.5 Payments, Subscriptions, & B2B Gym Deals (`S0-06` Partial)
- `POST /api/v1/subscriptions/switch` returns `HTTP 403` on paid tiers (`price_inr > 0`) unless `user.role == "platform_admin"` (free downgrade allowed).
- `POST /api/v1/payments/checkout/create-order` persists a user- & plan-bound `PaymentOrder` row (`order_fh_*`); **still generates local hex references without calling Razorpay's live HTTP API**.
- `POST /api/v1/payments/checkout/verify` enforces order ownership (`403`), plan match (`400`), replay guard (`409`), and fail-closed `verify_gateway_signature()` (`503` in staging/prod if secret missing; `400` on invalid HMAC).
- `POST /api/v1/payments/webhook` verifies `X-Razorpay-Signature` fail-closed (`503`/`400`), deduplicates `PaymentWebhookEvent.event_id`, and updates `PaymentOrder` / `User.subscription_tier` on capture/refund.
- **Remaining gap:** Live Razorpay SDK order creation + sandbox/production merchant testing pending credentials; `POST /api/v1/gym/owner/pay-deal` still marks `payment_status` without gateway signature check.

---

## 3. Verified API Route Groups (`backend/app/main.py` — 84 handlers)

- **Web & Health:** `GET /`, `GET /favicon.ico`, `GET /api/v1/health`
- **Auth & Account:** `/api/v1/auth/{register,login,me,oauth/providers,oauth/login,demo-profiles,demo-login/{user_id}}`, `GET /api/v1/account/export`, `DELETE /api/v1/account`
- **Subscriptions & Payments:** `/api/v1/subscriptions/{plans,switch}`, `/api/v1/payments/{status,checkout/create-order,checkout/verify,mandate/cancel,webhook}`
- **Profile & Dashboard:** `GET /api/v1/dashboard`, `PATCH /api/v1/profile`, `GET /api/v1/ml/readiness`, `GET /api/v1/analytics/athlete-score`, `POST /api/v1/womens-wellness`
- **Training, Plans & Activities:** `/api/v1/training/sections`, `/api/v1/workouts/{generate,complete,history}`, `/api/v1/plans/weight-training/{active,regenerate,versions,restore,skip-session,swap-exercise,sessions/{session_id}/adapt}`, `/api/v1/routines`, `/api/v1/exercises`, `/api/v1/gps-activities`, `/api/v1/classes*`
- **Nutrition & Habits:** `/api/v1/diet/{plan,eating-out}`, `/api/v1/foods`, `/api/v1/meals/{today,log,{meal_id},snap-analyze}`, `/api/v1/habits`, `/api/v1/measurements`
- **Badges, 90d Challenge, Notifications, Coaches & Community:** `/api/v1/badges`, `/api/v1/challenges/consistency-90*`, `/api/v1/notifications*`, `/api/v1/coach/*`, `/api/v1/coaches/*`, `/api/v1/community*`, `/api/v1/challenges/{id}/join`
- **Studio CMS & B2B Gym Admin/Owner/Member:** `/api/v1/studio/*`, `/api/v1/admin/gym-deals*`, `/api/v1/gym/owner/*`, `/api/v1/gym/member/*`

---

## 4. Implementation Status Summary (Commit `a452290`)

| Capability | Status |
|---|---|
| Email/password + JWT auth & PBKDF2-SHA256 | **Implemented & pytest-tested** |
| Demo profile switcher hardening (`S0-02`, `S0-03`) | **Implemented & pytest-tested (off by default, rejected in staging/prod)** |
| Mobile 11-step Onboarding, Profile Lock, Edit Height, Region/Diet Pickers & Settings Modal | **Implemented & JS-tested; physical Android QA pending** |
| Weight-Training-only Gate (`rules-wt-v1.0`), 3-Phase Player, Calendar Strip, Athlete Score | **Implemented & auto-tested (SQLite + JS/Node); physical Android QA pending** |
| 5-Category Badges, 90-Day Challenge & Local Notifications | **Implemented & auto-tested; remote push & Android QA pending** |
| Food Search (`38` items), *Eating Out*, DPDP JSON Export, Delete Account UI & `i18n.ts` (`EN`/`HI`) | **Partially implemented & auto-tested; full Hindi, IFCT audit, & Android QA pending** |
| Social OAuth (Google/Apple/FB/IG) & India Phone/OTP | **OAuth scaffold mock-tested (live keys pending); Phone/OTP missing (`BLOCKED`)** |
| AI Coach & Snap Meal Analyzer | **Placeholder / rule- & dictionary-based (LLM/Vision `BLOCKED`)** |
| Razorpay Checkout & Webhooks (`S0-06`) | **Partially implemented (auth/HMAC/idempotency pytest-tested; live Razorpay HTTP SDK pending)** |
| PostgreSQL + Alembic Migrations (`S0-05`) | **Partially implemented (`d716f86ad5e5` SQLite/offline-SQL tested; real PostgreSQL validation pending)** |
| Android Health Connect & Sentry | **Missing / Planned** |
| Physical Android Device / EAS APK Validation (`S1-01`) | **Pending (not verified)** |

---

## 5. Key Risks & Resolved Items

1. **Partially Mitigated (was P0 — Client-side Pro upgrade / Fail-open Razorpay `S0-06`):** Public paid upgrades blocked on `/subscriptions/switch`, `PaymentOrder` bound cleanly, and HMAC/webhook checks fail closed in `pytest`. **Open:** live Razorpay HTTP API integration, credentialed sandbox/prod checkout test, and `/api/v1/gym/owner/pay-deal` gateway verification.
2. **Partially Mitigated (was P0 — Schema drift & disabled SQLite FKs `S0-05`):** SQLite `PRAGMA foreign_keys=ON` enabled, `sql/fithub_schema.sql` detached & deprecated, Alembic baseline (`d716f86ad5e5`, 43 tables) verified on SQLite & `--sql`. **Open:** verifying Alembic `upgrade`/`downgrade` & startup against a disposable **PostgreSQL** instance.
3. **Resolved in S0-02 / S0-03:** `FITHUB_ALLOW_DEMO_PROFILES` defaults `false`, staging/prod validate JWT secret entropy & explicit CORS origins, and auto demo login removed (`seed.py` still seeds `demo-*` test accounts on empty DBs).
4. **Resolved in S0-04 / S0-07 (Pending Physical Device QA):** `api.ts` validates `EXPO_PUBLIC_API_URL`, blocks localhost/placeholders in release builds, enforces 15s timeouts, stores native tokens in `expo-secure-store`, and `app.json` clears unused Android permissions (`"permissions": []`).
5. **Open (P1) — Mock AI, Quota Locking & Cost Controls:** `coach_ai.py` and `nutrition_ai.py` remain deterministic rule/dictionary placeholders; `snap-analyze` lacks quota gating; production rate limits & live LLM/SMS vendor budgets remain open.
6. **Open (P0 before release) — Physical Android Device QA (`S1-01`):** No physical Android / EAS preview APK verification has been executed yet.
