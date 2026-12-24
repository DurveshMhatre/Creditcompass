# CreditCompass — Phase 5.0 Architecture Discovery & Implementation Plan

**Phase:** 5.0 — Architecture Discovery and Implementation Planning (read-only discovery; no implementation)
**Repository:** `M:\Durvesh Developments\CreditCompass\creditcompass`
**Branch:** `main`
**Current HEAD:** `d745d23f37d52dbeefa71cbef47bdcb24804fdca`
**Discovery date:** 20 December 2026
**Prepared from:** static inspection of the working tree (including uncommitted Phase 3/4/remediation changes), prior Phase 4 verification evidence, and repository configuration/docs. No `.env` contents were read. No application code, migrations, database, or protected files were changed during Phase 5.0. This document lives in `docs/plans/` because file edits outside `docs/plans/` require an approved guardrails plan.

---

## 1. Executive Summary

CreditCompass has a solid modular-monolith foundation: NestJS/Fastify API, PostgreSQL with Drizzle and forced RLS on all 25 tables, JWT verification, shared Zod contracts/domain/api-client packages, a feature-rich Next.js Web app, an Expo Android app, and a CI pipeline covering build/tests/RLS/migrations/secrets/SAST. Phase 4 AI privacy remediation (strict boolean env parsing and history withholding) is present in the working tree and was locally verified previously.

However, the platform is **not production-ready** at the start of Phase 5:

- **Android remains substantially below Web parity**, most visibly in AI Coach (conversation management, Markdown, quota, feedback, plans/acceptance), Academy (categories/search/bookmarks), notification preferences, report editing/deletion, score editing, action history, and session/401 handling.
- **Notifications are only lazy in-app generation on `GET /api/v1/notifications`**. There is no scheduler/worker, no email delivery, no Android push delivery, no device/push-token storage, and no delivery lifecycle/retry tracking. Email/push preference flags persist user intent only.
- **Security hardening gaps remain**: no API rate limiting, no security headers, CORS allowlist is hardcoded to localhost, error envelope/request ID handling is inconsistent, no structured logging/error monitoring, no account deletion/export workflow, no admin audit log, and CI lacks dependency vulnerability scanning.
- **Deployment is undefined in the repository**: no Dockerfile, hosting config, `eas.json`, staging/production environment split, migration runbook, or backup/recovery evidence. Existing hosting arrangements must be confirmed by the founder; none can be inferred.
- **Verification gaps**: Web and Android have placeholder test scripts, no E2E tooling, no component tests, and prior Phase 4 authenticated Web/Android journeys and GitHub Actions verification for Phase 4 remained blocked.
- **Git/CI process risk**: the working tree mixes uncommitted Phase 3, Phase 4, and Phase 4-verification changes; Phase 4 is not committed/pushed. `.github/workflows/ci.yml` is a protected path and hardcodes the migration/policy file list.

Phase 5 should proceed incrementally by subphase, with founder approval gates. The recommended order is unchanged from the master prompt: **5.1 → 5.2 → 5.3 → 5.4 → 5.5 → 5.6**, with security checks run continuously across every subphase.

---

## 2. Current Architecture Assessment

### 2.1 Monorepo layout

| Layer | Path | Observed state |
|---|---|---|
| Web | `apps/web` | Next.js 15 (`^15.3.3`; build reported Next 15.5.31 in Phase 4 smoke), React 19, Tailwind v3, `@supabase/ssr`; App Router. Routes exist for landing, auth, onboarding, dashboard, health/assessment, recommendations, accounts, actions, reminders, notifications, academy, admin academy, coach, scores, report, profile. |
| Android | `apps/mobile` | Expo `~53.0.0`, React Native `0.79.2`, Expo Router `~5.0.7`, new architecture enabled, managed workflow (no `android/` native folder), single stack navigation, Supabase JS + `expo-secure-store`, PKCE Google OAuth. |
| API | `apps/api` | NestJS 11 + Fastify 5, Drizzle ORM 0.44 + `pg`, `jose` JWT verification, Zod env validation, `dotenv`; `src/modules/ai`, `src/credit`, `src/academy`, `src/auth`, `src/profile`, `src/onboarding`, `src/probe`. |
| DB | `db/migrations`, `db/policies`, `apps/api/src/db/schema.ts` | 10 migrations (`0000`–`0009`) + 10 policy files (`001`–`010`) + role/grant file (`000`). 25 tables; all had RLS enabled+forced as verified in Phase 4 (10 policies files cover 25 tables). |
| Shared packages | `packages/contracts`, `domain`, `api-client`, `design-tokens` | Zod contracts/DTOs; pure domain rules (`SCORE_RANGE`, INR paise, Asia/Kolkata); thin typed HTTP client; design tokens. |
| CI | `.github/workflows/ci.yml` (protected) | Jobs: `verify` (build/lint/typecheck/test), `rls-integration` (Postgres 16 service + all migrations/policies + `test:rls`), `guardrails` (sync/check/doctor), `secrets` (gitleaks), `migrations` (squawk), `sast` (semgrep `p/typescript`). No deploy/CD, dependency audit, or E2E stage. |
| Guardrails | `.guardrails/` (protected) | Proposal/approval workflow; write outside `docs/plans/` requires unexpired approval; `git push` is prohibited for the agent; protected workflow files require founder-applied proposals. |
| Docs | `docs/` | Phase 1–4 reports, 6 architecture docs, product spec, screen inventories, `docs/reports/PHASE_4_FINAL_VERIFICATION.md`; `docs/phase-5/` does not exist yet. |

### 2.2 Runtime and request flow

- **Auth:** Supabase Auth issues JWTs. API `JwtAuthGuard` verifies RS256 via JWKS (`jose`), issuer, audience, and UUID `sub`; fails closed if unconfigured. Web uses Supabase SSR cookies + Next middleware. Android uses Supabase JS with SecureStore adapter and `autoRefreshToken: true`.
- **Authorization:** All user-owned data is accessed through `DatabaseService.withUserContext(userId, fn)`, which opens a transaction, runs `set_config('app.current_user_id', $1, true)`, and executes Drizzle queries under restricted role `creditcompass_app`. Admin access is checked server-side by `AdminGuard` against `user_profiles.app_role = 'admin'`.
- **API routes:** all under `/api/v1` except `/healthz` and `/healthz/ready`. Controllers validate bodies manually with shared Zod schemas (no global `ValidationPipe`).
- **AI:** `ProviderRouterService` routes Groq primary / OpenRouter fallback with retries/timeouts; `OpenAiCompatProviderAdapter` handles both; deterministic safety/redaction in `ai-safety.service.ts`; consent checked server-side per request; personalised provider flags default `false`; fallback filters providers by `allowPersonalizedData`; prior history is withheld when leaving personalised mode (remediated in Phase 4 verification). AI usage is logged in `ai_usage_logs` (provider/model/tokens/status/latency only).
- **Frontend clients:** Web pages call `@creditcompass/api-client` directly (each page builds its own client/getAccessToken callback). Android screens similarly construct clients per screen. `api-client` supports timeout and optional retry, but defaults `retries = 0`, does not parse API error envelopes (throws generic `"Request failed with status N"`), does not send `Idempotency-Key`, and has no global 401/session-expiry callback.

