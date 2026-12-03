# FitHub — Project Recommendations & Agent Implementation Blueprint

> **Purpose:** This is the single source of truth for planning and improving the existing FitHub codebase. It is written for an AI coding agent (Codex, Claude Code, Gemini CLI, or similar) working with a solo developer.
>
> **Repository:** https://github.com/SumeetChauhan27/FitHub  
> **Primary target:** Android APK first; iOS later  
> **Market:** India first  
> **Product direction:** A complete AI-powered fitness platform, introduced gradually to a small early-adopter audience  
> **Development mode:** Controlled autonomy — inspect, plan, implement approved work, test, and document. Ask before destructive, irreversible, security-sensitive, or paid operations.

---

## 0. Non-negotiable instructions for every coding agent

Read this section before inspecting or changing code.

### 0.1 Work on the existing product; do not rebuild it

1. The repository already contains a React Native + Expo mobile app and a FastAPI backend. Treat the existing implementation as the starting point.
2. Do not replace the app with a new template, scaffold a second backend, or rewrite the project just because a different architecture is familiar to you.
3. Do not remove existing modules, routes, database tables, screens, seed data, or business logic unless:
   - you have inspected all relevant references and dependencies;
   - you can explain why removal is necessary;
   - you have documented a migration/replacement plan; and
   - the developer explicitly approves the change.
4. Prefer small, reviewable, backward-compatible changes.
5. Do not change the technology stack without a written technical justification and developer approval.

### 0.2 Evidence and anti-hallucination rules

The repository is the source of truth for current implementation. The product decisions in this document are the source of truth for intended direction.

- Never claim that a file, endpoint, component, environment variable, test, integration, or feature exists until you have opened the relevant repository file and verified it.
- Never invent file paths, API routes, database columns, package names, configuration keys, test results, provider capabilities, or SDK methods.
- Before editing, search the repository for the relevant symbol and inspect its callers, models, schemas, tests, and configuration.
- If a referenced path does not exist, report that fact and search for the actual implementation. Do not create a duplicate implementation automatically.
- If documentation conflicts with code, report the conflict. Do not silently assume either is correct.
- If requirements are incomplete, label the item **UNDECIDED** and propose options. Do not fabricate a business decision.
- If a third-party API, SDK, policy, or price may have changed, verify current official documentation before implementation. Do not rely on model memory.
- Do not invent credentials, API keys, secrets, merchant IDs, OAuth client IDs, phone numbers, webhook signatures, or production URLs.
- Do not use fake successful responses to make a real integration appear complete.
- Mock providers are permitted only in clearly labelled local/test environments. Production must fail safely when required credentials or provider configuration are absent.
- Distinguish clearly between **implemented**, **partially implemented**, **mocked**, **planned**, and **not verified**.
- Do not report tests as passed unless you actually ran them and observed the result. Include the exact command and a concise result.
- Static code inspection is not a runtime test. A test file existing is not proof that the test suite passes.
- If a command cannot be run because a dependency, credential, emulator, device, or service is unavailable, report the blocker rather than guessing.

### 0.3 Controlled autonomy and approval boundaries

The developer is working alone. Keep tasks small and explain them in plain language.

**The agent may do without asking, after explaining the plan:**
- inspect files, search symbols, map dependencies, and review logs;
- add or improve tests;
- fix a clearly scoped bug with low risk;
- improve validation, error handling, typing, and documentation;
- refactor a small internal implementation without changing public behavior;
- run local, non-destructive checks;
- create a feature branch and prepare a reviewable change if repository access permits.

**The agent must ask before:**
- deleting or renaming existing files, tables, columns, routes, or features;
- destructive database migrations, data resets, seed replacement, or production data changes;
- changing authentication providers or user identity semantics;
- changing subscription prices, plan entitlements, billing cadence, or refund/cancellation policy;
- selecting a paid AI, OTP, hosting, analytics, storage, or payment provider;
- enabling paid cloud resources, spending money, or increasing recurring costs;
- adding a new service that requires a paid account;
- changing app identifiers, signing keys, package IDs, OAuth redirect URIs, or production domains;
- deploying to production, publishing an APK publicly, or submitting to an app store;
- collecting new sensitive health data or enabling background location/activity collection;
- changing privacy disclosures, consent text, or legal terms.

Never expose secrets in code, logs, screenshots, commits, or documentation.

### 0.4 Required workflow for every task

For each task, follow this sequence:

1. **Inspect:** Open relevant files and identify the current behavior.
2. **Trace:** Follow related imports, API callers, schemas, models, database constraints, and tests.
3. **Report:** State what exists, what is missing, risks, and files likely to change.
4. **Plan:** Give a short implementation plan and acceptance criteria.
5. **Approval:** Wait for approval if the change falls under an approval boundary above. For ordinary low-risk fixes, proceed under controlled autonomy.
6. **Implement:** Make the smallest safe change.
7. **Test:** Run targeted tests first, then relevant broader checks.
8. **Review:** Inspect the final diff for regressions, secrets, unrelated edits, and incomplete paths.
9. **Document:** Update README/config examples/API documentation when behavior changes.
10. **Report:** Summarize changed files, commands run, results, known limitations, and the next recommended task.

Do not combine multiple high-risk migrations or major feature builds into one unreviewable change.

---

## 1. Product vision and positioning

### 1.1 Long-term vision

FitHub aims to become a complete, approachable, AI-powered fitness companion for people with different fitness levels — from people beginning their first fitness routine to regular gym users and more experienced athletes.

The product may eventually combine:

- personalized fitness coaching;
- strength training, cardio, yoga, mobility, and recovery;
- nutrition and meal tracking;
- Indian and international food support;
- progress and habit tracking;
- wearable and health-platform integrations;
- AI-based recommendations and reports;
- community, challenges, and human coaching options;
- paid subscription features.

This is the **long-term direction**, not a requirement to build every feature before launch.

### 1.2 Launch strategy: small audience first

Do not try to serve every possible user segment with equal depth on day one. The intended audience is broad, but the first release should validate a smaller group.

Recommended first cohort:
- Android users in India;
- beginners and general fitness users who want a simple, consistent routine;
- users willing to provide feedback and use the app regularly;
- a mix of home-workout and gym users, but do not overbuild both experiences before validating demand.

This is a recommended starting segment, not a permanent restriction. Confirm it with the developer before marketing claims or irreversible product decisions.

### 1.3 Product principles

1. **Useful before impressive:** A reliable workout log is more valuable than an unreliable AI feature.
2. **Trust before automation:** Users must be able to review and correct AI-generated meals, calories, and workouts.
3. **Safe for beginners:** Avoid shaming, extreme calorie targets, unsafe training suggestions, or medical claims.
4. **India-aware, globally extensible:** Include Indian foods and familiar units while keeping data models extensible for other cuisines and regions.
5. **Affordable freemium:** Free users should receive real value; Pro should offer higher limits, deeper personalization, and convenience.
6. **Privacy by design:** Collect only data required for a clearly described feature.
7. **Mobile-first:** Optimize flows for Android screens, touch, intermittent connectivity, and low-friction onboarding.
8. **Accessible language:** English and Hindi are launch priorities. Hinglish can be introduced where it improves usability, but do not claim complete Hinglish support until all key flows are tested.
9. **Solo-maintainable:** Prefer a small number of well-understood services over a complex microservice architecture.

### 1.4 Product identity

Recommended positioning:

> **FitHub — Your everyday AI-powered fitness companion.**

