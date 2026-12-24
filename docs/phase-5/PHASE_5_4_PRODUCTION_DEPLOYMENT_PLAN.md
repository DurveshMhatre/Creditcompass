# Phase 5.4 — Production Deployment Plan

**Status:** Configuration and operational plan drafted; hosting choices, backups, staging, and release credentials remain founder decisions. No deployment, Supabase migration, or Play Store submission was performed.

## Confirmed architecture

- **API:** NestJS 11 + Fastify in the existing modular monolith; PostgreSQL access through Drizzle and `creditcompass_app` (non-superuser, no `BYPASSRLS`).
- **Data/auth:** Supabase PostgreSQL and Supabase Auth are referenced by application configuration and previous founder-run migrations. A separate staging Supabase project and the active project's paid plan/back-up features are not confirmed here.
- **Web:** Next.js 15 App Router, deployable on a Next.js-capable Node/serverless host. No provider, custom domain, DNS, or TLS termination arrangement is declared in repository configuration.
- **Android:** Expo SDK 53 managed app, package `com.creditcompass.app`, scheme `creditcompass`; EAS build profiles are now defined, but the Expo/EAS project ID and signing credentials remain founder-managed. Launcher/adaptive/splash artwork is derived from the supplied Android brand logo.
- The supplied Web logo was not copied into a Web public asset path because that destination is outside the approved Phase 5.4 file list; request a separately approved Web asset scope if you want it integrated.
- **Integrations:** Groq primary / OpenRouter fallback are configurable server-side. Notification email/push are disabled by default; real sender/provider/device configuration is not confirmed.

## Hosting topology — proposal, not a statement of current production

Keep the current modular-monolith shape. A reasonable target is a Next-capable Web host, one or more Node API processes, and Supabase for Postgres/Auth. The actual provider and network layout must be confirmed by the founder before deployment. Do not create a second database, add a queue, or move to microservices as part of this phase.

Recommended environment separation:

| Environment | Data/auth | App config | Permitted use |
|---|---|---|---|
| Development | Local disposable PostgreSQL; isolated Supabase project only if needed | Local `.env` files populated by the developer, never committed | Feature work and local disposable-DB tests |
| Staging | Separate Supabase project and separate Web/API/EAS values | Staging secrets in the selected host's secret store; only public Supabase URL/anon key in client builds | Authenticated release-candidate and migration/RLS verification using synthetic accounts |
| Production | Founder-confirmed Supabase project/plan | Production secrets in the selected host's secret store; Web/Android receive only public URL/anon key and HTTPS API URL | Founder-approved deployment after staging gates; no CI auto-migration |

Never point test suites or staging at production data. The Supabase anon/publishable key is public but still subject to RLS; `service_role`, DB credentials, AI keys, mail keys, and signing credentials are server/founder-only.

## Production configuration gates

- `NODE_ENV=production` requires an explicit HTTPS CORS allowlist. Plain HTTP origins are accepted only for localhost development.
- API `LOG_LEVEL` supports `error`, `warn`, `log`, `debug`, and `verbose`; production rejects `debug`/`verbose`. It controls Nest logger levels; existing count-only notification worker `console` summaries are not filtered by this setting. `LOG_REDACTION_LEVEL` must be `full` in production.
- Boolean environment flags use strict parsing (`true/false`, `1/0`, `yes/no`, `on/off`); malformed values fail startup. `NOTIFICATION_WORKER_ENABLED` defaults to `false` and must be explicitly reviewed for the chosen host/replica count.
- Email configuration values are validated when email is enabled. Production email delivery is currently rejected because the Phase 5.2 channel uses a test-recipient setting rather than approved per-user recipient sourcing. Keep email and push disabled until the production delivery/privacy design is approved.
- `DATABASE_URL` is mandatory and must use the restricted runtime role. Keep `DATABASE_MIGRATION_URL` out of the API runtime; use it only in a founder-controlled migration context.
- Configure the API's listening `HOST` as required by the selected process/container host (commonly `0.0.0.0` behind a platform proxy). Keep local development on `127.0.0.1`.
- Production Supabase Auth issuer/JWKS values must be confirmed against the selected project. The current schema permits either `SUPABASE_URL` derivation or explicit issuer/JWKS values; verify those values before releasing authenticated routes.

## Process, health, pool, and timeouts

- `GET /healthz` is process liveness. `GET /healthz/ready` performs a DB readiness probe and returns 503 when unavailable.
- `main.ts` enables Nest shutdown hooks. `DatabaseService.onModuleDestroy()` closes the `pg.Pool`; `NotificationWorkerService.onModuleDestroy()` clears its interval. The worker remains off by default. A host-level SIGTERM/drain test is still required on staging.
- Current DB pool settings are fixed at max 10 connections, 2s connection/health timeout, 30s idle timeout, and 5s statement timeout. `DB_HEALTH_TIMEOUT_MS` is configurable. No pool-size change is justified before the selected host, replica count, and Supabase connection/pooler limits are confirmed; do not multiply replicas × 10 beyond the database connection budget.
- Use TLS to the hosted database as required by the selected Supabase connection string/host. Confirm direct versus pooler connection mode with the founder; do not infer it from local settings.

## Decisions required before release

1. Web/API hosting providers, regions, domains, DNS/TLS and API bind/health-check settings.
2. Separate staging Supabase project, redirect allowlists, and synthetic test identities.
3. Active Supabase plan and included backup/PITR capabilities; no backup guarantee is asserted by this plan.
4. Founder-approved backup/restore test, then numeric RPO/RTO targets. Until verified, record RPO/RTO as **unconfirmed**.
5. Notification worker placement, production email recipient sourcing, sender/domain, push/EAS project ID, and approved test recipient/device.
6. Production CORS origins, API base URL, Android API URL, Google OAuth redirect allowlists, and support/incident owner.
7. Founder-managed EAS signing credentials and release access. Do not put credentials in the repository or ask an agent to publish.

## Release decision

This plan is not a deployment authorization. Proceed to staging only after the founder confirms the topology and isolated project. Proceed to production only after the runbook gates and restore test are evidenced, required Supabase migrations are founder-applied, environment values are reviewed, and the founder explicitly approves the release. No automated production migration or Play Store submission is part of this phase.

## Phase 5.4 checks performed

- `cmd /c "pnpm typecheck"`: passed, 11/11 tasks.
- `cmd /c "pnpm lint"`: passed, 7/7 tasks.
- `cmd /c "pnpm test"`: passed, 11/11 tasks; API 36/36, contracts 4/4, API client 11/11, domain 16/16, Web 3/3.
- `cmd /c "pnpm --filter @creditcompass/api build"`: passed.
- API environment smoke: empty optional placeholders normalized; production CORS and safe logging accepted; production `debug` log level rejected.
- `EXPO_NO_DOTENV=1 pnpm --filter @creditcompass/mobile exec expo config --type public`: passed; icon, adaptive icon, splash, Android package/version, notification plugin, and scheme are present.
- `EXPO_NO_DOTENV=1 pnpm --filter @creditcompass/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\cc-mobile-54-export`: passed; Metro emitted the Android bundle. This is not an EAS-signed APK/AAB.
- Direct Phase 5.3 security/account test run: 11 passed, 0 failed, 1 skipped (disposable-DB RLS test; no `CC_TEST_*` DB was configured).
- A Next production build was intentionally not run: the prior Phase 5.3 build reported that Next auto-loaded `apps/web/.env.local`. Typecheck and Web unit tests passed; the build must wait for a sanitized environment.
- No EAS build, staging/production deployment, Supabase migration, backup/restore test, or Play Store submission was performed.