### 2.3 Repository/deployment/config facts

- No `vercel.json`, `Dockerfile`, `docker-compose*`, `render.yaml`, `fly.toml`, `railway.json`, `eas.json`, Playwright/Cypress/Jest/Vitest/Maestro/Detox config exists in the repo.
- `.env*` ignored except `.env.example`; example files exist for API, Web, Mobile. `docs/architecture/security-approach.md` documents key boundaries.
- `README.md` is outdated (still says Phase 1.3) and contains informal local-run commands.
- `pnpm-lock.yaml` is protected as a sensitive config path; dependency additions require plan approval.
- Local verification prerequisites from Phase 4: PostgreSQL 18 binaries and `psql` exist; Docker daemon was unavailable in the prior session; Android `adb` and AVD `Pixel_8` exist, no device attached, managed Expo app.

---

## 3. Existing Functionality Inventory

Status legend: **Implemented** = code/route/API present via static inspection; **Partial** = subset present; **Missing** = not observed. Runtime verification is tracked separately in §8; Phase 5.0 did not execute app journeys.

| Module | Web | Android | API / DB | Notes |
|---|---|---|---|---|
| Email/password auth, sign-up, forgot/reset | Implemented | Implemented | Supabase + `/profile/bootstrap`, `/me` | Mobile OAuth debug `console.log`s authorize URL/redirect URI. Web middleware fails open if Supabase env missing. |
| Google OAuth | Implemented (`/auth/callback`) | Implemented (PKCE browser flow, SecureStore) | Supabase | Android OAuth runtime not verified on device. |
| Onboarding & goals | Implemented | Implemented | `/api/v1/onboarding` + tables | Both route based on `onboardingCompletedAt`. |
| Profile | Implemented (name, +91 phone) | Implemented (name, +91 phone) | `/api/v1/profile` | No consolidated settings, account deletion, or export. |
| Dashboard | Implemented (cards + API status) | Implemented (tiles) | `/api/v1/ping` | Android dashboard has no Notifications tile (notifications reachable from Reminders). |
| Credit Academy CMS | Implemented (categories, search, article, bookmark, mark read; admin CMS page) | Partial (flat article list, plain-text article rendering, mark read only) | `/academy/*`, `/admin/academy/*` + 4 tables | Android has no categories/search/bookmarks; no admin CMS on Android (likely Web-admin only — confirm). |
| Credit scores | Implemented (list/create/delete; no edit UI observed) | Implemented (list/create/delete) | `/credit-scores` CRUD (PATCH exists but unused in UI) | Source-aware labelling in contracts/domain. |
| Credit report & issues | Implemented (list/create/delete; no update UI observed) | Partial (list/create only) | `/report-issues` CRUD (PATCH exists) | |
| Credit accounts & utilisation | Implemented (list/aggregate/create/detail update/archive/delete/snapshots list; sample reset) | Implemented/Partial (list/aggregate/add/detail balance update/delete/snapshots list) | `/credit-accounts` CRUD, snapshots, utilisation + tables | `upsertAccountSnapshot` endpoint not used by any UI; Android update sends balance only; sample reset absent on Android. |
| Credit Health assessment | Implemented | Implemented | `/credit-health`, `/credit-health/assessment` | Deterministic engine in `packages/domain`. |
| Recommendations | Implemented (list/state updates; detail route exists) | Implemented (list/detail/state + create action) | `/recommendations` | |
| Action Tracker | Implemented (list/filter/counts/create/update/delete/history) | Partial (list/create/update/delete; no history UI) | `/actions` + history table | |
| Reminders | Implemented (list/create/mark paid/delete) | Implemented (list/create/mark paid/delete) | `/reminders` CRUD + table | Dates stored as `next_due_date` text (YYYY-MM-DD); day-level lead time; no time-of-day. |
| Notifications | Implemented (list/unread/mark individual/all/preferences for inApp/email/push) | Partial (list/unread/mark all only; no prefs, no individual read, no link navigation) | `/notifications` + preferences + tables | In-app notifications generated lazily on `GET /notifications`; email/push only stored flags. |
| AI Coach | Implemented (availability, quota, consent, educational/personalised modes, conv create/select/delete, history, suggested topics, feedback, Markdown via sanitised `react-markdown`, provider attribution/context/academy refs, plans generate/accept into Action Tracker) | Partial (availability badge, consent switch, resumes first conversation, plain-text send/chat, basic loading/error states) | `/ai/*` + 6 tables; privacy gates and history withholding in place | Android lacks quota, conversation management, Markdown, feedback, plans/accept, provider/context metadata, consent error handling. |
| Admin Academy CMS | Implemented with server-side `AdminGuard` | Missing (not planned mobile?) | `/admin/academy` | No admin audit log; no admin UI link protection relied on API only. |
| Settings/account lifecycle | Partial (profile + prefs spread across pages) | Partial (profile + coach consent) | None for account deletion/export | Required by 5.3/5.6. |

### Functional parity gaps (Android vs Web)

Confirmed from code inspection:

1. **AI Coach** — missing conversation list/create/select/delete, quota display, feedback submission/status, AI plan list/generate/accept-to-Action-Tracker, safe Markdown rendering, provider attribution/context summary/Academy reference display, consent error handling, duplicate-submit protection beyond the send button guard.
2. **Academy** — missing category filter, search, bookmarks toggle, richer safe Markdown rendering; article view is a naive split renderer.
3. **Notifications** — missing channel preferences UI, individual mark-read, notification link/deep-link navigation, unread badge/entry on dashboard; no email/push controls.
4. **Report** — missing delete (and update) UI despite API support.
5. **Scores** — missing edit UI despite API PATCH support.
6. **Accounts** — missing archive/restore, limit update/effective date, sample reset, explicit snapshot controls.
7. **Actions** — missing action history UI and Web filter/count parity (Android list/create/update/delete only).
8. **Session/error resilience** — no global 401/session-expiry handling; screens show errors without redirecting to re-auth; no offline/degraded-state banner; only API status card on Web requests retries; API client does not surface server error messages.
9. **Navigation/accessibility/performance** — single stack with no deliberate tab structure for main modules; most screens are `ScrollView` + `.map` (long Academy/notifications/AI threads not virtualized); accessibility labels/touch-target review not yet performed; Android lacks consistent form spacing/keyboard-avoidance beyond Coach; no shared mobile API/client helper (client construction repeated in screens).
10. **Platform-specific UI should remain platform-specific** — do not port Web layout literally; maintain Stitch-derived tokens/styles (`@creditcompass/design-tokens`, `docs/product/android-screen-inventory.md`).