Use this as a working positioning statement only. Do not make medical, guaranteed weight-loss, guaranteed muscle-gain, or clinical accuracy claims.

---

## 2. Repository baseline: verified starting point

The following observations were made by inspecting the repository files available during preparation of this document. They are a baseline snapshot, not a guarantee that the repository has not changed since then. Re-open files and verify the current branch before implementation.

### 2.1 Existing stack observed

| Area | Observed implementation | Agent instruction |
|---|---|---|
| Mobile | React Native + Expo; package shows Expo `~53.0.0`, React Native `0.79.2`, React `19.0.0` | Keep and improve existing app |
| Mobile language | TypeScript | Preserve type safety; run typecheck |
| API | FastAPI | Keep existing API unless a documented limitation exists |
| ORM | SQLAlchemy | Keep models and relationships coherent |
| Database | `backend/app/config.py` defaults to SQLite; `sql/fithub_schema.sql` contains a separate PostgreSQL schema | Resolve configuration/migration strategy before production |
| Authentication | Email/password and JWT code are present | Add Google and phone OTP without breaking current account flows |
| AI coach | `backend/app/engines/coach_ai.py` uses keyword/rule-based response branches | Do not describe it as a real LLM integration |
| Meal analysis | `backend/app/engines/nutrition_ai.py` uses a predefined keyword-to-food dictionary for text descriptions | Do not describe it as actual camera/image recognition |
| Payments | `backend/app/engines/payments.py` creates local-looking order/subscription references; missing Razorpay credentials selects a sandbox mode; signature verification returns true if no secret is configured | This is not proof of a live payment gateway integration |
| CORS | `backend/app/main.py` currently configures wildcard origins | Restrict for production |
| JWT secret | `backend/app/config.py` contains a development fallback secret | Fail closed in production if secret is missing/weak |
| Demo profiles | `FITHUB_ALLOW_DEMO_PROFILES` defaults to `true` in inspected config | Disable by default in production |
| API base URL | `mobile-app/src/services/api.ts` defaults to `http://127.0.0.1:8000` | Add explicit environment-specific configuration |
| Android | `mobile-app/app.json` declares package `com.fithub.app` and location/activity permissions | Verify each permission is needed and disclosed |
| Mobile scripts | `typecheck` and a mobile config test script are declared | Run them; do not assume they pass |
| Backend tests | `backend/tests/test_fithub_platform.py` includes tests for many flows | Run tests; review mocked payment/demo assumptions |

### 2.2 Important files already identified

These are known repository paths from the inspected snapshot. Reconfirm they still exist before modifying them.

**Mobile**
- `mobile-app/package.json`
- `mobile-app/app.json`
- `mobile-app/src/services/api.ts`
- `mobile-app/src/screens/FitHubApp.tsx`

**Backend**
- `backend/app/main.py`
- `backend/app/config.py`
- `backend/app/database.py`
- `backend/app/models.py`
- `backend/app/security.py`
- `backend/app/engines/coach_ai.py`
- `backend/app/engines/nutrition_ai.py`
- `backend/app/engines/payments.py`
- `backend/requirements.txt`

**Database and tests**
- `sql/fithub_schema.sql`
- `backend/tests/test_fithub_platform.py`
- `README.md`

### 2.3 Known issues requiring validation and remediation

#### P0 — Production blockers

1. **Demo authentication defaults on.** The inspected config defaults `FITHUB_ALLOW_DEMO_PROFILES` to true. Review mobile startup and backend demo endpoints. Demo accounts must never be silently used in a production build.
2. **Unsafe payment sandbox behavior.** The inspected payment helper accepts a signature when the secret is empty. Production must never accept this path.
3. **Subscription entitlement integrity.** Review every route that changes `subscription_tier` or creates active subscriptions. Client requests must not grant paid access without verified payment or an authorized administrator/gym entitlement.
4. **Weak default JWT secret.** Production must require a high-entropy secret supplied through secure environment configuration.
5. **Wildcard CORS.** Production must use an explicit allowlist for trusted web origins. Native mobile requests do not require opening every browser origin.
6. **SQLite/PostgreSQL mismatch.** Establish one production database strategy and versioned migrations before real users depend on data.
7. **Localhost mobile API default.** A physical Android device cannot use its own `127.0.0.1` to reach a developer laptop backend. Use an explicit development LAN URL and production HTTPS URL.
8. **No verified live AI provider.** The inspected coach and meal analysis engines are deterministic/rule-based. Keep their current behavior clearly labelled until a real provider is implemented.

#### P1 — Reliability and product readiness

1. Add structured API errors, request timeouts, retry rules for safe requests, and offline/connection states.
2. Add robust onboarding and profile validation.
3. Add user-controlled data export and account deletion workflows with clear confirmation.
4. Add rate limiting and abuse protection for login, OTP, AI, upload, and payment endpoints.
5. Add audit trails for subscription state changes and administrative actions.
6. Add a real provider integration test strategy using sandbox credentials and signed test events.
7. Add Android release build validation on a physical device.

#### P2 — Feature depth

1. Real food photo recognition and user correction.
2. Real AI assistant with structured output and grounded user context.
3. Health Connect integration.
4. Voice interface.
5. More complete bilingual/Hinglish localization.
6. Weekly reports and adaptive training.
7. Community and human-coach features after core retention is validated.

---

## 3. Product scope and phased releases

### 3.1 Release stages

| Stage | Objective | Scope |
|---|---|---|
| Stage 0 — Stabilize | Make current code predictable and safe to extend | Auth/demo cleanup, config, DB strategy, test baseline, API/mobile reliability |
| Stage 1 — Private Android alpha | Validate core daily fitness loop with a small group | Onboarding, profile, dashboard, workouts, meal logging, progress, limited AI, basic Health Connect proof-of-concept |
| Stage 2 — Public Android MVP | Launch a dependable freemium app | Google/phone login, paid entitlement flow, reliable AI provider, nutrition database, Health Connect MVP, privacy/account controls, monitoring |
| Stage 3 — Retention and monetization | Improve weekly active use and paid conversion | Adaptive plans, reports, richer food recognition, voice, challenges, better personalization |
| Stage 4 — Expansion | Extend product after evidence of demand | iOS, deeper wearable integrations, community, coach marketplace, live classes, internationalization |

Do not assign calendar deadlines without developer approval. Estimate tasks in small solo-developer-sized units.

### 3.2 MVP must-have scope

**Account and onboarding**
- Google Sign-In.
- Phone number + OTP sign-in.
- Secure account linking so one person does not accidentally create two accounts.
- Fitness onboarding: goal, experience level, available equipment, training days, dietary preference, allergies, and relevant measurements.
- Clear consent before health/fitness data is processed or synchronized.

**Home and progress**
- Today dashboard with a small number of useful metrics.
- Workout plan for today.
- Meal/calorie summary.
- Streak/habit summary.
- Progress history with weight and measurement trends.
- Clear loading, empty, offline, and error states.

**Training**
- Exercise library with instructions, equipment, target muscles, and beginner-safe alternatives.
- Workout plan generation based on goal, experience, equipment, and available time.
- Workout logging with sets, reps, load, duration, and perceived effort where appropriate.
- Workout history and personal records.
- Ability to skip, substitute, or shorten a workout.

**Nutrition**
- Food search and manual meal logging.
- Calories and macronutrients with serving size.
- Indian foods and common international foods.
- Vegetarian, vegan, eggetarian, and non-vegetarian filters where supported by verified food data.
- Allergy warnings based on explicit user-entered allergy data.
- User correction of serving size and nutrition estimates.
- Daily summary and meal history.

