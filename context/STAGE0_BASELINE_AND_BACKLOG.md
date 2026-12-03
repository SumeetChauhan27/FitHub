# FitHub — Stage 0 Baseline, Plan & Open Decisions

---

## 1. Verified Baseline & Progress Log

- **Last Updated:** 2026-12-03 (after **S0-02** + workspace cleanup)
- **Branch / Base Commit:** `test...origin/test` (base commit `70e3768` + uncommitted S0-02 & `.gitignore`/`context/` changes)
- **Local Toolchain Verified:**
  - Python: `3.12.4` (virtual environment created at `.venv/`)
  - Node.js: `v22.23.2`, npm: `10.9.8` (`mobile-app/node_modules/` installed)
  - Expo CLI: `0.24.24`
  - Android ADB: Present at `%LOCALAPPDATA%\Android\Sdk\platform-tools\adb.exe` (`adb devices` returned 0 connected devices/emulators)

### Latest Verified Checks (Post S0-02)

| Check | Exact Command | Result |
|---|---|---|
| Backend test suite | `.\.venv\Scripts\python.exe -m pytest backend\tests\test_fithub_platform.py -v` | **11 passed**, 1 deprecation warning (`anyio.abc.BlockingPortal`) in 4.76s |
| Mobile TypeScript check | `Set-Location mobile-app; npm run typecheck` | **Passed** (`tsc --noEmit`, exit code 0) |
| Mobile config & auth guard check | `Set-Location mobile-app; npm test` | **Passed** (`FitHub iOS/Android & SQL config checks passed!`) |
| Backend live health probe (S0-01) | Uvicorn `app.main:app` on `127.0.0.1:8011` with temp SQLite DB -> `GET /api/v1/health` | **Passed** (`{"status":"ok","brand":"FitHub","version":"1.0.0","platforms":["iOS","Android","Web"],"exercises_count":24,"foods_count":27,"classes_count":6}`) |
| Physical Android device check | `adb devices` | **Pending** (no device or emulator attached) |