### Screens/routes not yet present on Android

- No `auth/callback` route file (OAuth is handled through `WebBrowser.openAuthSessionAsync` return URL; fine for current flow, but cold-start deep-link handling should be verified in 5.1).
- No admin CMS routes (confirm whether Web-only is acceptable).
- No dedicated settings screen/account deletion screen (to be designed in 5.3/5.1).

---

## 4. Notification Infrastructure Assessment

### 4.1 Existing structures

- `reminders`: `id`, `user_id`, `title`, `reminder_type` (`statement_closing|payment_due|emi_due|credit_check_in|custom`), `next_due_date` (text date), `recurrence` (`once|weekly|monthly`), `remind_days_before` (0–30), `amount_paise`, `currency` (INR), `autopay_enabled`, `status` (`active|completed|paused`), `note`, `last_completed_at`, `version`, timestamps. RLS owner isolation; partial-style index `reminders_user_id_idx` (check migration index details), CHECK constraints.
- `notifications`: `id`, `user_id`, `dedupe_key`, `category` CHECK (`reminder_due|reminder_upcoming|system`), `title`, `body`, `link_href`, `is_read`, `created_at`; UNIQUE `(user_id, dedupe_key)`; RLS owner isolation.
- `notification_preferences`: `user_id` PK, `in_app_enabled` (default true), `email_enabled` (default false), `push_enabled` (default false), `default_days_before` (0–30), `updated_at`; RLS owner isolation. No per-category controls; no unsubscribe token; no quiet hours/time-of-day.
- `user_profiles.timezone` exists (default `Asia/Kolkata`) and could supply local timezone; reminders currently lack a time-of-day/scheduled-at field and `next_due_date` is a date string.

### 4.2 Current delivery behaviour

- In-app notifications are generated lazily inside `GET /api/v1/notifications` by scanning active reminders where `daysAway <= remindDaysBefore`, using `dedupe_key = rem:<id>:<dueDate>:<due|upcoming>` and `ON CONFLICT DO NOTHING`. No notifications exist until the user opens the notifications endpoint/list.
- No background process, scheduler, cron, worker, queue, outbox, retry job, or provider integration exists anywhere in the API (grep for schedule/cron/worker/resend/nodemailer/sendgrid/expo-notifications/fcm/Sentry returned nothing).
- Email and push flags are stored only; no email package/config/env or push token table/config exists. `apps/mobile/app.json` has no notification plugin, permissions, icon/splash config, or EAS project config. `expo-notifications` is not installed.
- In-app notification body currently includes reminder title, due date, and formatted amount (`₹`); any push/email channel must avoid sensitive financial details in payloads/subject lines per Phase 5 privacy requirements.

### 4.3 Recommended Phase 5.2 architecture (proposal — not implemented)

- Keep existing tables and APIs; do not duplicate notifications.
- Add a database-backed delivery outbox/lifecycle and device registration:
  - `device_push_tokens` (or `push_devices`): `id`, `user_id`, platform, Expo push token (unique), device identifier/name, active flag, last_seen_at, created_at/updated_at; RLS owner isolation; token registration/unregistration endpoints authenticated by JWT; push token is not identity.
  - `notification_deliveries`: `id`, `notification_id` FK, `user_id`, channel (`in_app|email|push`), status (`pending|processing|sent|failed_permanent|retry`), attempts, next_retry_at, locked_at, locked_by, provider_message_id (nullable), failure_category (safe enum/text), created_at, sent_at; unique constraint per `(notification_id, channel, destination_key)` to prevent duplicates; indexes for due/claim queries; RLS.
  - Optionally extend notification categories/preferences via additive migration (new columns or table) to support per-category and channel controls; keep existing category CHECK compatible or expand via additive constraint migration.
- **Worker strategy:** In-process NestJS worker using DB-backed atomic claim (`FOR UPDATE SKIP LOCKED` or lease columns) so multiple API instances cannot double-claim; periodic tick via Nest scheduler or lightweight interval initialized only when worker is enabled; bounded retries with exponential backoff and failure classification; stale lock recovery; graceful shutdown. No Redis/Kafka/queue infrastructure. Worker enablement must be configurable per deployment to avoid duplicate schedulers where hosting supports one instance; DB claims remain safe even with multiple instances.
- **Channels:**
  - In-app: existing table + mark read; keep dedupe.
  - Email: server-side adapter with conditional configuration (e.g., provider selected by founder—Resend only if already chosen/configured; do not add credentials/packages without approval). HTML escaping, verified sender, preference checks, unsubscribe/preferences link, no sensitive financial data in subject/preview.
  - Android push: Expo-compatible approach matching Expo SDK 53; permission rationale UI; token registration/refresh/unregister on logout; notification tap deep-link navigation; invalid token handling; server-side authorization checks. Package additions (`expo-notifications` etc.) require plan approval and lockfile update.
  - Web push: optional, not blocking.
- **Scheduling:** Use user timezone for due-date evaluation; store timestamps UTC; respect preference enable/disable, pause/completed/cancelled reminders, reschedule on reminder changes, and avoid duplicate sends using dedupe + unique delivery constraints. Decide day-level vs time-of-day reminder scheduling based on existing data model (recommend additive `remind_time` only if needed; otherwise schedule on date boundary using user timezone with documented limitation).
- **Real delivery tests:** mocked adapters for automated tests; a small real delivery only after founder configures credentials and approves recipient/device.

---

## 5. Security & Privacy Assessment

### 5.1 Strengths already in place

- RS256 JWT verification via JWKS with issuer/audience/UUID-sub validation; missing/invalid/expired/wrong-key/wrong-issuer/wrong-audience tokens rejected; fails closed when unconfigured (`security.test.mjs`).
- Admin authorization enforced server-side from DB role (`AdminGuard`), not JWT metadata.
- RLS applied to all 25 tables with `ENABLE` + `FORCE`, restricted `creditcompass_app` role (`NOSUPERUSER NOBYPASSRLS`), transaction-local `set_config('app.current_user_id', $1, true)`; cross-user API access returns 404 patterns; verified in Phase 4 (9 RLS suites/10 tests + full AI-table probe).
- AI privacy boundaries: server-only keys, strict boolean parsing defaults (remediated), provider eligibility enforcement including fallback, consent gate server-side, educational default, history withholding on consent withdrawal/mode switch, redaction/injection guards, sanitized error categories, no raw prompts/financial context in usage logs.
- Env validation with Zod; secrets confined to `apps/api` env; client env examples contain only public Supabase URL/anon key and API base URL; `.env*` ignored; gitleaks in CI; guardrails protect sensitive paths and agent restrictions.
- AI provider errors and tests show no credential leakage; provider credentials were never printed in reports.