**AI**
- Context-aware AI chat.
- Workout generation/adaptation.
- Meal and nutrition suggestions.
- Photo-based food estimation with explicit user confirmation before saving.
- Weekly report generation after enough real activity data exists.
- Daily/weekly quotas and clear free-tier usage display.
- Voice assistant may be staged behind a feature flag if voice infrastructure is not yet ready.

**Wearable / health integration**
- Android Health Connect is the recommended first integration candidate.
- Start with read-only permissions and the smallest useful data set.
- Show the source and sync timestamp for imported data.
- Allow users to disconnect and revoke access.
- Do not promise compatibility with every smartwatch. Devices must write supported records into Health Connect for this route to work.
- Do not collect background location merely to support step counting.

**Commercial**
- Free and Pro tiers.
- Server-authoritative entitlements.
- Real payment provider integration and verified payment events.
- Cancellation, expiry, failed payment, refund, and restore/reconciliation behavior.
- Pricing remains undecided until costs and willingness-to-pay are tested.

### 3.3 Defer until evidence supports it

Do not put these on the critical path for the first Android launch:
- live classes and streaming;
- GPS social feeds and route segments;
- trainer marketplace and payouts;
- B2B gym administration and bulk billing;
- complex social feed, messaging, and user-generated content moderation;
- multiple wearable vendor SDKs individually;
- automatic medical or injury diagnosis;
- automated supplement or medication recommendations;
- advanced body-fat or body-composition inference from photos.

These may be valuable later, but each adds operational, legal, moderation, or support burden.

---

## 4. Recommended architecture — preserve the current stack

### 4.1 High-level architecture

Keep a simple modular monolith:

```text
Android Expo / React Native app
        |
        | HTTPS JSON API
        v
FastAPI backend
  ├── Auth and account module
  ├── Profile and onboarding module
  ├── Workout and exercise module
  ├── Nutrition and food module
  ├── AI orchestration module
  ├── Health Connect sync module
  ├── Subscription and payment module
  ├── Progress and reporting module
  └── Admin / operations module
        |
        ├── PostgreSQL (production source of truth)
        ├── Object storage (meal images, if enabled)
        ├── AI provider (through adapter)
        ├── OTP provider (through adapter)
        ├── Payment provider (through adapter)
        └── Monitoring / analytics
```

Do not split into microservices for the initial product. Keep domain boundaries in modules and services so that a future split remains possible.

### 4.2 Mobile architecture requirements

- Keep API calls in a service layer; screens should not construct arbitrary URLs.
- Keep authentication token handling centralized.
- Do not store provider secrets in the app bundle.
- Use typed request/response models for important APIs.
- Use a consistent API error model.
- Add loading, empty, offline, unauthorized, and retry states.
- Keep UI components reusable and accessible.
- Separate development, preview, and production configuration.
- Keep environment-specific values out of committed source code.
- Do not introduce a large state-management library unless the current implementation demonstrates a real need.
- Keep navigation and existing screen structure unless a measured UX problem justifies a change.

### 4.3 Backend architecture requirements

- Keep route handlers thin.
- Put business logic in domain/service modules.
- Validate requests with schemas.
- Use dependency injection for database sessions and provider clients.
- Keep provider integrations behind interfaces/adapters.
- Use database transactions for multi-step writes.
- Add structured logging with request IDs, but never log tokens, passwords, OTPs, payment secrets, or raw sensitive health data.
- Return stable error codes/messages that the mobile app can handle.
- Add pagination to growing history/list endpoints.
- Add rate limits to abuse-prone endpoints.

### 4.4 Database strategy

The current inspected configuration defaults to SQLite while a PostgreSQL schema file exists separately. Before production:

1. Choose PostgreSQL as the recommended production database.
2. Review existing SQLAlchemy models and the standalone SQL schema for drift.
3. Make SQLAlchemy models + versioned migrations the canonical schema workflow, unless repository evidence supports another explicit decision.
4. Introduce Alembic only after inspecting current dependencies and migration state.
5. Generate an initial migration from the actual models; review it manually.
6. Test migrations against a clean database and a copy of representative development data.
7. Never use `create_all()` as the production schema migration strategy.
8. Preserve SQLite only if it remains useful for local development/tests; ensure behavior is compatible.
9. Add indexes for user IDs, timestamps, foreign keys, lookup keys, and query patterns demonstrated by actual endpoints.
10. Use database constraints for uniqueness and referential integrity, not only application checks.

**Do not automatically delete `sql/fithub_schema.sql`.** First compare it with the SQLAlchemy models and determine whether it is documentation, a deployment artifact, or an independent schema source.

### 4.5 API versioning

Existing routes use `/api/v1/...` in the inspected backend. Preserve that version prefix.

- Do not rename endpoints casually.
- Add new endpoints under the current version where backward compatible.
- If a breaking API change becomes necessary, document a migration plan and coordinate mobile rollout.
- Add OpenAPI descriptions and examples for public app endpoints.
- Never return database objects or internal provider payloads directly.

---

## 5. Detailed implementation recommendations

## 5.1 Stage 0: Stabilization and production safety

### Task S0-01 — Establish a clean baseline

**Inspect**
- repository tree and current branch;
- README setup instructions;
- backend requirements and scripts;
- mobile package scripts;
- backend test configuration;
- environment/configuration files;
- current CI workflows, if any.

**Do**
1. Record current commit SHA and working tree state.
2. Install dependencies only using documented project instructions.
3. Run backend tests.
4. Run mobile `npm run typecheck`.
5. Run mobile `npm test` if the script is available.
6. Record failures before changing anything.
7. Start backend and Expo app using the actual documented commands.
8. Test one physical Android device if available; otherwise mark device validation pending.

**Acceptance criteria**
- A reproducible local setup is documented.
- Baseline test results are recorded.
- Existing failures are listed separately from newly introduced failures.
- No claim is made that the app works on a physical phone without testing it there.

### Task S0-02 — Remove unsafe demo authentication behavior

**Problem observed**
- Backend config defaults `FITHUB_ALLOW_DEMO_PROFILES` to true.
- Review mobile startup code for automatic demo login or automatic token creation.

**Solution**
1. Search all references to `ALLOW_DEMO`, demo profiles, demo tokens, and startup login.
2. Make demo mode explicitly opt-in for local development only.
3. Default demo mode to false.
4. Add environment validation that rejects demo mode in production.
5. Remove automatic demo login from release builds.
6. Keep a clearly labelled demo account only if it is useful for local development or a controlled demo.
7. Add tests that production configuration cannot enable demo login accidentally.
8. Ensure a missing token sends the user to the sign-in flow, not an implicit demo account.

**Acceptance criteria**
- A fresh production-like app session is unauthenticated.
- Demo endpoints are unavailable or disabled in production.
- Local demo use requires an explicit development setting.
- Tests cover both allowed development mode and rejected production mode.

### Task S0-03 — Secure production configuration

**Problem observed**
- A development JWT fallback secret exists in config.
- Wildcard CORS exists in the FastAPI app.

**Solution**
1. Add an explicit environment name, such as development/test/staging/production, using the project's existing config conventions.
2. In production, require a sufficiently long random JWT signing secret from a secret manager/environment variable.
3. Fail application startup if a development fallback secret is present in production.
4. Restrict CORS to exact trusted browser origins; do not use wildcard origins with credentials.
5. Keep native mobile API access working; do not add wildcard origins as a workaround.
6. Set secure production HTTPS at the hosting layer.
7. Review security headers and add only headers appropriate to the actual deployment.
8. Add config tests for missing/weak secrets and invalid production CORS.
9. Provide `.env.example` with placeholders only; never commit actual secrets.

