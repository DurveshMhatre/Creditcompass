# Phase 5.6 — End-to-End Test Plan and Tooling

**Status:** Playwright Web E2E tooling and safe seed/reset scripts are implemented. The config, fail-closed guards, and test collection were verified locally. Journey execution against a running Web + API + disposable PostgreSQL + isolated Supabase Auth environment was **not possible** in this environment and is classified as blocked.

**Scope:** Tooling, scripts, and test documentation only. No production accounts, production credentials, production data, deployment, EAS build, or Play Store publishing was used. No product defect was fixed under this phase.

## Implemented files

| File | Purpose |
|---|---|
| `apps/web/playwright.config.ts` | Loopback-only Web/API/DB validation, single-worker sequential runner, external server startup, no traces/screenshots/video by default. |
| `apps/web/e2e/fixtures.ts` | Shared Playwright test/expect exports and explicit isolated-auth precondition flag. |
| `apps/web/e2e/journeys.spec.ts` | Unauthenticated route guard tests and read-only authenticated journeys B–G. |
| `apps/web/package.json` | Added `@playwright/test` dev dependency and `test:e2e` script. |
| `pnpm-lock.yaml` | Updated lockfile for the Playwright dependency. |
| `scripts/e2e/seed.mjs` | Synthetic fixture seeding for one explicit test user UUID in a disposable local database. |
| `scripts/e2e/reset.mjs` | Targeted reset of one synthetic user's rows, with loopback/disposable-database/opt-in guards. |

## Safety boundaries enforced by tooling

- Web and API origins must be loopback (`127.0.0.1`, `localhost`, or `::1`); remote and production hosts are rejected.
- `E2E_API_DATABASE_URL` is required by the Playwright config, must be loopback, must have a database name containing `e2e`, `test`, `disposable`, or `local`, and cannot target `postgres`, `template0`, or `template1`.
- Seed and reset require `E2E_SUPABASE_ISOLATED=true`, a valid UUID in `E2E_USER_ID`, an explicit `E2E_OWNER_DATABASE_URL` on loopback targeting a disposable/test database, `E2E_ALLOW_DB_WRITE=true`, and a non-application owner role (`creditcompass_app` is rejected).
- Reset executes only bound-parameter `DELETE` statements with an explicit user-id `WHERE` clause against the constant table allowlist in `scripts/e2e/reset.mjs`. No `TRUNCATE`, `DROP`, or unbounded delete is used.
- Audit-log rows are intentionally not deleted, matching the append-only retention behavior of `admin_audit_log`.
- Authenticated journeys run only when `E2E_SUPABASE_ISOLATED=true`, `E2E_USER_ID`, `E2E_EMAIL`, and `E2E_PASSWORD` are supplied for a dedicated isolated test Supabase project/account. Without them, those tests are skipped and reported as blocked.
- Servers are not started by Playwright so the operator can provide a clean, explicitly configured environment without auto-loading a developer `.env.local` file into a Web build.

## Required environment for a full run

Use only a disposable local PostgreSQL database and an isolated test Supabase project. Never reuse production database or Auth values.

| Variable | Required for | Notes |
|---|---|---|
| `E2E_WEB_BASE_URL` | Playwright | Defaults to `http://127.0.0.1:3000`; must be loopback. |
| `E2E_API_BASE_URL` | Playwright/API server | Defaults to `http://127.0.0.1:4000`; must be loopback. |
| `E2E_API_DATABASE_URL` | Playwright config | Loopback URL for the disposable local database; database name must identify a test/disposable database. |
| `E2E_SUPABASE_ISOLATED` | Seed/reset and authenticated tests | Must be exactly `true`. |
| `E2E_USER_ID` | Seed/reset and authenticated tests | UUID of the synthetic Auth account in the isolated Supabase test project. |
| `E2E_EMAIL`, `E2E_PASSWORD` | Authenticated Playwright journeys | Synthetic isolated test account only; do not commit or paste into reports. |
| `E2E_OWNER_DATABASE_URL` | Seed/reset | Loopback owner/migration role for the disposable local database; never the runtime app role. |
| `E2E_ALLOW_DB_WRITE` | Seed/reset | Must be exactly `true` only for intentional fixture writes. |

The local API also needs its normal test-environment runtime values (`DATABASE_URL` pointing to the disposable database, Supabase Auth issuer/JWKS values for the isolated project, CORS allowlist for the local Web origin, AI keys left unset for degraded-mode checks, and notification worker/channels left disabled unless separately approved). The local Web runtime needs only public values for the local API and isolated Supabase project.

Before seeding, apply the schema migrations in numeric order (`0000` through `0011`) and the database roles/grants/RLS policies in order to the disposable local database. Do not infer or modify a hosted project's state.

## Journey coverage