### 5.2 Gaps and risks identified

| Finding | Severity (initial) | Evidence / notes |
|---|---|---|
| No rate limiting on any API route (AI generation, feedback, notifications, general CRUD). AI has per-user daily quota only for chat messages, not plans/feedback, and not distributed-safe? Quota counts usage rows but concurrent requests could race. | High | No `@nestjs/throttler`/rate-limit plugin/config observed; `AI_DAILY_USER_LIMIT` only. |
| No HTTP security headers on API or Web; no Web CSP. | High | No helmet/Fastify hooks; `next.config.mjs` has no `headers()`; inline Google Fonts stylesheet/link in root layout. |
| CORS hardcoded to `http://localhost:3000` / `http://127.0.0.1:3000`; no production origin env. | Medium/High | `apps/api/src/main.ts`. |
| Inconsistent error envelope and request IDs. Guard throws `{ error: { code, message, requestId } }`; many controllers throw `{ code, message }` or nested objects with hardcoded `requestId` strings (`"validation"`, `"not-found"`, `"conflict"`, `"unknown"`). No middleware sets/echoes `X-Request-Id`; no global exception filter. | High (API contract/reliability + R9) | grep of controllers; `ApiErrorSchema` expects `{error:{code,message,requestId}}`. |
| Web middleware fails open when Supabase public env vars are missing (`return NextResponse.next()`), so protected routes are not guarded under misconfiguration. | Medium | `apps/web/src/middleware.ts`. `next` redirect param drops query strings. |
| Android has no global handling for 401/unauthenticated API responses or expired sessions; screens show an error and stay on page. Tokens stored in SecureStore (good), auto-refresh enabled, but session re-auth UX unverified. OAuth flow logs redirect URI and authorize URL via `console.log`. | Medium | `apps/mobile/src/lib/oauth.ts`, auth screens. |
| API client ignores API error body (always generic HTTP status message), does not send `Idempotency-Key`, defaults retries to 0; R6 idempotency not implemented server-side either. | Medium | `packages/api-client/src/index.ts`; create endpoints rely on domain constraints/dedupe only. |
| No account deletion or data export endpoint/workflow; deletion of Supabase auth identity requires an admin path not currently implemented/configured (no service-role usage in API). | High (product/compliance requirement) | No grep hits for delete-account/export; env example has no service-role key (and must remain server-only). |
| No admin audit trail for CMS mutations; no structured audit records. | Medium | Academy admin controller mutates articles directly. |
| CI lacks dependency vulnerability audit/SBOM; `semgrep` uses `p/typescript` only; no container/IaC scanning (none exists); no E2E. | Medium | `ci.yml`. |
| Notification/email/push architecture not present → future provider secrets, token handling, and unsubscribe security will need design. | High (Phase 5 scope) | See §4. |
| No logging/error monitoring infrastructure; if added, must redact tokens, prompts, financial context, DB credentials. | High (operational/privacy) | No logger/Sentry/analytics observed; only `console.log` in API startup and mobile OAuth. |
| No backup/restore configuration or evidence in repo; Supabase project settings/plan unknown. | High (operational) | Must not claim backup reliability; document founder/Supabase configuration. |
| Rate-limit brute-force protection for auth is delegated to Supabase Auth; should verify Supabase settings; API does not expose password endpoints. | Medium | Confirm at 5.3/5.4. |
| `apps/api/src/config/env.ts` has default `NODE_ENV` and CORS origins not env-driven; production config should fail/warn when required env missing. | Medium | 5.4. |
| Some schema/code drift: Drizzle schema uses `integer` for `remind_days_before`/`default_days_before` while migrations use `bigint`; harmless at current bounds, worth aligning or documenting. | Low | `schema.ts` vs `0007`. |

---

## 6. Deployment Infrastructure Assessment

- **Current arrangements in repo:** none. No hosting/provider config for Web/API, no domain/DNS/SSL config, no EAS/Android release config, no staging/production environment definitions. The only external services referenced are Supabase (auth/db), Groq/OpenRouter (AI), and local PostgreSQL in development/CI. No Resend/email/Sentry/analytics credentials exist in examples.
- **Environment model today:** single `.env.example` per app; local defaults (`127.0.0.1:4000` API, `localhost:3000` Web, `10.0.2.2:4000` Android emulator); no staging settings; production database in `apps/api/.env` (per Phase 4 discovery) must not be used for tests.
- **Python/Node runtime:** Node >=24, pnpm 12.30.1 lockfile, Turborepo.
- **API production-readiness gaps:** startup validates env and enables shutdown hooks, has `/healthz` + `/healthz/ready` (503 if DB unavailable) and graceful shutdown; but CORS hardcoded, no logging/security headers/rate limits, no readiness for worker/new dependencies, DB pool fixed (`max: 10`, statement timeout 5s) not env-configurable, no production start docs. No container/process file exists.
- **Web production-readiness gaps:** builds and serves (Phase 4 smoke verified `/`, `/sign-in`, redirects for `/coach`, `/dashboard`); no explicit security headers, no metadata/SEO beyond title/description, uses remote Google Fonts; Supabase SSR callback exists (`/auth/callback`). Hosting unknown.
- **Android release-readiness gaps:** `app.json` has name/slug/scheme/version 0.1.0/package `com.creditcompass.app`; no `versionCode`, icons, splash assets in config, notification config, `eas.json`, build profiles, signing config, or release process; no native project; developer must use EAS or prebuild; OAuth redirect uses `creditcompass://auth/callback` (Supabase redirect allowlist must be confirmed).
- **Database deployment:** migrations are raw SQL files; CI applies all migrations/policies manually in order; no `drizzle.config.*` observed; no migration tracking table/tool at runtime; background worker/new migrations in 5.2 will require updating the protected CI workflow file list (founder must apply proposed `.github/workflows/ci.yml` change; agent must not edit protected path).
- **Backups/recovery:** no documented strategy, RPO/RTO, or restore test; must be documented after confirming actual Supabase plan/features (PITR/backups depend on plan). Do not claim backup reliability without evidence.

---

## 7. Monitoring & Observability Assessment