**Acceptance criteria**
- Production cannot start with the development JWT secret.
- Production CORS is an explicit allowlist.
- No secrets are committed or returned in API responses.
- Test and development configurations remain convenient.

### Task S0-04 — Fix mobile API environment configuration

**Problem observed**
- `mobile-app/src/services/api.ts` defaults to `http://127.0.0.1:8000`.

**Solution**
1. Inspect Expo configuration and current environment loading.
2. Use an explicit public API URL variable, such as `EXPO_PUBLIC_API_URL`, for the mobile app.
3. Provide documented values for:
   - local Android emulator;
   - physical Android device on the same LAN as the developer machine;
   - preview APK;
   - production HTTPS API.
4. Do not hardcode a laptop IP address in committed production code.
5. Add a startup/config validation that clearly reports a missing or invalid production API URL.
6. Ensure release builds never point to localhost.
7. Add a health-check screen or diagnostic message that helps distinguish network failure from authentication failure.
8. Do not log auth tokens in network errors.

**Acceptance criteria**
- Debug app can connect to the local backend using the correct device-specific address.
- Preview APK uses the configured reachable API URL.
- Production build rejects localhost URLs.
- API failures display a useful message and retry action.

### Task S0-05 — Standardize database and migrations

Follow Section 4.4. Do not perform a destructive migration. Back up data before any schema-changing operation.

**Acceptance criteria**
- One documented production database is selected.
- Migration history is checked into source control.
- A clean database can be created from migrations.
- Existing records can be migrated without silent loss.
- Automated tests run against a predictable test database.

### Task S0-06 — Subscription authorization audit

**Problem observed**
- Tests exercise a subscription switch endpoint that upgrades a user in the test flow.
- Payment helper can operate in sandbox mode and accepts missing-secret signature verification.
- This does not establish that real payment settlement is integrated.

**Solution**
1. Search every write to `User.subscription_tier`, `UserSubscription`, payment transactions, and mandates.
2. Classify each path: verified payment, gym/B2B entitlement, platform admin grant, local test fixture, or unsafe client-triggered grant.
3. Remove any public client route that can grant Pro/Elite merely because the client sends a plan ID.
4. Keep a separate test-only entitlement helper for tests; ensure it cannot be called in production.
5. Make backend entitlement state authoritative.
6. Store provider order ID, payment ID, subscription ID, event ID, amount, currency, status, and timestamps as appropriate.
7. Verify payment signatures using the real provider secret. Missing secret must fail closed.
8. Verify webhook signatures against the raw request body.
9. Make webhook processing idempotent using provider event IDs and unique constraints.
10. Never activate paid entitlement from a client-supplied success boolean.
11. Handle payment pending, success, failure, refund, chargeback, cancellation, renewal, expiry, and webhook retry.
12. Reconcile subscription state with provider records through a safe scheduled/manual operation.
13. Add audit logs for entitlement transitions.

**Acceptance criteria**
- A user cannot unlock paid features by calling an API with a plan ID.
- A valid provider event can activate the correct entitlement once.
- Replaying the same webhook does not double-activate or double-charge.
- Invalid/missing signatures do not activate paid access.
- Tests cover all state transitions.

### Task S0-07 — Baseline API and mobile reliability

**Solution**
- Add request timeout behavior.
- Normalize API error responses.
- Handle expired token and sign-out cleanly.
- Avoid automatic retry for non-idempotent payment or account-creation operations.
- Add loading, empty, and offline states to critical screens.
- Add pagination for history endpoints if currently unbounded.
- Validate server input and return useful validation messages.
- Add request IDs to logs and error reports.

**Acceptance criteria**
- A temporary backend outage does not crash the app.
- Invalid input produces a readable error.
- Expired authentication returns the user to sign-in.
- Payment and account-creation requests are not blindly retried.

---

## 5.2 Authentication: Google Sign-In and phone OTP

### Goals

- Support Google Sign-In.
- Support phone number + OTP.
- Preserve existing account data.
- Prevent account duplication and account takeover.

### Implementation requirements

**Google**
1. Inspect current Expo SDK and supported authentication packages before choosing a library.
2. Verify Google identity tokens on the backend using the official verification process.
3. Validate issuer, audience/client ID, signature, expiry, and subject.
4. Do not trust an email or user ID sent as plain client JSON.
5. Store a stable provider subject identifier.
6. Define account-linking rules when an existing email/password or phone account uses the same verified email.
7. Do not automatically merge accounts without a secure verification process.

**Phone OTP**
1. Choose an OTP/SMS provider only after developer approval of price, delivery coverage, and privacy terms.
2. Generate OTPs server-side using cryptographically secure randomness.
3. Store only a secure hash of the OTP where practical.
4. Set a short expiry.
5. Enforce resend cooldown, attempt limit, IP/device rate limit, and phone-number rate limit.
6. Never log or return OTP values.
7. Make OTP single-use.
8. Prevent phone-number enumeration.
9. Add abuse detection and spend limits.
10. Do not treat a phone number as proof of identity until OTP verification succeeds.

**Account model**
- A user may have multiple verified login identities.
- Keep a stable internal user ID.
- Add provider identity records only after inspecting current models and migration requirements.
- Define unique constraints for provider + provider subject.
- Keep email/phone verification status explicit.
- Ensure sign-out removes local credentials.
- Consider refresh-token rotation and revocation before broad public launch.

### Acceptance criteria

- Google sign-in succeeds only with a verified identity token.
- OTP cannot be reused or brute-forced.
- Existing users can link a second login method without losing profile/history.
- Duplicate identity linking is rejected safely.
- Tests cover invalid, expired, replayed, and rate-limited OTP attempts.

---

## 5.3 AI platform: real provider, safe orchestration, quotas

### Current baseline

The inspected `coach_ai.py` is a keyword/rule-based assistant. The inspected nutrition module uses a fixed dictionary of food estimates when analyzing a text description. These are useful prototypes, but they are not equivalent to an LLM-powered personalized coach or actual image recognition.

### Recommended architecture

Create a provider abstraction instead of coupling the whole application to one AI vendor.

Conceptual flow:

```text
Mobile request
   -> authenticated API
   -> quota + safety checks
   -> context builder (approved user data only)
   -> AI provider adapter
   -> output schema validation
   -> safety/consistency checks
   -> response + usage/cost record
```

Possible conceptual interfaces (adapt to existing code; do not create blindly):

- `CoachProvider`
- `NutritionVisionProvider`
- `SpeechToTextProvider`
- `TextToSpeechProvider`

Provider selection is **UNDECIDED**. Compare official APIs, model quality, India availability, latency, privacy terms, pricing, structured output support, and image/audio support before recommending a provider. Ask before creating paid resources or sending real user data to a provider.

### AI chat requirements

1. Pass only the profile/context fields required for the request.
2. Do not send password hashes, tokens, phone numbers, email addresses, or unrelated personal data to the model.
3. Use structured system instructions for role, scope, tone, safety, and output schema.
4. Treat model output as untrusted input.
5. Validate structured outputs with backend schemas.
6. Apply timeouts, bounded retries, and graceful provider failure.
7. Record provider, model, token/usage counts, latency, estimated cost, and outcome without storing unnecessary raw sensitive prompts.
8. Make user-facing AI limitations clear.
9. Add prompt-injection defenses: user text and retrieved content must not override system safety or developer policy.
10. Do not allow the model to directly execute database writes, grant subscriptions, or call arbitrary tools.
11. For actions such as saving a plan or meal, return a proposal for user confirmation, then use a normal authenticated API write.
12. Add evaluation examples for common Indian meals, beginner workouts, injury-related questions, and unsupported medical questions.

