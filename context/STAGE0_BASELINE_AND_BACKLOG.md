# FitHub — Stage 0 Baseline, Plan & Open Decisions

---

## 1. Verified Baseline & Progress Log

- **Last Updated:** 2026-12-12 (reconciled to `test` baseline commit `a452290`; Stages 0–3 implementation & auto-tests recorded, PostgreSQL & Android QA pending)
- **Branch / Commit:** `test...origin/test` at `a452290` (`main` untouched at `70e3768`, clean working tree before doc reconciliation)
- **Local Toolchain Verified:**
  - Python: `3.12.4` (external virtual environment at `C:\Users\Sumeet\.venvs\fithub`)
  - Node.js: `v22.23.2`, npm: `10.9.8` (`mobile-app/node_modules/` installed for Expo SDK 58)
  - Expo SDK: `~58.1.3` (`react-native 0.88.2`, `react 19.3.0`, `typescript ~6.0.3`)
  - Android ADB: Present at `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe` (`adb devices` returned 0 connected devices/emulators)

### Latest Verified Checks (Post Phase 6 Full Regression)

| Check | Exact Command | Result |
|---|---|---|
| Backend full test suite | `C:\Users\Sumeet\.venvs\fithub\Scripts\python.exe -m pytest backend\tests\test_fithub_platform.py -v` | **26 passed**, 1 deprecation warning (`anyio.abc.BlockingPortal`) in 7.39s |
| Mobile TypeScript check | `Set-Location mobile-app; npm run typecheck` | **Passed** (`tsc --noEmit`, exit code 0) |
| Mobile config, unit conversion, notification & catalog tests | `Set-Location mobile-app; npm test` | **Passed** (`mobile_config.test.mjs`, `units.test.mjs`, `notifications.test.mjs`, `catalog_selection.test.mjs`, exit code 0) |
| Expo SDK 58 doctor | `Set-Location mobile-app; npx expo-doctor` | **Passed** (`20/20 checks passed. No issues detected!`) |
| Backend live health probe (S0-01) | Uvicorn `app.main:app` on `127.0.0.1:8011` with temp SQLite DB -> `GET /api/v1/health` *(last run prior to Phase 2)* | **Passed** (`{"status":"ok","brand":"FitHub","version":"1.0.0","platforms":["iOS","Android","Web"],"exercises_count":24,"foods_count":27,"classes_count":6}`) |
| Physical Android device check | `adb devices` | **Pending** (no device or emulator attached) |