- **Health checks:** `GET /healthz` (liveness, always ok) and `GET /healthz/ready` (DB SELECT 1 readiness, 503 if unavailable) exist and are tested; `/api/v1/ping` exposes DB state, score range, India defaults. No AI provider/worker health or status endpoint (AI outage should not make core API unhealthy).
- **Structured logging:** absent. Only `console.log` on startup; no request logging, correlation IDs, severity/environment fields, duration, or safe error categories. Existing error handlers don't emit logs. Privacy-safe logging must be added without logging tokens/prompts/finances.
- **Error monitoring:** none (no Sentry/GlitchTip/analytics dependency/env); Web has no `error.tsx`/global error boundary observed; Android no crash reporting; API errors rely on framework defaults.
- **AI observability:** per-request usage rows (`ai_usage_logs`: provider, model, status, fallback, latency, tokens, prompt version) exist; `GET /status` reports availability/consent/quota. No aggregated metrics, failure-rate tracking, alerting, or provider-outage detection.
- **Notification observability:** will depend on 5.2 delivery table; today no delivery attempts/status exist. In-app generation has no metrics.
- **DB observability:** no slow-query logging, pool metrics, or index-usage analysis; health probe only.
- **Alerting:** undefined. Phase 5.5 should define practical thresholds (API unavailable, repeated 5xx, DB connectivity, latency, AI outage, notification failure/backlog, worker heartbeat/failure, auth failure spikes) and document where configured; avoid paid services without approval.

---

## 8. Existing Test Coverage Assessment

### 8.1 Automated tests in repo (as inspected; last full run was in Phase 4 remediation session)

| Suite | Location | Coverage | Last known result |
|---|---|---|---|
| Domain | `packages/domain/test` | India defaults, INR paise formatting, score range, utilisation, credit-health heuristics | 16 tests, passed (prior session) |
| Contracts | `packages/contracts/test` | Schema/domain consistency, score range/source, money/error/ping | 4 tests, passed |
| API client | `packages/api-client/test` | Ping parsing and 5 failure modes | 6 tests, passed |
| API unit/security | `apps/api/test` | JWT guard, health/readiness/ping, Phase 2/3 validation guardrails, Phase 3 reminders math, Phase 4 AI router/safety/env/history | 36 tests (9 Phase 4), passed; full suite 62/62 passed previously |
| RLS integration | `apps/api/test/*-rls.test.mjs` + `rls-integration` | Profile, onboarding/scores/issues, accounts/snapshots, health/recommendations, actions/history, reminders/notifications/prefs, academy/admin, AI conversations/messages/consent/plans, role non-bypass | 9 suites / 10 tests, passed previously (isolated local PG18); AI feedback/unauthenticated context verified by additional ad-hoc probe, not automated |
| Web | `apps/web` | placeholder script (`tests added in Phase 1.8`) | No tests exist |
| Android | `apps/mobile` | placeholder script | No tests exist |
| Migration lint | CI squawk | 10 migration files | 0 issues previously |
| Guardrails | `guard sync --check` | Rule sync | OK previously |

### 8.2 Missing test layers

- No Web component/unit tests, no E2E browser tests (Playwright/Cypress absent).
- No Android component/navigation/session tests, no emulator/device automation (Maestro/Detox absent).
- No real authenticated Web/Android journey verification (Phase 4 blockers remain).
- No tests for notifications delivery/worker/retries/idempotency/email/push (not implemented yet).
- No tests for rate limiting/security headers/CORS/error envelope/request IDs/account deletion/idempotency.
- No dependency vulnerability scanning or performance/accessibility test baseline.
- RLS automation should be expanded to all tables/policies added in Phase 5 and to AI feedback/unauth cases.

---

## 9. Technical Debt & Production Risks (prioritized)

### Critical / release blockers

1. **Android feature parity gaps** (AI Coach, Academy search/bookmarks/categories, notifications preferences, report edit/delete, score edit, action history, session/401 handling) — Phase 5.1.
2. **No notification delivery architecture** (worker/scheduling/email/push/device tokens/delivery lifecycle/retries) — Phase 5.2.
3. **No deployment configuration/environment separation/release process** and unverified backups — Phase 5.4.
4. **Git/CI state**: mixed uncommitted Phase 3/4 changes; no Phase 4 commit/push/CI run; protected CI workflow requires founder-managed updates for new migrations/tests.
5. **Verification gaps**: authenticated Web/Android journeys and E2E not executable without approved synthetic test auth/accounts/tooling.

### High

6. No API rate limiting, security headers, structured logs, error monitoring, or alerting.
7. Inconsistent API error envelope/request ID handling; Web middleware fail-open; API client error parsing/401 handling/Idempotency-Key gaps.
8. No account deletion/data export lifecycle or admin audit trail.
9. Notification privacy: in-app body includes amount/title; email/push designs must omit sensitive financial details.
10. No dependency vulnerability scan in CI; web/mobile test scripts are placeholders.

### Medium

11. Mobile OAuth debug logging and repeated client construction; no shared API helper hook.
12. Web missing edit UI for scores/report (API supports PATCH); account snapshot endpoint unused by UI; Android update surface narrower (balance only).
13. Lists are non-virtualized (`ScrollView` + map) on Android and potentially unbounded API lists; performance not measured; accessibility not audited.
14. Outdated README/architecture docs; no `docs/phase-5/` yet.
15. AI quota counting uses UTC day (`startOfTodayUtc`) rather than user timezone (document/confirm intended), and no per-endpoint plan/feedback rate limits.

### Low

16. Drizzle `integer` vs SQL `bigint` drift for small numeric fields.
17. No registry of environment variables beyond `.env.example` comments; need inventory table in 5.4.
18. `GET /notifications` has side effects (writes on read); acceptable short-term but note for future pagination/delivery redesign (keep compatible in 5.2).

---

## 10. Recommended Phase 5 Implementation Plan

Each subphase follows: **inspect → plan → founder approval → implement → test → report → next approval**. Approval gates must be requested before edits outside `docs/plans/` (guardrails proposals in `docs/plans/*.json`, human runs `guard approve`). Because guardrails approvals expire (default 240 minutes), large subphases should be split into reviewable batches.

### Phase 5.1 — Android Functional Completion & Web Parity

**Reusable components:** All existing API endpoints/contracts (`packages/contracts`), `@creditcompass/api-client`, `@creditcompass/domain` formatters, `@creditcompass/design-tokens`, Phase 4 AI APIs, existing Android screens/auth/SecureStore/OAuth, Web patterns for AI Coach/notifications.

**Missing capabilities:** Android AI Coach parity (conversation list/create/select/delete; quota/readiness; consent UX/error handling; safe Markdown; feedback with submitted state; AI plans list/generate/review/accept-to-tracker; provider/context metadata and academy links; duplicate-submit protection; loading/empty/error/offline states); Android Academy search/categories/bookmarks/richer Markdown; Android notifications prefs/individual read/link navigation/dashboard entry; Android report delete/update; score edit; action history; account archive/limit/sample-reset; shared mobile API helper; session-expiry handling and 401 re-auth; remove OAuth debug logs; virtualization and accessibility labels.

