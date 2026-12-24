# Phase 5.5 — Observability & Operational Reliability Report

**Status:** Provider-neutral implementation and local code verification complete. Production alert routing, log retention, staging failure drills, and DB-backed worker behavior remain unverified because hosting/staging details are not confirmed.

## Implemented

### API request logs

- Added a global request logging interceptor.
- It emits method, Fastify route template (never the raw URL/query), status, duration in milliseconds, and a UUID-shaped request ID or the constant `untrusted`.
- It never reads or serializes request/response bodies, cookies, authorization headers, error messages, stack traces, IP addresses, prompts, financial values, or user IDs. It uses the Phase 5.3 `RedactedLogger`.

### In-process operational metrics

`MetricsService` retains bounded-cardinality aggregate counters in memory only:

- AI total/success/failure/fallback counts plus average and maximum latency. No provider request, prompt, completion, model response, user, or token is retained.
- Notification worker enabled state, tick count/errors, last heartbeat/status, and latest delivery backlog totals (`pending`, `claimed`, `failed`, `sent`). No notification content, device tokens, or user identifiers are retained.
- Opt-in client error counts by fixed source/event enums only.

Metrics reset on process restart and are not aggregated between API replicas. No external metrics/analytics service, database table, paid service, or public metrics endpoint was added. `GET /api/v1/ops/observability` is protected by verified JWT plus the server-side `AdminGuard`; it returns only aggregate counters.

### Health and failure behavior

- `GET /healthz` remains a minimal liveness response and does not consult the DB, AI provider, or worker.
- `GET /healthz/ready` remains DB readiness only. AI/provider failures do not make liveness/readiness unhealthy.
- The worker records an aggregate heartbeat/backlog after its tick when metrics are wired. Its error log no longer prints raw exception/provider text.

### Client errors

- Added Web route/global error boundaries, a not-found page, Android root error boundary, and Android not-found route.
- Error UIs show generic recovery text, never an exception message or stack.
- Browser/mobile reporting is opt-in via `NEXT_PUBLIC_ERROR_REPORTING_ENABLED=true` and `EXPO_PUBLIC_ERROR_REPORTING_ENABLED=true`; server aggregation additionally requires `CLIENT_ERROR_REPORTING_ENABLED=true`.
- Reports contain only a fixed source (`web`/`mobile`) and fixed event code. The API validates a strict schema, applies the existing mutation rate limiter, and retains only aggregate counts. No error text, stack, route, request body, user ID, token, or financial data is accepted. Defaults remain off.
- No third-party analytics, monitoring endpoint, or error vendor was introduced.

## Alert thresholds and retention — recommendations, not configured alerts

Hosting provider, alert destination, retention controls, and cost are still unconfirmed. The following are suggested starting thresholds for the founder/host operator to tune after a staging baseline; no alerting is currently active:

| Signal | Proposed initial warning/alert | Evidence/source |
|---|---|---|
| DB readiness | 3 consecutive 503 probes or >2 minutes unavailable | `/healthz/ready`; liveness should remain 200 |
| API 5xx | ≥5% of requests or 10 5xx responses in a 5-minute window | Aggregate request logs; calculate at the selected host, not in this process |
| AI outcomes | Failure rate >20% over 10 minutes; fallback rate >50% over 10 minutes as a warning | Admin-only AI counters; do not fail service health on this signal |
| Notification queue | Pending >100 for 15 minutes while worker is enabled | Admin-only backlog snapshot; validate against expected volume |
| Worker heartbeat | Last heartbeat older than 2× configured interval plus 60 seconds while enabled | Admin-only worker metrics |
| Client boundary reports | Repeated same fixed event code (e.g. >10 in 5 minutes) | Aggregate client error counters; reporting must be enabled in both client and API envs |

**Log retention:** API request logs omit bodies and identities, but hosting-specific retention/access is not configured in this repository. A 14-day initial retention target is a discussion recommendation only, not a verified or approved setting. Founder must confirm provider controls, access roles, deletion schedule, and any cost before production. Do not claim a retention period until configured and verified.

## Controlled failure drills and evidence

| Drill | Expected safe behavior | Evidence in this run |
|---|---|---|
| DB outage | `/healthz` remains 200; `/healthz/ready` returns 503; no connection string/SQL in response/log fields | Existing API tests cover mocked readiness behavior. No live disposable DB was configured, so a process-level DB stop drill was not run. |
| AI timeout/outage | Request records a failed outcome (and fallback outcome where applicable); API liveness/readiness stay independent of AI | Mocked router test: successful fallback increments total/success/fallback; failing adapter increments failure without retaining provider error text. No external AI provider was called. |
| Notification provider failure | Worker captures aggregate error/backlog/heartbeat; never logs provider payload or raw exception | Mocked worker tick test records aggregate batch counts/backlog. No provider credentials or real send were used. |
| Worker restart/SIGTERM | Interval stops on module destroy; DB pool closes through existing lifecycle hook | Lifecycle code reviewed; no host/SIGTERM drill was possible without a staging process. |
| Client error | Only fixed source/event values accepted and counted when opted in; extra stack/message fields rejected | Direct controller tests verify accepted fixed code, rejected extra data, disabled-by-default behavior, and no payload retention. |

## Verification results

- `cmd /c "pnpm typecheck"`: passed, 11/11 tasks.
- `cmd /c "pnpm lint"`: passed, 7/7 tasks.
- `cmd /c "pnpm test"`: passed, 11/11 tasks; API 36/36, contracts 4/4, API client 11/11, domain 16/16, Web 3/3.
- `cmd /c "pnpm --filter @creditcompass/api build"`: passed.
- `node --test apps/api/test/observability.test.mjs`: 7/7 passed.
- `node --test apps/api/test/observability.test.mjs apps/api/test/security-hardening.test.mjs apps/api/test/account-deletion-rls.test.mjs`: 19 tests, 18 passed, 0 failed, 1 skipped (disposable-DB RLS test; no `CC_TEST_*` DB was configured).
- The targeted test run includes the API composition-root HTTP smoke test; the API started on an ephemeral local port, and no production configuration/database was loaded.
- `EXPO_NO_DOTENV=1 pnpm --filter @creditcompass/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\cc-mobile-55-export`: passed; Android JS bundle emitted. This is not a native EAS build.
- `guard sync --check`: passed; `git diff --check`: passed.
- Web production build was intentionally not run. In Phase 5.3, Next.js reported loading `apps/web/.env.local`; the previous report documents that accidental framework read. Typecheck and Web unit tests did run here.

## Remaining founder/staging actions

1. Confirm Web/API hosting, regions, alert destination, and log retention/access/deletion controls.
2. Enable client error reporting only if desired, setting both client public flags and `CLIENT_ERROR_REPORTING_ENABLED`; keep all three off by default until the endpoint/traffic posture is approved.
3. Run staging-only DB outage, AI timeout, notification failure, and SIGTERM/worker restart drills; record timestamps and health/admin aggregate output without secrets or PII.
4. Exercise the admin metrics route with a staging admin account and verify regular users are denied.
5. Re-run the DB/RLS integration test against a disposable or isolated staging database; it remained skipped in this run.
6. Update the protected CI workflow through a founder-reviewed change to execute `observability.test.mjs`; it was deliberately not edited here.

No production deployment, hosted Supabase migration, real AI call, real notification send, persistent telemetry storage, or third-party monitoring service was used.
