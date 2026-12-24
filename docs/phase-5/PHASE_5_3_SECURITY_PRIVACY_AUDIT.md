# Phase 5.3 — Security, Privacy & Data Protection Audit

**Status:** Implementation complete; local database/RLS verification remains pending.  
**Scope:** Implemented under the refreshed `phase5-3-security-privacy` approval, including `apps/api/src/auth/jwt.service.ts`.  
**Database policy:** No hosted or production database was contacted. Migrations were not applied because the disposable local PostgreSQL test service was unavailable.

## Implemented

### API request and error handling

- Added request-id middleware. It sanitizes a supplied `X-Request-ID` or generates a UUID, places the value on the request, and returns it in the response header.
- Added a global exception filter returning only `{ error: { code, message, requestId } }`. Internal errors are generic; structured client messages are bounded and sanitize common PII/credential patterns. Stack traces, SQL, and driver errors are not serialized.
- Added API response security headers, including a restrictive API CSP, `nosniff`, frame denial, referrer policy, permissions policy, and production-only HSTS.
- CORS is environment-driven. Production configuration requires an allowlist; origins must use HTTPS except HTTP localhost origins for development.
- Added a structured Nest logger with mandatory redaction for credentials, prompts, financial fields, and card-like number sequences. The admin audit failure path uses this logger and does not log request bodies.

### Rate limiting

- Registered a global, process-local fixed-window guard.
- The guard applies independent per-IP and per-verified-user counters to auth-adjacent routes, AI routes, AI feedback, notification writes, and API mutations. Ordinary reads are not generally throttled. Notification writes have a deliberately generous floor to avoid disrupting normal delivery preferences and token lifecycle flows.
- Limits are bounded/configurable through `API_RATE_LIMIT_PER_MINUTE`. This is an in-process limiter and is not shared across multiple API instances; distributed rate limiting is not included in this phase.

### Account deletion and audit log

- Added authenticated `DELETE /api/v1/account/me`. The verified JWT subject is the only deletion identity accepted.
- The deletion runs in one `withUserContext` transaction and removes user-owned profile, onboarding, score/report, account/snapshot, health/recommendation/action, reminder/notification/push, Academy progress/bookmark, AI consent/conversation/message/feedback/plan/usage, and probe rows in dependency-safe order.
- The endpoint does **not** delete the Supabase Auth identity. Its response explicitly returns `authIdentityRemoval: "founder_run_required"`; the production identity-removal procedure remains a founder-operated step requiring an approved server-side mechanism.
- Added an append-only `admin_audit_log` migration and forced-RLS policy. The app role receives only SELECT/INSERT rights, and admin checks use the transaction-scoped current user plus the server-side profile role.
- Added an interceptor for successful privileged Academy article create/update/delete requests. It records actor, action, target, request ID, method, and response status without storing article content or request bodies. Audit insert failures are logged in redacted form and do not convert an already-committed CMS mutation into a retryable 5xx.
- Audit rows are retained when an account is deleted; retention and pseudonymization policy needs founder/privacy review before production use.

### Contracts and clients

- Added account-deletion response and admin-audit DTO schemas.
- Added the shared API-client `deleteMyAccount()` method with response-schema validation.
- Fixed the approved JWT service syntax issue so the API compiles and verifies tokens as before.

### Web and Android

- Web responses now receive security headers and a CSP compatible with Next inline styles and Google Fonts. Configured API/Supabase origins are included in `connect-src`; `unsafe-eval` is limited to development.
- Web middleware fails closed for protected routes if Supabase user validation throws. Existing shared-client 401 errors remain typed and map to a safe sign-in message.
- Android/mobile shared API handling signs out and redirects on HTTP 401. Authentication-session restore now performs a SecureStore availability and write/read/delete health check; on failure it signs out locally and does not fall back to unencrypted storage.
- A repository-wide search of `apps/mobile` found no `console.log`, `console.debug`, `console.info`, or `debugger` statements.

## Verification results

| Gate | Result |
|---|---|
| `cmd /c "pnpm typecheck"` | Passed — 11/11 tasks |
| `cmd /c "pnpm lint"` | Passed — 7/7 tasks |
| `cmd /c "pnpm build"` | Passed — 7/7 tasks; Turbo emitted its existing warning that the mobile build task has no declared output files |
| `cmd /c "pnpm test"` | Passed — 11/11 tasks; API suite 36/36, contracts 4/4, API client 11/11, domain 16/16, web 3/3 |
| `cmd /c "pnpm --filter @creditcompass/api build"` | Passed |
| `node --test apps/api/test/security-hardening.test.mjs apps/api/test/account-deletion-rls.test.mjs` | 12 tests: 11 passed, 0 failed, 1 skipped (the DB integration test) |
| API composition-root smoke test | Passed in-process against an ephemeral local HTTP port using a synthetic local DB URL; unauthenticated account deletion returned 401, request-id/security headers were present, and no DB connection or production config was used |
| `squawk db/migrations/0011_admin_audit_log.sql` | Passed — 0 issues |
| `node .guardrails/toolkit/bin/guard.mjs sync --check` | Passed — `sync --check: OK (no drift)` |
| `git diff --check` | Passed — no output, exit 0 |

### Pending verification

- `account-deletion-rls.test.mjs` was skipped because `CC_TEST_DATABASE_URL` / `CC_TEST_OWNER_URL` were not configured for this run and no local listener was available on `127.0.0.1:55433`.
- Consequently, no 5.3 migration or policy was applied to PostgreSQL in this run. The deletion behavior, RLS isolation, admin-audit role boundaries, and migration execution order still need to be exercised on the disposable local database after applying migrations/policies through `0011`/`012`.
- Hosted Supabase migration application, real Supabase identity deletion, production CORS origins, browser walkthroughs, and Android device/session-expiry behavior remain founder/staging verification items.

## Build environment disclosure

The `pnpm build` output showed Next.js automatically loading `apps/web/.env.local`. I did not inspect or print that file’s contents, but the framework read it as part of the build. This was unintended; avoid invoking Next build commands in this workspace until that file is excluded or a safe build environment is supplied.

## Production handoff

- Founder applies `db/migrations/0011_admin_audit_log.sql` and `db/policies/012_admin_audit_rls.sql` to hosted Supabase after reviewing the schema and retention implications.
- Keep account deletion disabled from production workflows until the founder-run Supabase Auth identity-removal path, user notice/confirmation policy, audit retention rules, and support procedure are approved.
- Do not claim Phase 5.3 end-to-end/RLS verification complete until the disposable local integration test passes and the Web/Android user journeys are exercised in an isolated staging environment.