**Backend changes:** Mostly reuse existing APIs. Possible small shared fixes if needed: ensure error body parsing in `@creditcompass/api-client` (could be shared with 5.3) and consistent error envelope; API endpoint additions only if a genuine parity blocker emerges (none identified for AI Coach—plans/feedback/conv mgmt already exist). Do not invent new APIs.

**Database changes:** None expected for 5.1. If any are later discovered, use additive migration + RLS test + founder-applied CI update.

**Web changes:** Unify Academy article rendering with sanitized `MarkdownContent`; fix minor Web parity gaps (score/report edit UI if approved; ensure notification links/prefs remain consistent); middleware fail-closed behavior and auth redirect query preservation (security-adjacent, coordinate with 5.3); shared API error handling.

**Android changes:** `apps/mobile/app/coach.tsx` major completion; new mobile components (e.g., Markdown renderer, plan cards, conversation drawer/list); update `academy.tsx`, `article-details.tsx`, `notifications.tsx`, `report.tsx`, `scores.tsx`, `actions.tsx`, `accounts.tsx`, `account-details.tsx`, `reminders.tsx`/`create-reminder.tsx`, `dashboard.tsx`, `_layout.tsx`, `src/lib/auth-context.tsx`, `src/lib/oauth.ts`, new `src/lib/api.ts` (or hook), possibly `package.json`/`pnpm-lock.yaml` if a Markdown dependency is required (evaluate safe minimal option; custom pure RN renderer preferred if it meets headings/paragraphs/bold/italic/lists/code/links/tables requirements without unsafe HTML; avoid Web-only dependencies).

**Infrastructure changes:** None required. If tests need a runner, prefer Node built-in tests on pure helpers to avoid unnecessary infra; manual emulator/device testing remains required.

**Security implications:** Do not execute/interpret HTML in Markdown; validate external URLs; keep server-side consent/provider caps; never rely on local consent state; SecureStore unchanged; remove auth flow URL logs; 401 handling must sign out/re-auth safely.

**Testing strategy:** typecheck/lint; API tests; pure-helper unit tests (Markdown escaping/link validation/session helpers) where runnable; Web build; Android Expo start/build checks; manual emulator testing on `Pixel_8` (fresh install, authenticated session, expired session, poor network/offline, background/resume, app restart, notif/chat flows as available). Physical device if available. Document untested items honestly.

**Dependencies:** Requires existing Phase 1–4 API; independent of 5.2 implementation (can be inspected in parallel, but implementation order 5.1 first per prompt). No new backend/db dependency expected.

**Estimated complexity:** **High** (broad UI work; AI Coach is substantial; testing needs emulator/device availability).

**Proposed deliverables:** `docs/phase-5/PHASE_5_1_ANDROID_PARITY_REPORT.md` (requires approved plan for `docs/phase-5/` writes).

**Recommended batching:** (A) AI Coach parity + shared API/session handling + pure tests; (B) remaining module parity (Academy/notifications/reports/scores/actions/accounts) + accessibility/virtualization review. Each batch gets its own guardrails approval.

---

### Phase 5.2 — Notification System & Background Processing

**Reusable components:** `reminders`, `notifications`, `notification_preferences` tables; RLS pattern; reminder CRUD/update/mark-paid; `GET/PATCH/POST` notification endpoints; user timezone; dedupe key/unique constraint; health endpoints; modular API structure.

**Missing capabilities:** Device push token registration/lifecycle; notification preferences per channel/category; delivery outbox/lifecycle; scheduled worker with retries/idempotency/stale recovery; in-app generation independent of opening notifications (worker-generated) while preserving lazy compatibility; email adapter; Android push adapter (Expo); notification tap deep-link; unsubscribe/preferences for non-essential email; delivery observability.

**Backend changes:** New `notifications` service/module (dispatcher, channel interfaces, email adapter gated by env, Expo push adapter gated by env, mockable for tests); worker/scheduler with DB-backed claim/lease and bounded retries; endpoints for push device register/unregister and extended preferences; keep existing endpoints compatible; ensure user preference enforcement and RLS. No Redis/Kafka/queue infrastructure.

**Database changes:** New additive migration(s) for `device_push_tokens` and `notification_deliveries` (and any preference/category columns needed) with UUID PKs, FKs, unique constraints, indexes for due/claim queries, status/attempt checks, retention-friendly timestamps; corresponding RLS policy file(s) with owner isolation and grants; RLS tests; squawk clean; tested on disposable PostgreSQL database first; founder applies remote. Update protected CI workflow proposal (founder applies) to apply new files and run tests. Do not modify historical migrations.

**Web changes:** Notification preferences UI (channels + categories), delivery status/feedback as appropriate, preference synchronization; ensure link handling; no sensitive financial info in emails. Possibly Web push deferred/not blocking.

**Android changes:** Notification permission rationale flow (avoid repeated prompts), Expo push token registration/refresh, unregister on logout, notification handlers/tap deep links to destination, preferences UI synced with backend, invalid token handling. Requires compatible Expo SDK 53 packages (plan approval + lockfile update).

**Infrastructure changes:** Provider configuration and credentials (founder-supplied email provider/domain verification; Expo/EAS project ID/push credentials); environment variable inventory updates in `.env.example` (placeholders only); worker enablement strategy compatible with hosting (confirm in 5.4/infra discovery; DB claims safe with multiple instances). Real delivery test only after founder configures creds and approves test recipient/device.

**Security implications:** Server-side sending only; verified sender; HTML escaping; no sensitive financial data in push/email payload/subject; push token treated as routing only (JWT/RLS authorization remains mandatory); unsubscribe/preference authorization; rate limits on registration/preferences; token invalidation on logout; secrets server-side only.

**Testing strategy:** Unit tests with mocked providers; idempotency/duplicate prevention; retry/backoff bounded attempts; concurrency claim test (two workers cannot send same delivery); stale lock recovery/worker restart; timezone boundary tests; preference enforcement; RLS isolation for new tables; invalid token handling; mocked tap/deep-link validation; migration lint + disposable DB apply; emit real delivery only after approval. Expand automated RLS tests.

**Dependencies:** Phase 5.1 Android push integration point; hosting constraints confirmation for worker; provider credentials from founder.

**Estimated complexity:** **High** (new schema/worker/providers, reliability semantics, external credentials).

**Deliverables:** `docs/phase-5/PHASE_5_2_NOTIFICATION_ARCHITECTURE.md`, `docs/phase-5/PHASE_5_2_NOTIFICATION_TEST_REPORT.md`.

---