### Repository Hygiene
- Added root [.gitignore](file:///d:/downloads/All/december-26/fithub/.gitignore) covering `.venv/`, `node_modules/`, `__pycache__/`, `.pytest_cache/`, `*.db`, `.env*`, and `deliverables/`.
- Moved Python virtual environment outside the repo to `%USERPROFILE%\.venvs\fithub`, updated [scripts/run-fithub.bat](file:///d:/downloads/All/december-26/fithub/scripts/run-fithub.bat), [scripts/run-tests.bat](file:///d:/downloads/All/december-26/fithub/scripts/run-tests.bat), and [README.md](file:///d:/downloads/All/december-26/fithub/README.md), and deleted `.venv/` from the repo root.
- Removed unused `scripts/generate_fithub_docs.py` and trimmed `python-docx==1.1.2` + `matplotlib==3.9.2` from [backend/requirements.txt](file:///d:/downloads/All/december-26/fithub/backend/requirements.txt).
- Removed generated `.pytest_cache/` and `__pycache__/` directories; kept `mobile-app/node_modules/` (gitignored) locally so `npm run typecheck` runs without reinstalling.

---

## 2. Stage 0 Implementation Plan

1. **S0-01 — Establish a clean baseline** *(Complete; physical device validation pending)*
2. **S0-02 — Remove unsafe demo authentication behavior** *(Complete)*
   - *Changed:* `backend/app/config.py`, `backend/app/main.py`, `backend/web/index.html`, `deploy/.env.example`, `mobile-app/src/services/api.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `backend/tests/test_fithub_platform.py`, `mobile-app/tests/mobile_config.test.mjs`
   - *Done:* `allow_demo_profiles` defaults to `false`; `FITHUB_ENV` staging/production rejects `allow_demo_profiles=true`; `/api/v1/auth/demo-profiles` and `/demo-login/{user_id}` return `404` unless explicitly enabled in `development`/`test` and restricted to `demo-%` IDs; mobile and web apps start unauthenticated with an explicit Sign-In / Create Account flow (dev-only `__DEV__` demo helper only when backend enables it).
3. **S0-03 — Secure production configuration** *(Complete)*
   - *Changed:* `backend/app/config.py`, `backend/app/security.py`, `backend/app/main.py`, `deploy/.env.example`, `deploy/docker-compose.yml`, `backend/tests/test_fithub_platform.py`
   - *Done:* `staging`/`production` reject missing, default, placeholder, `< 32`-char, or low-entropy `FITHUB_JWT_SECRET` values; replaced wildcard CORS with explicit `FITHUB_CORS_ORIGINS` allowlists (`https://`-only in production, empty default for native mobile-only); `security.py` reads `get_settings()` dynamically; added HSTS on HTTPS production requests; removed placeholder JWT fallback in `deploy/docker-compose.yml`; added unit/integration tests.
4. **S0-04 — Fix mobile API environment configuration** *(Implemented & auto-tested; physical Android LAN/APK test pending `S1-01`)*
   - *Changed:* `mobile-app/src/services/api.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/mobile_config.test.mjs`
   - *Done:* `resolveApiConfig()` blocks empty/`127.0.0.1`/`localhost`/placeholder URLs in release (`!__DEV__`) builds, auto-resolves Metro LAN host in dev, enforces 15s `AbortController` timeout, and parses both `error.message` & `detail` with existing `Retry` UI.
5. **S0-05 — Standardize database and migrations** *(Partial: SQLite FK pragma, Alembic baseline `d716f86ad5e5` across 43 tables, offline SQL & SQLite `upgrade head` test verified; **real PostgreSQL migration validation still pending**)*
   - *Changed:* `backend/app/database.py`, `backend/app/seed.py`, `backend/requirements.txt`, `backend/alembic.ini`, `backend/alembic/env.py`, `backend/alembic/versions/d716f86ad5e5_initial_fithub_schema.py`, `deploy/docker-compose.yml`, `sql/fithub_schema.sql`, `backend/tests/test_fithub_platform.py`
   - *Done:* Enabled SQLite `PRAGMA foreign_keys=ON`, fixed FK parent-flush ordering in `seed_fithub_if_empty()`, removed conflicting `sql/fithub_schema.sql` Docker entrypoint mount (marked deprecated reference), initialized Alembic across all 43 ORM tables, verified offline SQLite-dialect SQL generation (`alembic -c backend/alembic.ini upgrade head --sql`, 785 lines), and tested clean SQLite `alembic upgrade head`. **Still Pending:** running `alembic upgrade head`, API startup, and downgrade checks against a disposable PostgreSQL container.
6. **S0-06 — Subscription authorization audit** *(Partial: code-level authorization/signature/replay hardening complete & pytest-verified; **live Razorpay HTTP SDK & sandbox/prod gateway testing pending credentials**)*
   - *Changed:* `backend/app/main.py`, `backend/app/engines/payments.py`, `backend/app/models.py` (`PaymentOrder`, `PaymentWebhookEvent`), `backend/tests/test_fithub_platform.py`
   - *Done:* Restricted `/api/v1/subscriptions/switch` paid upgrades (`HTTP 403` unless `user.role == "platform_admin"`; free downgrade still allowed), bound `PaymentOrder` rows to `(user_id, plan_id)` preventing IDOR/replay (`403`/`409`), made `verify_gateway_signature` fail closed when secret is empty (`staging`/`production` reject missing secret with `503`), and added idempotent `PaymentWebhookEvent` refund/capture handling. **Still Pending:** replacing local order ID generation in `payments.py` with live Razorpay HTTP API calls + testing with sandbox/live merchant keys, and securing `/api/v1/gym/owner/pay-deal`.
7. **S0-07 — Baseline mobile token & permission hardening** *(Code & config tests complete; physical Android keystore check pending `S1-01`)*
   - *Changed:* `mobile-app/package.json` (`expo-secure-store`), `mobile-app/src/services/api.ts`, `mobile-app/app.json`, `mobile-app/tests/mobile_config.test.mjs`
   - *Done:* Migrated native mobile JWT storage to `expo-secure-store` (with seamless legacy `AsyncStorage` migration and web fallback) and removed unused `ACCESS_FINE_LOCATION`/`ACTIVITY_RECOGNITION` Android permissions from `app.json` (`"permissions": []`).
8. **Phase 2 — Profile, Unit Conversion & Streak Integrity Fixes** *(Complete)*
   - *Changed:* `mobile-app/src/utils/units.ts`, `mobile-app/tests/units.test.mjs`, `mobile-app/src/screens/OnboardingFlow.tsx`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/mobile_config.test.mjs`, `mobile-app/package.json`, `backend/app/main.py`, `backend/tests/test_fithub_platform.py`
   - *Done:* Shared unit-conversion utility (`1 in = 2.54 cm`, `1 ft = 12 in`, `1 kg = 2.2046226218 lb`) eliminating precision drift and `5'12"` / `185 cm -> 5'8"` bugs; removed all padlock (`🔒`) UI emojis; unlocked `height_cm` with an explicit `Edit Height` + confirmation modal (recalculating BMR/BMI/macros without altering logs); added `KG`/`LB` toggle & strict weight/target-weight validation in Profile & Diet Builder; fixed `POST /api/v1/workouts/complete` so daily streak increments at most once per UTC calendar day and only `target_metric == "workouts"` challenges increment.
9. **Phase 3 — Five-Category Badge System** *(Complete)*
   - *Changed:* `backend/app/models.py` (`BadgeDefinition`, `UserBadge`, `WorkoutLog.client_event_id`), `backend/app/engines/badges.py`, `backend/app/seed.py`, `backend/app/main.py` (`GET /api/v1/badges`), `mobile-app/src/screens/FitHubApp.tsx`, `backend/tests/test_fithub_platform.py`
   - *Done:* Implemented 5 badge categories (`consistency`, `strength`, `endurance`, `nutrition`, `community`) with 13 verified-criteria badges (no weight/shape/calorie-restriction badges), unique `(user_id, badge_id)` idempotency, retired-badge safety, `client_event_id` workout deduplication, and Profile category/detail UI.
10. **Phase 4 — 90-Day Consistency Challenge & 30-Day Pro Reward** *(Complete)*
    - *Changed:* `backend/app/models.py` (`ConsistencyChallengeEnrollment`, `ConsistencyChallengeDay`, `PromotionalEntitlement`), `backend/app/engines/consistency_challenge.py`, `backend/app/main.py` (`GET /api/v1/challenges/consistency-90`, `/start`, `/claim-reward`), `mobile-app/src/screens/FitHubApp.tsx`, `backend/tests/test_fithub_platform.py`
    - *Done:* Server-authoritative 90-day day ledger (`planned_workouts_per_week` rest allowance, no silent grace days, restart flow) and tamper-proof idempotent 30-day `PromotionalEntitlement` isolated from payment tables, stacked cleanly after paid subscriptions with expiry downgrade back to `free`.
11. **Phase 5 — Notifications, Preferences, Quiet Hours & Deep Links** *(Complete for Local Scheduling & In-App Alerts; Remote Push Marked Planned)*
    - *Changed:* `backend/app/models.py` (`NotificationPreference`, `NotificationDeviceToken`, `NotificationEvent`), `backend/app/engines/notifications.py`, `backend/app/main.py` (`/api/v1/notifications/*`), `mobile-app/package.json` (`expo-notifications`), `mobile-app/app.json`, `mobile-app/src/utils/notificationLogic.ts`, `mobile-app/src/services/notifications.ts`, `mobile-app/tests/notifications.test.mjs`, `mobile-app/src/screens/FitHubApp.tsx`
    - *Done:* Master + category opt-outs, lock-screen redaction default, quiet hours, rest-day & worked-out-today suppression, hashed device tokens, dedupe keys, auth-guarded deep links, and local reminder scheduling via `expo-notifications` (`remote_push_configured: false`).
12. **Region All-Country Dropdown, Organized Diet Dropdown & Unified 6-Category Multi-Select Training Flow** *(Complete)*
    - *Changed:* `mobile-app/package.json` (`i18n-iso-countries`), `mobile-app/src/data/{countries.ts,diets.ts,trainingCategories.ts}`, `mobile-app/src/components/{SearchableSelectModal.tsx,TrainingCategoryCard.tsx}`, `mobile-app/src/screens/{OnboardingFlow.tsx,FitHubApp.tsx}`, `mobile-app/src/types/fithub.ts`, `mobile-app/tests/{catalog_selection.test.mjs,mobile_config.test.mjs}`, `backend/app/data/countries_en.json`, `backend/app/{models.py,schemas.py,seed.py,main.py}`, `backend/app/engines/{nutrition_ai.py,workout_ai.py}`, `backend/tests/test_fithub_platform.py`
    - *Done:* Offline 250-entry ISO 3166-1 searchable country picker (with legacy fallback), 21-option grouped searchable diet picker (`Other / Custom` + strict allergen separation + honest template disclosure), responsive single-page 6-category training UI, and expanded exercise catalog.
13. **Weight Training Only, Personalized Weekly Plan Engine (`rules-wt-v1.0`), Feedback Adaptation & ML Readiness** *(Complete)*
    - *Changed:* `mobile-app/src/data/trainingCategories.ts`, `mobile-app/src/components/TrainingCategoryCard.tsx`, `mobile-app/src/types/fithub.ts`, `mobile-app/src/screens/{OnboardingFlow.tsx,FitHubApp.tsx}`, `mobile-app/tests/{catalog_selection.test.mjs,mobile_config.test.mjs}`, `backend/app/{models.py,schemas.py,seed.py,main.py}`, `backend/app/engines/{workout_ai.py,weight_planner.py}`, `backend/tests/test_fithub_platform.py`
    - *Done:* Enabled `weight_training` exclusively across onboarding, Profile/Train, and API (`HTTP 400` on disabled categories/sections with zero silent translation); added deterministic versioned 7-day Weight Training plans (`WorkoutPlan`, `PlannedWorkoutSession`, `PlanAdaptationEvent`) with beginner-safe RPE guidance, rest days, movement-restriction & equipment filtering, exercise swap/dislike, skip without session stacking, plan version restore, persisted `WorkoutFeedbackEvent` adaptation (`>= 2` consecutive difficulty threshold vs immediate pain-flag substitution), opt-in-only `ml_training_consent` (`false` default), and `GET /api/v1/ml/readiness` (`ml_active: false`, 100-user / 500-feedback blockers).
14. **Stage 1 (`S1-02`) — 7-Day Calendar Strip, 3-Phase Guided Workout Player & Pre-Workout Adapt Session** *(Complete in code; device QA `S1-01` pending)*
    - *Changed:* `backend/app/schemas.py`, `backend/app/engines/weight_planner.py`, `backend/app/main.py`, `mobile-app/src/utils/workoutRunner.ts`, `mobile-app/src/components/{WeeklyCalendarStrip.tsx,ActiveWorkoutModal.tsx}`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/{catalog_selection.test.mjs,mobile_config.test.mjs}`, `backend/tests/test_fithub_platform.py`
    - *Done:* Added `WeeklyCalendarStrip` (Perfect Week + Streak + Completed/Today/Future/Rest/Skipped shape markers on `Today` & `Train`), `ActiveWorkoutModal` (3-phase Dynamic Warmup → Un-timed Working Sets with Progressive Warm-Up Sets, Rest Timer, intra-set `Too Heavy? Lighten`, `AsyncStorage` draft recovery & Form Demo → Active Cooldown → Completion/Feedback), and transient `POST /api/v1/plans/weight-training/sessions/{id}/adapt` (No Gear, 15–20m Express, Lower Intensity, up to 2 sore muscle exclusions without overwriting weekly `WorkoutPlan`).
15. **Stage 2 (`S2-03` & `S2-04`) — Expanded Indian/Global Foods, Eating Out Smart Swaps (`NEW-05`), DPDP JSON Export & EN/HI Localization** *(Partially complete & auto-tested; `S2-01` Phone OTP / live OAuth, `S2-02` LLM/Vision, Sentry, full Hindi coverage, and Android QA still pending/blocked)*
    - *Changed:* `backend/app/seed.py` (`ensure_food_catalog`: 38 foods), `backend/app/engines/nutrition_ai.py` (`get_eating_out_guidance`, `HOUSEHOLD_PORTION_GUIDES`, 27-item `SNAP_FOOD_KNOWLEDGE` & expanded `DIET_COMPATIBILITY`), `backend/app/schemas.py` (`allergies` on registration), `backend/app/main.py` (`GET /api/v1/diet/eating-out`, `GET /api/v1/account/export`), `mobile-app/src/data/i18n.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/{catalog_selection.test.mjs,mobile_config.test.mjs}`, `backend/tests/test_fithub_platform.py`
    - *Done:* Added idempotent Indian household food catalog (`katori`, `roti`, `dosa`, `khichdi`, `curd`, `chaas`, `makhana`), diet- & allergen-filtered `Eating Out Smart Swaps` (`NEW-05`), food search with household portion multipliers (`0.5×`–`2×`) in `Diet`, self-service DPDP JSON Export (`GET /api/v1/account/export` + Share modal) alongside Account Deletion UI in `Profile`, and offline English/हिन्दी (`EN`/`HI`) dictionary (`i18n.ts`).
16. **Stage 3 (`S3-01` / `NEW-04`) — FitHub Athlete Score (90d) & Weekly Training Digest** *(Code & auto-tests complete; Android QA, automated Monday push, FCM `S3-02` & Health Connect still pending)*
    - *Changed:* `backend/app/engines/athlete_score.py`, `backend/app/main.py` (`GET /api/v1/analytics/athlete-score`, `dashboard.athlete_score_summary`, multi-set `ExercisePersonalRecord` in-session PR cache fix in `POST /api/v1/workouts/complete`), `mobile-app/src/components/AthleteScoreCard.tsx`, `mobile-app/src/data/i18n.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/{catalog_selection.test.mjs,mobile_config.test.mjs}`, `backend/tests/test_fithub_platform.py`
    - *Done:* Added rolling 90-day 5-pillar FitHub Athlete Score (`Consistency`, `Strength (1RM)`, `Volume & Endurance`, `Form & Technique`, `Habit Adherence`), tier/level XP progress, honest zero-workout baseline behavior, 7-day Weekly Training Digest (`workouts_completed_7d`, `minutes_trained_7d`, `total_volume_kg_7d`, `prs_earned_7d`, `meals_logged_7d`), and fixed a real `IntegrityError` when multiple sets of the same exercise unlock/update PRs in one workout submission.

---

## 3. Decisions Requiring Developer Approval

### Immediate Stage 0 Actions & Approvals (Section 0.3 Boundaries)
1. **Root `.gitignore` & venv cleanup:** Implemented (`.venv/` moved to `%USERPROFILE%\.venvs\fithub`, `scripts/generate_fithub_docs.py` deletion approved/retained + `python-docx`/`matplotlib` removed). Confirm whether `backend/web/index.html` and `scripts/*.bat` should be kept long-term.
2. **Restricted `/api/v1/subscriptions/switch`:** Implemented in S0-06 (`HTTP 403` for non-`platform_admin` on paid plans; free downgrade allowed); live Razorpay HTTP API settlement remains pending credentials.
3. **Database canonical schema (`models.py` + Alembic vs `sql/fithub_schema.sql`):** `models.py` (43 tables, `String(64)` PKs) + Alembic baseline `d716f86ad5e5` are configured and tested on SQLite; `sql/fithub_schema.sql` (`uuid` PKs) is marked deprecated reference only. Live PostgreSQL validation still pending.
4. **Replace mobile `demo-aarav` auto-login:** Implemented in S0-02 (`FitHubApp.tsx` renders Sign In / Guided Onboarding by default).
5. **Android permissions in `mobile-app/app.json`:** Unused `ACCESS_FINE_LOCATION` and `ACTIVITY_RECOGNITION` removed in S0-07 (`"permissions": []`) until Health Connect / GPS features launch.

### Open Product & Vendor Decisions (Section 13)
- First beta audience cohort details
- AI provider/model selection & monthly spend ceiling
- OTP/SMS provider for India
- Payment provider & Play Store vs. direct APK billing route
- Final Pro pricing (current `₹99/mo` and `₹1,099/yr` are unvalidated placeholders) & exact Free/Pro quotas
- Health Connect read-only data types & dev-build workflow acceptability
- Voice provider & Hindi/Hinglish scope
- Meal image storage/retention, hosting vendor/region, analytics/crash tools, and iOS timeline