### AI feature specifications

**A. Personalized AI fitness chatbot**
- Use profile goal, fitness level, equipment, recent workouts, food logs, and recovery data only when relevant and consented.
- Give short, actionable answers.
- Ask for missing essential information rather than inventing age, injuries, equipment, or goals.
- Distinguish general fitness information from medical advice.
- Escalate red-flag symptoms to stop exercise and seek appropriate medical help.
- Do not diagnose, prescribe medication, recommend steroids, or create extreme weight-loss plans.

**B. Personalized workout generation**
- Inputs: goal, level, available equipment, duration, training days, limitations/injuries volunteered by user, and recent training history.
- Output: exercise, sets, reps or time, rest, intensity guidance, warm-up/cool-down, substitutions, and rationale.
- Validate exercise names against the existing exercise library where possible.
- Never invent exercise IDs.
- Respect recovery and avoid repeatedly loading the same muscle group without considering training history.
- User must be able to edit or reject a generated workout.

**C. Indian and international nutrition recommendations**
- Use a structured food database as the source of nutrition facts.
- Treat LLM-generated nutrient values as estimates, not authoritative database values.
- Support local food names, common spellings, regional meals, and household serving units.
- Provide serving size and uncertainty.
- Respect dietary preference and allergies.
- Avoid guaranteeing exact calorie/macronutrient values for restaurant/home-cooked dishes with unknown ingredients.

**D. Photo food recognition**
- Use an image-capable model/provider after provider and cost approval.
- Upload only after explicit user action and consent.
- Resize/compress images on device where appropriate; enforce file size/type limits on backend.
- Store images only if needed; define retention and deletion rules.
- Return candidate foods, estimated serving sizes, confidence/uncertainty, and estimated macros.
- Require user review/edit before writing the meal log.
- Do not infer hidden ingredients, exact oil amount, or exact serving weight from an image.
- Include a manual text/search fallback.
- Do not call the feature “accurate” without measured evaluation.

**E. Calorie and macro estimation**
- Keep calculations deterministic and versioned where possible.
- Store serving size, source, and estimate method.
- Allow correction.
- Explain that targets are estimates and may need professional input for medical conditions, pregnancy, eating-disorder history, or other special circumstances.
- Do not encourage very low calorie intake or punitive food behavior.

**F. Adaptive workout plans**
- Adapt based on completed/skipped workouts, training load, user feedback, and recovery signals.
- Explain why a plan changed.
- Do not overreact to one missed session.
- Always allow user override.
- Keep a record of plan versions and changes.

**G. Weekly reports**
- Generate only when sufficient data exists.
- Show trends, consistency, workouts, nutrition logging, and progress.
- Distinguish measured data from estimated values.
- Avoid false causal claims such as “this workout caused this weight change.”
- Provide one or two practical next steps, not an overwhelming report.

**H. Voice assistant**
- Treat speech recognition and speech generation as separate provider capabilities.
- Ask permission before microphone use.
- Show a text transcript before executing consequential actions.
- Do not allow voice alone to change subscription, delete account/data, or perform sensitive actions without confirmation.
- Add language handling for English and Hindi first; Hinglish support must be evaluated with real utterances.
- Voice may ship after text AI if latency, cost, or reliability is not acceptable.

### Freemium AI quotas

Do not hardcode “unlimited” for paid plans. Even Pro has provider costs and abuse risk.

Recommended initial entitlement model (values are **placeholders to validate**, not final commercial promises):

| Capability | Free | Pro |
|---|---|---|
| AI chat | Small daily allowance | Higher monthly/daily allowance |
| Workout generation | Limited generations | Higher allowance |
| Meal photo estimates | Small trial allowance | Higher allowance |
| Weekly report | Basic summary | Detailed AI-assisted summary |
| Voice assistant | Optional limited trial or disabled at launch | Higher allowance if provider costs allow |
| Manual workout/food logging | Core functionality remains usable | Additional convenience/insights |

Requirements:
- Store usage server-side.
- Enforce quotas on backend, not only in the UI.
- Use atomic quota updates to prevent parallel-request bypass.
- Return `limit`, `used`, `remaining`, and reset time.
- Do not charge the user for a failed provider request.
- Add per-user and global cost ceilings.
- Add abuse controls and an emergency feature kill switch.
- Show a clear upgrade prompt without blocking essential manual tracking.

### AI acceptance criteria

- No fake AI response is labelled as a live model result.
- Provider failures are handled gracefully.
- Structured output is validated.
- Quotas cannot be bypassed by modifying the app.
- Image analysis requires confirmation before logging.
- Safety evaluation tests pass before public release.
- Cost per active user is measurable.

---

## 5.4 Nutrition and food data

### Product requirements

- Include Indian and international foods.
- Support common Indian meals and components: roti/chapati, rice, dal, sabzi, paneer, curd/dahi, idli, dosa, poha, upma, chole, rajma, eggs, chicken, fish, and regional foods as the verified dataset grows.
- Include serving units such as grams, pieces, bowls, cups, and standard packaged servings where reliable.
- Support vegetarian, vegan, eggetarian, and non-vegetarian preferences.
- Support allergies and exclusions.
- Provide food search, recent foods, saved meals, and meal templates.
- Allow correction of calories/macros and serving size.
- Keep source/provenance for nutrition values.

### Data quality rules

1. Do not fabricate nutritional values.
2. Prefer reputable food composition datasets, licensed provider data, or manually reviewed records.
3. Record source, serving basis, region, and last-reviewed date where available.
4. Do not assume every restaurant recipe is standardized.
5. Keep branded/package food data separate from generic food estimates.
6. Barcode support must use a verified product database; do not invent a product from a barcode.
7. If the exact food is unknown, ask the user to select a closest match or enter ingredients.
8. Make the user-facing estimate uncertainty visible.

### Acceptance criteria

- Users can log meals without AI.
- Food search results show serving basis and macro breakdown.
- User can edit portion size.
- Allergy filters are applied consistently.
- Unknown food/barcode cases do not silently return made-up products.

---

## 5.5 Wearables and Android Health Connect

### Recommendation

For an Android-first product, evaluate **Health Connect** as the first integration instead of building separate integrations for every smartwatch brand. Confirm current official Android documentation and permission requirements before coding.

### MVP scope

Start with a limited, read-only integration:
- steps;
- exercise sessions/workout records where available;
- heart rate only if needed and explicitly approved;
- sleep records only if useful and supported by user-connected apps/devices.

Do not promise that all devices provide all data. Data availability depends on the device/app and permissions.

### Implementation steps

1. Inspect Expo SDK 53 compatibility and current Health Connect support options.
2. Verify whether a native module/config plugin is required and whether it works with the intended Expo build workflow.
3. Confirm supported Android versions and device requirements.
4. Build a small technical proof-of-concept before changing the main dashboard.
5. Request permissions individually and explain the purpose.
6. Use read-only access first; do not write health records unless there is a clear product requirement and separate approval.
7. Store source metadata and timestamps.
8. Deduplicate imported records.
9. Handle timezone, units, missing data, and overlapping records.
10. Let the user disconnect and stop future sync.
11. Provide manual entry if Health Connect is unavailable.
12. Avoid background collection until there is a proven user need and clear battery/privacy justification.