### Phase 5.3 — Security, Privacy & Data Protection Hardening

**Reusable components:** JWT guard/admin guard/RLS infrastructure; AI privacy controls; env validation; guardrails/CI scanners; existing RLS tests; domain conventions; contracts.

**Missing capabilities:** Rate limiting per endpoint category; security headers (API+Web); env-driven CORS allowlist; uniform error envelope with real request IDs and global exception handling; structured privacy-safe logging (coordinate with 5.5); account deletion/data export lifecycle; admin audit records; Idempotency-Key handling per R6 where feasible; dependency vulnerability scanning; client 401/session robustness; RLS regression expansion for all tables; security docs.

**Backend changes:** Request-ID middleware/hook + global exception filter matching `ApiErrorSchema` (generated/passed request ID, no stack/SQL leaks); rate limiting appropriate to auth-adjacent/AI/feedback/notifications/general reads (no arbitrary limits that break use); security headers (e.g., via Fastify hooks/helmet if approved dependency); CORS env config; structured logger redaction (or in 5.5); account deletion endpoint orchestrating user-owned data deletion under restricted role and Supabase auth identity deletion via explicit server-side admin path/approved process (owner decision needed); admin audit log writes for CMS mutations; optional Idempotency-Key support for create endpoints if scoped and compatible (inspect schema/client). Update env schema + `.env.example` placeholders for new config (no secret values).

**Database changes:** Only if needed: admin audit table (additive + RLS/constraints/grants) and/or idempotency key storage; inspect FKs/cascades before account deletion; test deletion on isolated DB only. All new migrations linted, applied locally, CI proposal update by founder.

**Web changes:** Fail-closed middleware when auth config missing; 401 handling; security headers via Next config/middleware (CSP carefully handling Google Fonts/inline styles); settings/account deletion UI (safe confirmation) if approved; data export if product scope included.

**Android changes:** Global 401 signed-out state/re-auth; remove debug logs; settings/account deletion entry if approved; secure storage verification; certificate/network security uses defaults (no cleartext config; verify release network settings in 5.4).

**Infrastructure changes:** Update CI proposal (protected; founder applies) to add dependency vulnerability audit (e.g., `pnpm audit`/OSV scanner) and any new migration file lists/tests; secret rotation guidance; document legal retention policy for deletion (not purely technical).

**Security implications:** Highest care around account deletion (irreversible), service-role credentials (never client-side, explicit approval), rate-limit bypass testing, CSP compatibility, error sanitisation, log redaction.

**Testing strategy:** Unit/integration tests for error envelope/request ID/rate limits/CORS/headers/account deletion (isolated DB)/audit log; RLS tests all tables incl. new; client handling tests; dependency scans; secret scan; manual security review; no destructive production tests.

**Dependencies:** AI/notification/security interactions; coordinate with 5.2 tables; independent of 5.4 but feeds deployment security config.

**Estimated complexity:** **Medium–High**.

**Deliverable:** `docs/phase-5/PHASE_5_3_SECURITY_PRIVACY_AUDIT.md`.

---

### Phase 5.4 — Production Deployment Architecture

**Reusable components:** Existing builds/start commands, health endpoints, `.env.example` files, CI pipeline, Supabase auth/db, Next.js/Vercel-compatible web app, Expo app config.

**Missing capabilities:** Confirmed hosting providers, environment separation (dev/staging/prod), env variable inventory, production config validation, API production deployment artifacts/process, migration/deployment runbook, Android release/EAS profiles and assets/signing plan, backup/recovery documentation, CI/CD pipeline improvements, domain/SSL/OAuth redirect settings.

**Backend changes:** Production config checks (strict env for prod, CORS origin, logging, worker enablement), pool/timeouts configurability as justified, graceful shutdown verification, optional container/process files if required by chosen host. No direct production deployment or remote migration.

**Database changes:** None by code unless config evidence requires; document migration ordering, pre-deployment validation, roll-forward strategy, RLS verification, backup/restore verification and RPO/RTO after founder confirms Supabase plan/backup capability.

**Web changes:** Production build validation, env separation docs, security headers (from 5.3), callback/redirect config, metadata check, image/font handling, runtime config hygiene (no server secrets in `NEXT_PUBLIC_*`).

**Android changes:** `eas.json` dev/preview/production profiles (proposal; requires approval + lockfile/package changes if needed), app icon/splash/version/versionCode configuration, release signing process (EAS credentials managed by founder), API production URL, Android permissions/notification config, OAuth redirect configuration, privacy disclosures, crash handling integration (coordinate 5.5). Do not publish to Google Play.

**Infrastructure changes:** Document exact hosting topology after founder confirms current arrangements; CI/CD proposal for protected workflow file (founder applies)—stages: install/lint/typecheck/unit/security/migration lint/build/RLS integration/readiness checks; no automatic prod migrations from PRs; explicit founder-run production deployment/migration approval; backup verification procedure; monitoring/alerting integration from 5.5. Do not introduce Kubernetes/Kafka/microservices.

**Security implications:** No secrets committed; service-role/server-only env boundaries; staging isolation; production DB never used for tests; deploy guardrails; secure TLS/DNS; Android secrets absent; OAuth redirect allowlists.

**Testing strategy:** Local production builds/start smoke; env validation tests; CI config dry review; staging deployment checks only if founder supplies access; Android release build verification where environment permits; restore drill on non-production database if backup mechanism available; document what was not executable.

**Dependencies:** 5.2 worker hosting decision; 5.3 security config; founder infrastructure answers (hosting, Supabase plan/backup, email/push accounts).

**Estimated complexity:** **Medium** (mostly configuration/documentation; external dependencies).

**Deliverable:** `docs/phase-5/PHASE_5_4_PRODUCTION_DEPLOYMENT_PLAN.md` and environment variable inventory.

---

### Phase 5.5 — Monitoring, Observability & Operational Reliability

**Reusable components:** `/healthz`, `/healthz/ready`, `/api/v1/ping`, AI usage logs, notification delivery tables (5.2), DB.

**Missing capabilities:** Structured JSON logging with request IDs/safe fields/redaction; error monitoring (evaluate cost/approval); AI/worker/DB metrics and health/status; failure/restart tests; alert definitions; Web/Android global error handling and optional privacy-safe reporting; privacy-safe analytics stance; basic load tests.

**Backend changes:** Logger integration (privacy-safe fields; no tokens/prompts/PII/finances); request/response timing/status logs; safe error logging; optional error monitoring adapter gated by env/approval; worker heartbeat/metrics and delivery backlog visibility; AI failure/latency/fallback metrics (derive from safe fields or aggregated logging); health/status endpoint additions that don't expose sensitive infra detail and don't fail on AI outage; graceful degradation tests.