### Repository Hygiene
- Added root [.gitignore](file:///d:/downloads/All/december-26/fithub/.gitignore) covering `.venv/`, `node_modules/`, `__pycache__/`, `.pytest_cache/`, `*.db`, `.env*`, and `deliverables/`.
- Removed generated `.pytest_cache/` and `__pycache__/` directories; kept `.venv/` and `mobile-app/node_modules/` locally so `pytest` and `npm run typecheck` run without re-installing.
- Identified unused tracked generator `scripts/generate_fithub_docs.py` (and its two `backend/requirements.txt` deps `python-docx==1.1.2` and `matplotlib==3.9.2`) as candidates for removal pending developer approval.

---

## 2. Stage 0 Implementation Plan

1. **S0-01 — Establish a clean baseline** *(Complete; physical device validation pending)*
2. **S0-02 — Remove unsafe demo authentication behavior** *(Complete)*
   - *Changed:* `backend/app/config.py`, `backend/app/main.py`, `backend/web/index.html`, `deploy/.env.example`, `mobile-app/src/services/api.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `backend/tests/test_fithub_platform.py`, `mobile-app/tests/mobile_config.test.mjs`
   - *Done:* `allow_demo_profiles` defaults to `false`; `FITHUB_ENV` staging/production rejects `allow_demo_profiles=true`; `/api/v1/auth/demo-profiles` and `/demo-login/{user_id}` return `404` unless explicitly enabled in `development`/`test` and restricted to `demo-%` IDs; mobile and web apps start unauthenticated with an explicit Sign-In / Create Account flow (dev-only `__DEV__` demo helper only when backend enables it).
3. **S0-03 — Secure production configuration** *(Next recommended)*
   - *Targets:* `backend/app/config.py`, `backend/app/main.py`, `deploy/.env.example`, `backend/tests/test_fithub_platform.py`
   - *Acceptance:* Add `FITHUB_ENV`; startup fails in `production` if `FITHUB_JWT_SECRET` is default/weak; replace `allow_origins=["*"]` with an explicit allowlist; add config tests.
4. **S0-04 — Fix mobile API environment configuration**
   - *Targets:* `mobile-app/src/services/api.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `mobile-app/tests/mobile_config.test.mjs`
   - *Acceptance:* Explicit `EXPO_PUBLIC_API_URL` handling for emulator/LAN/preview/prod; reject localhost URLs in production builds; add request timeout and visible error/retry UI without logging tokens.
5. **S0-05 — Standardize database and migrations**
   - *Targets:* `backend/app/database.py`, `backend/app/models.py`, `sql/fithub_schema.sql`, `backend/requirements.txt` (+ Alembic migrations)
   - *Acceptance:* Enable SQLite `PRAGMA foreign_keys=ON`; reconcile `models.py` (`String(64)`) vs `sql/fithub_schema.sql` (`uuid` + RLS); establish versioned Alembic migrations tested on clean PostgreSQL and SQLite.
6. **S0-06 — Subscription authorization audit**
   - *Targets:* `backend/app/main.py`, `backend/app/engines/payments.py`, `backend/app/models.py`, `backend/tests/test_fithub_platform.py`
   - *Acceptance:* Remove/lock down public client upgrades via `/api/v1/subscriptions/switch`; fail closed when `razorpay_key_secret` is missing; validate order ownership and idempotent webhook processing; add tests for invalid/replayed/missing signatures.
7. **S0-07 — Baseline API and mobile reliability**
   - *Targets:* `mobile-app/src/services/api.ts`, `mobile-app/src/screens/FitHubApp.tsx`, `backend/app/main.py`
   - *Acceptance:* Request timeouts, normalized API error shape, clean 401 sign-out, loading/empty/offline states, bounded pagination, and request ID logging.

---

## 3. Decisions Requiring Developer Approval

### Immediate Stage 0 Approvals (Section 0.3 Boundaries)
1. **Root `.gitignore`:** Added in cleanup step (`? .gitignore`).
2. **Delete unused doc/zip generator & heavy deps (needs approval):** Remove `scripts/generate_fithub_docs.py` (nothing in app/tests calls it) and remove `python-docx==1.1.2` + `matplotlib==3.9.2` from `backend/requirements.txt` (only imported by `generate_fithub_docs.py`). Confirm whether `backend/web/index.html` and `scripts/*.bat` should be kept.
3. **Lock down `/api/v1/subscriptions/switch`:** Confirm removing or restricting public Pro/Elite plan switching (keeping only free downgrade or test/admin-only use), updating `FitHubApp.tsx` and `test_fithub_platform.py` accordingly.
4. **Database canonical schema (`models.py` vs `sql/fithub_schema.sql`):** Confirm making SQLAlchemy + Alembic the canonical migration workflow and how to align `String(64)` vs `uuid` primary keys in `sql/fithub_schema.sql`.
5. **Replace mobile `demo-aarav` auto-login:** Completed in S0-02 (`FitHubApp.tsx` now renders Sign In / Create Account).
6. **Android permissions in `mobile-app/app.json`:** Confirm keeping or temporarily removing `ACCESS_FINE_LOCATION` and `ACTIVITY_RECOGNITION` until GPS/Health Connect features are wired.

### Open Product & Vendor Decisions (Section 13)
- First beta audience cohort details
- AI provider/model selection & monthly spend ceiling
- OTP/SMS provider for India
- Payment provider & Play Store vs. direct APK billing route
- Final Pro pricing (current `₹99/mo` and `₹1,099/yr` are unvalidated placeholders) & exact Free/Pro quotas
- Health Connect read-only data types & dev-build workflow acceptability
- Voice provider & Hindi/Hinglish scope
- Meal image storage/retention, hosting vendor/region, analytics/crash tools, and iOS timeline