### Acceptance criteria

- User can connect and disconnect.
- Permissions are requested only when the feature is enabled.
- Missing provider data does not break the dashboard.
- Duplicate sync does not duplicate steps/workouts.
- Imported data displays source and last-sync time.
- Manual tracking still works if Health Connect is not available.

### UNDECIDED wearable questions

Before implementing beyond a proof-of-concept, ask the developer:
- Which data types are essential at launch?
- Is read-only sufficient for the first version?
- Are there specific devices/brands used by the beta audience?
- Is a native Android module acceptable if Expo managed workflow requires a development build/prebuild?

---

## 5.6 Freemium subscriptions and payment system

### Product strategy

Use a free tier that is genuinely useful and a Pro tier that provides more capacity, personalization, insights, and convenience. Do not make the core app unusable without payment.

### Pricing

Current code/tests include ₹99/month and ₹1,099/year values in the inspected snapshot. These are existing code values, **not validated market prices or a final pricing decision**.

Do not assume these prices are profitable. Before public launch:
1. estimate AI cost per active free and Pro user;
2. estimate hosting, database, storage, OTP, payment, support, and tax costs;
3. interview beta users;
4. test willingness to pay;
5. calculate gross margin and refund/chargeback exposure;
6. get developer approval for final prices.

### Suggested entitlement design

Keep entitlements explicit and server-side, for example:
- `workout_generation_daily_limit`;
- `ai_chat_monthly_limit`;
- `meal_photo_analysis_monthly_limit`;
- `weekly_report_level`;
- `voice_assistant_enabled`;
- `advanced_insights_enabled`.

Use a central entitlement service. Do not scatter plan-name checks across every route and screen.

### Payment provider selection

Payment provider is **UNDECIDED**. Review current official provider documentation and platform billing policies at implementation time.

Important:
- If the app is distributed through Google Play, verify the current Play policy for digital subscriptions and billing in India before choosing an external checkout flow.
- If APK is distributed directly outside Play, confirm legal, payment-provider, and distribution implications separately.
- Do not assume a payment provider's ability to accept money means the app-store distribution policy permits that flow.
- If iOS is introduced later, review Apple in-app purchase rules independently.
- Never store card details or UPI credentials in FitHub.

### Required payment lifecycle

```text
User selects plan
   -> backend creates provider order/subscription
   -> app opens approved provider checkout
   -> provider confirms payment
   -> backend verifies signature / webhook
   -> backend updates entitlement
   -> app refreshes entitlement from backend
```

Handle:
- created;
- pending;
- authorized;
- captured/paid;
- failed;
- cancelled;
- expired;
- refunded;
- disputed/chargeback;
- renewed;
- grace period, if supported;
- cancelled-at-period-end.

### Acceptance criteria

- No client-only paid upgrade.
- Webhook verification is mandatory in production.
- Webhook handling is idempotent.
- Plan/price/amount are validated server-side.
- User can see current plan, renewal date, and cancellation status.
- Failed/cancelled checkout does not grant Pro.
- Subscription state can be reconciled with provider state.
- Test mode is visibly separate from production.

---

## 5.7 UI/UX: premium minimal mobile experience

### Design direction

Use a premium, minimal, clean interface. The product should feel calm and trustworthy, not crowded with charts, gradients, badges, or upsell banners.

### Design principles

- Clear visual hierarchy.
- Consistent spacing, typography, and corner radii.
- High contrast and readable text.
- One primary action per screen.
- Small number of meaningful dashboard metrics.
- Charts only where they answer a user question.
- Avoid excessive animation and heavy assets.
- Support smaller Android screens and accessibility font scaling.
- Keep dark/light mode decision consistent; current app configuration declares dark UI. Do not change the theme globally without a deliberate design review.
- Use consistent components for buttons, inputs, cards, dialogs, tabs, and error states.
- Avoid redesigning every screen in one task.

### Core navigation

The previously proposed navigation concept is:
- Home
- Train
- Diet
- Coach
- Profile

Treat this as a proposed information architecture. Inspect the current navigation and preserve it if it already maps well to these tasks. Do not create duplicate tabs.

### Critical user journeys to polish

1. First launch → onboarding → account creation → profile → home.
2. Home → start workout → log sets → complete workout → progress update.
3. Diet → search food → choose serving → log meal → daily summary.
4. Coach → ask question → receive response → review suggested action → confirm action.
5. Profile → connect Health Connect → grant selected permission → view synced data.
6. Profile → view plan → checkout → verified upgrade → entitlement refresh.
7. Profile → export data / delete account.

### Acceptance criteria

- New user can complete onboarding without dead ends.
- Main daily action is obvious.
- Every async screen has loading/error/empty states.
- No button appears functional if it has no working action.
- No placeholder data is presented as a real user's data.
- UI remains usable on a small Android screen.

---

## 5.8 English, Hindi, and Hinglish

### Recommendation

Launch with English and Hindi for core navigation, onboarding, account, workout, nutrition, payment, consent, and error flows. Add Hinglish conversational support to AI/chat where quality can be evaluated.

### Requirements

1. Introduce a consistent localization strategy after inspecting the current UI.
2. Do not scatter inline language ternaries across screens.
3. Keep translation keys stable.
4. Avoid translating exercise names or food names in a way that makes search impossible; support aliases.
5. Use proper Unicode fonts and test Devanagari rendering.
6. Test long Hindi strings for clipping.
7. Keep legal/payment/consent text reviewed and accurate in both languages.
8. AI language preference should be user-selectable, with an option to follow the language of the user's message.
9. Hinglish should be treated as a conversational style, not a separate complete translation catalog.

### Acceptance criteria

- Critical screens can be switched between English and Hindi.
- No missing-key placeholders appear in release builds.
- Hindi layouts do not clip.
- Search supports relevant English/Hindi aliases where dataset coverage exists.

---

## 5.9 Privacy, security, and health-data protection

FitHub may process personal and health-related information. Treat this as high-risk product data.

### Required safeguards

- Collect only fields needed for a feature.
- Explain why each sensitive permission is requested.
- Obtain clear, informed consent where required.
- Provide a privacy policy and terms reviewed for the intended market.
- Evaluate applicable Indian data-protection requirements, including the DPDP framework and current rules, with qualified legal advice before launch.
- Define retention and deletion periods.
- Provide account deletion and data export workflows.
- Encrypt traffic with HTTPS.
- Use secure storage for secrets and server credentials.
- Use platform secure storage for tokens where appropriate; inspect current AsyncStorage token use and assess a secure-storage migration.
- Apply authorization checks to every user-owned resource.
- Add rate limiting for authentication, OTP, AI, uploads, and payment operations.
- Validate file uploads by size, MIME type, and actual content.
- Keep uploaded meal photos private by default.
- Do not use personal health data for model training unless the user has separately and explicitly consented and the practice is legally reviewed.
- Do not log sensitive values.
- Add audit records for admin access and entitlement changes.
- Have an incident response and backup/restore plan before public launch.

### Health and fitness safety

- FitHub is not a medical diagnosis or treatment product.
- Do not prescribe medicines or supplements.
- Do not tell a user to train through severe pain or red-flag symptoms.
- Provide conservative exercise guidance for beginners.
- Do not generate extreme calorie deficits, starvation plans, purging advice, or unsafe dehydration practices.
- Avoid body-shaming language and unrealistic transformation promises.
- Provide appropriate disclaimers and encourage qualified professional support for medical concerns.