**Database changes:** Avoid new tables unless justified; possibly index/delivery stats queries; do not optimise without evidence. If worker heartbeat stored, design minimal additive schema + RLS/tests (prefer existing delivery/status signals if sufficient).

**Web changes:** `error.tsx`/not-found/global error boundary; privacy-safe error reporting if approved; disable/avoid leaking sensitive data in client logs; performance monitoring only if approved and non-sensitive.

**Android changes:** Crash/error boundary/reporting if approved; avoid logging PII; basic startup/navigation instrumentation if approved; no sensitive analytics.

**Infrastructure changes:** Define alert thresholds and destinations based on chosen hosting; log retention; do not add paid services without cost approval. Document provider console configuration steps if founder manages accounts.

**Security implications:** Redaction is mandatory; monitoring payloads must exclude financial data, prompts, tokens, credentials; privacy review of any third-party error/analytics tool; DPA/cost consideration.

**Testing strategy:** Controlled failure tests (DB outage, AI provider timeout/outage simulation, notification provider failures, worker crash/restart, recovery); verify logs redact secrets/tokens/finances; basic local load test (safe synthetic data, not production); verify health endpoints behave (liveness stays up if AI down; readiness reflects DB); alert definitions documented with thresholds.

**Dependencies:** 5.2 delivery instrumentation; 5.4 hosting/log destinations; monitoring service approval.

**Estimated complexity:** **Medium**.

**Deliverable:** `docs/phase-5/PHASE_5_5_OBSERVABILITY_RELIABILITY_REPORT.md`.

---

### Phase 5.6 — End-to-End QA, Performance & Launch Readiness

**Reusable components:** All completed screens/APIs, existing tests, CI, synthetic seed approach from RLS tests, Expo emulator setup, Web build server smoke.

**Missing capabilities:** E2E test environment/tooling; authenticated test accounts; end-to-end journey automation/manual scripts; cross-platform consistency checks; performance baselines; accessibility audit; launch/release checklist; final launch readiness report.

**Tooling decision (needs founder input/approval):** No E2E tools installed. Recommended minimal approach: add Playwright for Web E2E against local Web + API + disposable PostgreSQL + isolated test Supabase auth project/test accounts (or documented manual Web flows if auth env cannot be provided); Android manual emulator/device test script (Maestro optional if approved and compatible with Expo SDK 53); do not use production accounts or production DB. Creating test users in production Supabase is prohibited without explicit approval; use isolated test project/staging or founder-provided synthetic credentials.

**Backend changes:** Only defect fixes discovered during journeys; ensure test data seeding/reset is isolated and scripted safely (no destructive prod commands); verify account deletion only on isolated DB.

**Database changes:** Test fixtures on disposable DB; no production migrations; confirm all migrations/policies (0000–new) apply cleanly from scratch + squawk + RLS tests in CI/local.

**Web changes:** Any defects found; final metadata/SEO/headers check; responsive/keyboard/accessibility fixes.

**Android changes:** Any defects found; final emulator/device smoke (fresh install, existing session, expired session, poor network/offline, background/resume, app restart); release configuration readiness check (not publishing).

**Infrastructure changes:** Final CI proposal verification by founder; release checklist; support/incident runbook documentation.

**Testing strategy:** Execute journeys A–G on Web and Android where supported (synthetic data only):
- A new user register/verify/onboard/goals/dashboard/Academy
- B Academy browse/read/bookmark/progress/reopen
- C credit score entry (range + source label) / account add / balance update / utilisation / Credit Health / recommendations
- D action create/due date/status/history/persistence
- E AI Coach educational question/response/history/feedback/quota/plan generation (no unapproved personalised context)
- F reminder create/preferences/scheduled notification/in-app/configured email or push (mock/approved test account)/destination/mark read
- G settings/consent/disable personalisation/notification prefs/logout/protected routes/reauthenticate; account deletion only isolated test env
- Cross-platform consistency: same account data, validation, INR formatting, score interpretation, reminder state, notification prefs, consent, Action Tracker across Web and Android.
- Performance: Web build/initial load/navigation timings, API response timings (safe endpoints), DB query plans for hot queries, Android cold start/navigation/long article/long AI conversation; document evidence, optimise only evidence-backed issues.
- Accessibility: Web focus/keyboard/screen-reader/contrast/accessible errors; Android touch targets/content labels/text scaling; document findings/fixes.

**Security implications:** Test environment isolation; synthetic-only data; no secrets in test artifacts/reports; no production destructive tests; never enable unapproved personalised providers.

**Dependencies:** All prior subphases; founder-provided test auth/staging environment and device/emulator availability; CI push access/founder execution.

**Estimated complexity:** **High** (depends on external test environment/device availability).

**Deliverables:** `docs/phase-5/PHASE_5_6_LAUNCH_READINESS_REPORT.md`, `docs/phase-5/PHASE_5_FINAL_SIGN_OFF.md` (with sections A–I and exact sign-off choice).

---

## 11. Cross-Phase Risks & Founder Decisions Needed

1. **Hosting/topology:** What hosting exists today for Web/API/DB/email/push? Repository has no deployment config. Need answers before 5.4/worker scheduling design.
2. **Environment/test auth:** Can the founder provide an isolated staging/test Supabase project (or approved synthetic test accounts) for authenticated Web/Android E2E verification? Without this, 5.1/5.6 runtime verification will remain blocked.
3. **Notification providers:** Which email provider/sender/domain (Resend only if already configured), and approval for Expo push/EAS project setup? Real delivery tests need credentials + approved recipient/device.
4. **Account deletion semantics:** Product/legal retention policy; whether to add `SUPABASE_SERVICE_ROLE_KEY` server-only for Supabase Admin API deletion vs a founder-run operational process; confirmation of data export scope.
5. **Error monitoring/cost:** Approval for any third-party monitoring/analytics service and data-processing terms; otherwise rely on provider logs + local/compatible tooling.
6. **Git/CI:** Founder must handle committing/pushing (agent cannot push), apply protected `.github/workflows/ci.yml` updates for new migrations/tests/scans, and confirm Phase 4/working-tree changes before Phase 5 deployment verification.
7. **Android admin CMS:** Confirm Web-only admin is acceptable.
8. **Markdown dependency:** Approval if a React Native Markdown library is added to `apps/mobile/package.json`/lockfile; otherwise implement a small safe renderer.

---

## 12. Phase 5.0 Conclusion

Discovery is complete. No implementation has begun; no application, database, deployment, or protected files were modified in Phase 5.0. The proposed plan above preserves the modular monolith, shared contracts/API client/domain, existing Node/Nest/Next/Expo/Supabase stack, RLS/security model, and AI privacy boundaries. **Awaiting explicit founder approval before beginning Phase 5.1.**