| Journey | Playwright test | Preconditions | Expected result | Current status |
|---|---|---|---|---|
| A | `Journey A — unauthenticated protected pages return to sign-in` | Running local Web app with missing or unauthenticated session | `/dashboard` redirects to `/sign-in`; sign-in heading is visible. | Defined; supported in collection. Execution blocked (no sanitized local Web runtime). |
| Public auth | `Public sign-in page renders without exposing error details` | Running local Web app | Sign-in heading, email input, and password input render with no raw error output. | Defined; supported in collection. Execution blocked (no sanitized local Web runtime). |
| B | `Journey B — returning user dashboard loads from local API` | Seed completed; isolated Auth account signed in | Dashboard loads with Credit Health and Action Tracker entry points from the local API. | Defined; skipped without isolated Auth. Execution blocked. |
| C | `Journey C — score page preserves range and honest source labels` | Synthetic seeded score (684, `user_provided`) | Score page shows `Credit Score Tracker`, `Score (300–900)`, `User-Provided`, and `Not officially verified by CreditCompass`. | Defined; skipped without isolated Auth. Execution blocked. |
| D | `Journey D — account workspace uses INR and loads synthetic local fixtures` | Synthetic seeded credit account | Accounts page loads with INR/`₹` formatting and synthetic fixture data. | Defined; skipped without isolated Auth. Execution blocked. |
| E | `Journey E — reminders and notification preferences load without mutations` | Synthetic seeded reminder and notification preferences | Reminders and Notifications pages load with in-app channel language; no writes are performed by this test. | Defined; skipped without isolated Auth. Execution blocked. |
| F | `Journey F — AI Coach remains usable as a degraded educational feature` | Synthetic AI consent fixture; AI provider keys unset/disabled | AI Credit Coach page renders in degraded/unavailable state without invoking a real provider. No prompt is sent. | Defined; skipped without isolated Auth. Execution blocked. |
| G | `Journey G — Action Tracker loads with documented status filters` | Synthetic seeded action | Action Tracker page renders and filter controls are visible. | Defined; skipped without isolated Auth. Execution blocked. |

## Fixture contents created by `scripts/e2e/seed.mjs`

For the configured synthetic user only:

- Completed user profile, onboarding response, and one user goal.
- One user-provided score (`684`, synthetic provider/source note; never presented as a bureau score).
- One active synthetic credit card in INR with integer paise values (`10000000` limit, `2000000` outstanding).
- One synthetic Action Tracker item.
- One synthetic active payment-due reminder with a future due date in the configured test timezone-neutral date format.
- Default notification preferences and an AI consent row with personalized context disabled.

The fixture text explicitly states that records are synthetic and not real accounts or bureau data.

## Commands and verification performed

Run these only with the disposable/isolated values above. Server processes are started separately in a sanitized environment.

```powershell
node --test apps/api/test/security-hardening.test.mjs apps/api/test/account-deletion-rls.test.mjs
node scripts/e2e/reset.mjs
node scripts/e2e/seed.mjs
$env:E2E_API_DATABASE_URL = "postgresql://postgres@127.0.0.1:55433/cc56test"
pnpm --filter @creditcompass/web exec playwright test --list
pnpm --filter @creditcompass/web exec playwright test
```

Observed in this environment:

- `node --check scripts/e2e/reset.mjs` and `node --check scripts/e2e/seed.mjs`: passed.
- `pnpm --filter @creditcompass/web exec tsc -p tsconfig.json --noEmit`: passed.
- `playwright test --list` with a loopback disposable DB URL: **8 tests in 1 file** collected (2 unauthenticated/public tests + 6 authenticated tests).
- Running Playwright config without `E2E_API_DATABASE_URL`: failed closed with `E2E_API_DATABASE_URL must identify the disposable local PostgreSQL database`.
- Running config with a non-loopback DB host: failed closed with `E2E_API_DATABASE_URL must use loopback; production and remote DB hosts are forbidden`.
- `reset.mjs` and `seed.mjs` without `E2E_SUPABASE_ISOLATED=true`: exited 1 with `E2E_SUPABASE_ISOLATED=true is required; production auth projects are forbidden`.
- Seed with a non-UUID `E2E_USER_ID`: exited 1 with `E2E_USER_ID must be a UUID belonging to the isolated test Supabase project`.
- Reset with a non-loopback owner DB URL: exited 1 with `E2E owner DB must use loopback`.
- Full journey execution was not run: no disposable local PostgreSQL listener/test database, no isolated test Supabase project/account, and no sanitized local Web runtime were available. Starting a Next production/dev server in this workspace is intentionally avoided until the existing `apps/web/.env.local` loading hazard is excluded by the founder/operator.

## Blockers to full E2E execution

1. Provision a disposable local PostgreSQL database, apply migrations and RLS policies, and provide loopback app/owner URLs.
2. Provision an isolated Supabase test project and synthetic test account; populate only public test-runtime values in a sanitized environment.
3. Provide a sanitized Web runtime/build without a developer `.env.local`.
4. Run `seed.mjs`, start local API and Web, execute the 8 Playwright tests, then run `reset.mjs` and record pass/fail evidence without credentials or user data.
5. Separately address the Phase 5.5 observability test failures noted in the launch readiness report; they are outside this phase's file scope.