### Acceptance criteria

- Users can understand what data is collected and why.
- Users can disconnect integrations.
- Account deletion follows a documented process and removes or anonymizes applicable data according to approved retention/legal requirements.
- Authorization tests verify users cannot access another user's profile, meals, workouts, or health records.
- Production secrets and sensitive data are absent from logs and source control.

---

## 5.10 Testing strategy

### Backend

- Unit tests for calculations, entitlement logic, quota logic, and provider adapters.
- API tests for auth, profile, workout, nutrition, AI, subscriptions, and account deletion.
- Authorization tests for cross-user access.
- Security tests for invalid JWT, expired JWT, missing roles, rate limits, and unsafe demo settings.
- Payment tests for invalid signature, missing secret, duplicate webhook, failure, refund, expiry, and cancellation.
- Database migration tests on a clean PostgreSQL test database.
- Provider tests using sandbox/mocked clients with explicit labels.

### Mobile

- TypeScript typecheck.
- Unit/component tests for critical UI and API services.
- Tests for token expiry, offline state, API errors, and quota display.
- Android build test.
- Manual smoke test on a physical Android device.
- Permission tests for Health Connect and photo/microphone flows.
- Screen-size and font scaling checks.
- Hindi rendering checks.

### End-to-end smoke test

A release candidate must be tested through this path:

1. Install APK on a clean Android device.
2. Register/sign in.
3. Complete onboarding.
4. View dashboard.
5. Generate or select a workout.
6. Log and complete workout.
7. Search and log a meal.
8. View progress.
9. Use an AI feature within the user's quota.
10. Reach quota limit and verify correct UI.
11. Connect/disconnect Health Connect if supported in that build.
12. Test checkout in provider sandbox, if configured.
13. Verify entitlement only after backend confirmation.
14. Sign out and sign back in.
15. Test account deletion in a non-production environment.

Do not publish until critical-path failures are fixed or explicitly accepted by the developer.

---

## 6. Android APK build and release plan

### 6.1 Development and preview builds

- Confirm current Expo SDK/build tooling compatibility before configuring EAS or native build steps.
- Use a development build when native modules such as Health Connect require it.
- Use a preview APK for internal testers.
- Keep API URL and environment configuration explicit.
- Never embed production secrets in the APK.

### 6.2 APK vs Play Store

- An APK can be distributed directly to a controlled tester group.
- For Google Play distribution, confirm current store requirements and whether an Android App Bundle (AAB) is required for the chosen publishing route.
- Do not assume a sideloaded APK is equivalent to a Play Store release.
- Keep signing credentials private and backed up securely.
- Do not commit keystores or signing passwords.
- Do not change the Android package ID casually; current inspected `app.json` uses `com.fithub.app`.

### 6.3 Release checklist

- Production API uses HTTPS.
- Production database and backups configured.
- Demo mode disabled.
- Debug logs disabled or sanitized.
- App icon, name, version, and package ID verified.
- Permissions reviewed and justified.
- Privacy policy and support contact published.
- Crash reporting configured.
- App tested on a physical device.
- Release APK signed correctly.
- Build artifact checksum and version recorded.
- Rollback plan exists for backend changes.

---

## 7. Monitoring, analytics, and operations

Do not add multiple analytics vendors. Select tools only after comparing cost, privacy, and integration effort.

### Minimum operational visibility

- API availability and latency.
- Error rate by endpoint.
- Crash reports for mobile.
- Database connection and backup health.
- AI provider errors, latency, usage, and cost.
- OTP delivery success/failure and cost.
- Payment webhook success/failure and processing lag.
- Subscription entitlement mismatches.
- Health Connect sync failures.

### Product metrics

Measure only what is useful and disclose analytics appropriately:
- onboarding completion;
- activation (first workout or first meal log);
- weekly active users;
- workout completion rate;
- meal logging frequency;
- AI quota use;
- free-to-Pro conversion;
- churn/cancellation;
- crash-free sessions;
- user-reported usefulness.

Do not collect precise location, contacts, or unrelated device data for analytics.

### Operational runbooks

Create short instructions for:
- backend outage;
- database restore;
- payment webhook failure;
- AI provider outage or cost spike;
- OTP provider outage;
- account deletion request;
- suspected account compromise;
- app release rollback.

---

## 8. Admin and support tools

An admin dashboard is included in the long-term scope, but keep the first operational toolset small.

### Initial admin requirements

- Search users using limited, authorized fields.
- View account status and subscription status.
- View payment event status without exposing payment secrets.
- View AI usage/cost summaries.
- Manage support issues.
- Suspend abusive accounts through audited actions.
- View system health.

### Admin security

- Separate admin roles from normal user roles.
- Require strong authentication.
- Apply least privilege.
- Log all admin actions.
- Do not expose private meal photos or health records by default.
- Do not add an admin “impersonate user” feature without a strong business need and explicit approval.

### Later admin capabilities

- Food/exercise catalog management.
- Content review.
- Coach verification.
- Challenge management.
- Gym/partner operations.
- Refund/support workflow.

Do not build a large CMS before the core consumer app is validated.

---

## 9. Go-to-market and commercial validation

### 9.1 Private beta

Start with a small, invited Android beta. Suggested initial cohort: approximately 20–50 users. This is a planning target, not a commitment.

Recruit a mix of:
- beginners;
- home-workout users;
- gym users;
- vegetarian and non-vegetarian users;
- English and Hindi users;
- users with different Android devices.

### 9.2 Beta feedback

Ask users:
- Could they understand onboarding?
- Did they complete a workout?
- Was logging a meal easy?
- Were food estimates understandable?
- Did the AI answer help?
- Did they trust the recommendations?
- Did the app feel fast and reliable?
- Which feature would make them return tomorrow?
- Would they pay for any feature? Why or why not?

Do not interpret compliments as proof of retention or willingness to pay. Observe repeated use and actual behavior.

### 9.3 Launch gates

Before widening access, require:
- stable sign-in;
- no critical authorization/security issues;
- no unverified subscription upgrades;
- reliable workout and manual meal logging;
- clear data/privacy controls;
- crash/error monitoring;
- successful physical-device smoke test;
- support/contact process;
- known limitations documented.

### 9.4 Pricing validation

The current ₹99/month and ₹1,099/year values observed in code are hypotheses only. Test pricing after estimating variable cost per user. Keep free-tier limits generous enough to demonstrate value but bounded enough to control provider costs.

---

## 10. Prioritized task backlog

The following order is recommended. Do not start every task at once.

### P0 — Must complete before inviting external beta users

| ID | Task | Completion evidence |
|---|---|---|
| P0-01 | Record baseline and run existing tests | Commands and results documented |
| P0-02 | Disable automatic demo auth in production | Production config test + clean sign-in flow |
| P0-03 | Require secure production JWT secret | Startup validation test |
| P0-04 | Restrict production CORS | Config test and documented origins |
| P0-05 | Fix environment-specific mobile API URL | Debug/preview/prod config verified |
| P0-06 | Audit every subscription entitlement write | No client-only paid upgrade path |
| P0-07 | Make payment verification fail closed | Missing/invalid signatures cannot grant access |
| P0-08 | Decide PostgreSQL/migration strategy | Clean DB migration test |
| P0-09 | Verify user ownership/authorization on all personal data routes | Cross-user access tests |
| P0-10 | Add basic API/mobile error and offline states | Manual smoke test |
| P0-11 | Build and test a preview APK | Physical-device test report |
| P0-12 | Privacy and data handling review | Data inventory and consent checklist |

### P1 — Android MVP

| ID | Task | Completion evidence |
|---|---|---|
| P1-01 | Google Sign-In | Verified token flow and tests |
| P1-02 | Phone OTP | Rate-limited, expiring, single-use OTP flow |
| P1-03 | Secure account linking | Duplicate/linking tests |
| P1-04 | Onboarding validation | Complete first-run journey |
| P1-05 | Workout logging reliability | Create/complete/history tests |
| P1-06 | Food search/manual logging | Verified serving/macros flow |
| P1-07 | AI provider adapter | Provider configured without coupling app to vendor |
| P1-08 | AI chat structured output and quota | Validated response and quota tests |
| P1-09 | Meal image estimate + correction | Upload safety and user confirmation |
| P1-10 | Health Connect proof-of-concept | Permission/sync/disconnect test |
| P1-11 | Hindi localization for critical flows | Language QA checklist |
| P1-12 | Payment provider selection and sandbox integration | Verified sandbox lifecycle |
| P1-13 | Subscription entitlement service | Server-authoritative plan access |
| P1-14 | Monitoring and support basics | Error and cost dashboards/runbook |

### P2 — Retention and paid conversion

- adaptive workout plans;
- weekly AI reports;
- voice assistant;
- richer food database and regional coverage;
- improved Health Connect data coverage;
- habit and consistency insights;
- improved progress charts;
- challenge/gamification experiments;
- pricing experiments and subscription analytics.

### P3 — Long-term expansion

- iOS release;
- deeper wearable integrations;
- community and social features;
- coach marketplace;
- live/on-demand classes;
- gym/business partnerships;
- international market expansion.

---

## 11. Definition of done

A task is not complete just because code was generated.

Every task must satisfy the applicable criteria:

1. The implementation matches the approved requirement.
2. Existing behavior was preserved unless a change was explicitly approved.
3. Input validation and authorization are present.
4. Error and loading states are handled.
5. Relevant automated tests were added or updated.
6. Tests were actually run and results recorded.
7. Typecheck/lint/build checks relevant to the change were run.
8. No secrets or personal data were committed or logged.
9. Documentation and `.env.example` are updated where needed.
10. The final diff contains no unrelated edits.
11. Known limitations are documented.
12. The developer receives a concise summary and next step.

### Required agent completion report

Use this format after each task:

```text
TASK:
STATUS: Complete / Partial / Blocked

WHAT I INSPECTED:
- Exact paths inspected

WHAT I CHANGED:
- Exact paths changed
- Short explanation

WHY:
- Problem addressed and reasoning

TESTS RUN:
- Exact command:
- Result:
- If not run, why not:

SECURITY / DATA IMPACT:
- Any permissions, data, auth, billing, or privacy impact

KNOWN LIMITATIONS:
- Honest list

APPROVAL NEEDED:
- Yes/No and what decision is needed

NEXT RECOMMENDED TASK:
- One small next task
```

---

## 12. Agent prompts to use with this document

### 12.1 First prompt — repository audit only

```text
Read FITHUB_PROJECT_RECOMMENDATIONS.md completely before doing anything.

You are the technical project manager and senior engineer for this existing FitHub repository. The developer is working alone and uses controlled autonomy.

For this first task, DO NOT edit files, install packages, run migrations, or change configuration.

1. Inspect the current repository tree and branch.
2. Verify every repository-baseline claim in Section 2 against the current code.
3. Identify changed/deleted/renamed paths compared with the document.
4. Map the current app startup, authentication, API configuration, database, AI, payments, and tests.
5. Report actual implementation status as implemented / partial / mocked / missing / not verified.
6. Identify the top 10 risks in priority order.
7. Propose a small Stage 0 implementation plan with exact existing paths likely to change and acceptance criteria.
8. Identify decisions that require my approval.

Do not invent paths, APIs, environment variables, tests, or provider capabilities. Cite exact repository paths for every codebase claim. Do not claim tests pass unless you run them; for this audit-only task, do not run tests.

Wait for my approval before implementing.
```

### 12.2 Implementation prompt — one approved task at a time

```text
Read FITHUB_PROJECT_RECOMMENDATIONS.md and the approved task description.

Implement ONLY the approved task. Do not expand scope.

Before editing:
1. Inspect the exact files and all related callers, schemas, models, routes, config, and tests.
2. Explain the current behavior and the planned minimal change.
3. Identify migration, security, privacy, compatibility, and cost risks.
4. Ask for approval if the work crosses an approval boundary in Section 0.3.

Then implement the smallest safe change.
Add/update tests.
Run the relevant checks and report exact commands and results.
Review the final diff for secrets, unrelated edits, and incomplete code paths.
Update documentation if behavior/configuration changed.

Do not fabricate integrations or use fake success responses. If a provider or credential is missing, implement a clear adapter boundary and report the blocker; do not pretend the integration is live.

Finish using the required agent completion report in Section 11.
```

### 12.3 Code review prompt

```text
Review the current uncommitted diff against FITHUB_PROJECT_RECOMMENDATIONS.md.

Do not modify files.

Look for:
- broken behavior and regressions;
- missing authorization checks;
- insecure defaults or secrets;
- client-side entitlement trust;
- unverified payment success;
- unsafe data migration;
- missing validation and error states;
- incorrect assumptions about AI output;
- privacy/consent gaps;
- untested code paths;
- dependency or Expo compatibility risks;
- unrelated edits.

For every finding, provide severity, exact file/path and line if available, why it matters, and a concrete fix. Separate confirmed defects from potential risks. Do not invent findings.
```

---

## 13. Decisions intentionally left open

The agent must not silently decide these:

| Decision | Current status | What is needed |
|---|---|---|
| First beta audience details | Recommended beginner/general fitness cohort | Developer confirmation |
| AI provider/model | Undecided | Cost, quality, privacy, latency comparison |
| Monthly AI spend ceiling | Undecided | Developer budget |
| OTP/SMS provider | Undecided | India delivery, price, reliability, privacy comparison |
| Payment provider and billing route | Undecided | Current platform policy + provider review |
| Final Pro pricing | Undecided | Unit economics and user validation |
| Exact free/Pro quotas | Undecided | Provider cost model and beta data |
| Health Connect data types | Undecided | Define minimum useful records |
| Voice provider and languages | Undecided | Quality/cost test for English, Hindi, Hinglish |
| Image storage and retention | Undecided | Privacy and cost decision |
| Hosting vendor/region | Undecided | Cost, latency, backup, compliance review |
| Analytics/crash tools | Undecided | Privacy/cost comparison |
| iOS timeline | Later | Revisit after Android validation |

When a task depends on one of these decisions, the agent should prepare a comparison with trade-offs and wait for approval.

---

## 14. Final operating principle

Build FitHub as a trustworthy fitness product, not as a collection of impressive but unreliable features.

For a solo developer, the correct order is:

1. Make the existing app safe and stable.
2. Make the core workout and nutrition journeys genuinely useful.
3. Add real AI behind clear limits, user confirmation, and measurable cost controls.
4. Add Health Connect in a small, permission-conscious scope.
5. Make payments and subscriptions secure before charging users.
6. Test with a small Android audience.
7. Improve retention and monetization from evidence.
8. Expand to iOS and larger platform features only when the Android product is dependable.

**The agent's job is to improve the current FitHub repository incrementally, prove each change works, and keep the developer in control of important decisions.**
