# Phase 5.4 — Environment Variable Inventory

All committed examples contain placeholders or local-development values only. Keep actual credentials in the selected host's secret store or local ignored environment files; never copy secrets into this document, client bundles, Git, screenshots, or build logs. Use separate values for development, staging, and production.

## API (`apps/api/.env.example`)

| Variable | Classification / owner | Purpose and deployment notes |
|---|---|---|
| `NODE_ENV` | Runtime config | `development`, `test`, or `production`; production enables stricter CORS/log checks. |
| `PORT`, `HOST` | Runtime config | HTTP bind. Set the host required by the selected process platform; local example binds loopback. |
| `DATABASE_URL` | **Secret, API runtime** | Restricted `creditcompass_app` URL only; never use the migration/owner role at runtime. Use founder-confirmed TLS and direct/pooler connection mode. |
| `DATABASE_MIGRATION_URL` | **Secret, migration operator only** | Owner/migration URL for controlled migration runs. Do not configure this in the runtime API service if not needed. |
| `DB_HEALTH_TIMEOUT_MS` | Runtime config | Readiness probe timeout, default 2000 ms. |
| `SUPABASE_URL` | Public project identifier, API | Used to derive JWT issuer/JWKS when explicit values are not provided. Set separately for each project/environment. |
| `SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE` | Public auth metadata, API | JWT verification configuration; confirm exact values in each Supabase project. Audience defaults to `authenticated`. |
| `GROQ_API_KEY` | **Secret, API only** | Groq primary provider credential; blank/omitted keeps it unconfigured. Never expose to Web/Android. |
| `GROQ_MODEL`, `GROQ_BASE_URL`, `GROQ_ALLOW_PERSONALIZED` | Runtime/privacy config | Model, endpoint, and explicit personalized-context consent gate. Personalized data defaults off. |
| `OPENROUTER_API_KEY` | **Secret, API only** | OpenRouter fallback credential; blank/omitted keeps it unconfigured. |
| `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_ALLOW_PERSONALIZED` | Runtime/privacy config | Fallback model/endpoint and privacy gate; personalized data defaults off. |
| `AI_PRIMARY_PROVIDER`, `AI_FALLBACK_PROVIDER`, `AI_PROVIDER_FALLBACK_ENABLED` | Runtime/privacy config | Existing Groq-primary/OpenRouter-fallback routing; no additional provider is introduced. |
| `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MAX_OUTPUT_TOKENS`, `AI_MAX_CONTEXT_TOKENS`, `AI_DAILY_USER_LIMIT` | Runtime limits | Bounded API/AI resource controls with Zod validation. |
| `NOTIFICATION_WORKER_ENABLED` | Runtime/scheduling control | Defaults false. Decide per environment; verify worker lifecycle and host termination behavior before enabling. |
| `NOTIFICATION_WORKER_INTERVAL_MS`, `NOTIFICATION_WORKER_BATCH_SIZE`, `NOTIFICATION_WORKER_LEASE_SECONDS` | Runtime limits | Worker cadence, candidate batch, and DB lease configuration. |
| `NOTIFICATION_MAX_ATTEMPTS`, `NOTIFICATION_RETRY_BASE_SECONDS`, `NOTIFICATION_DELIVERY_TIMEOUT_MS` | Runtime limits | Bounded delivery retries/timeouts. |
| `NOTIFICATION_EMAIL_ENABLED` | Runtime/privacy control | Defaults false; production startup rejects enabling it until per-user recipient sourcing is approved. |
| `NOTIFICATION_EMAIL_PROVIDER_URL` | Public endpoint, API | Provider relay URL; only set when the channel is approved and configured. |
| `NOTIFICATION_EMAIL_API_KEY` | **Secret, API only** | Email relay credential; never expose to clients. |
| `NOTIFICATION_EMAIL_FROM` | Sender identity | Verified sender address for approved test/staging delivery. |
| `NOTIFICATION_EMAIL_TEST_RECIPIENT` | **Test-only recipient** | Explicit approved test recipient; do not use as production recipient routing. |
| `NOTIFICATION_PUSH_ENABLED` | Runtime/privacy control | Defaults false; requires approved EAS/project/device setup before testing. |
| `NOTIFICATION_EXPO_PUSH_URL` | Public endpoint, API | Expo push relay URL; defaults to Expo's public relay endpoint. |
| `LOG_LEVEL` | Operational config | `error`, `warn`, `log`, `debug`, `verbose`; production rejects `debug`/`verbose`. |
| `LOG_REDACTION_LEVEL` | Privacy control | `minimal` or `full`; production requires `full`. |
| `API_RATE_LIMIT_PER_MINUTE` | Runtime/security control | Base process-local per-IP/per-user category ceiling; default 60. |
| `CORS_ALLOWED_ORIGINS` | Public origin allowlist | Comma-separated HTTPS origins; production requires an explicit allowlist. HTTP localhost is development-only. |

Optional blank values in the API example are normalized to unset. A fully empty example must start with AI/email/push disabled; validate the real deployment configuration without printing secret values.

## Web (`apps/web/.env.example`)

| Variable | Classification / owner | Purpose and deployment notes |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Public, browser bundle | API origin; HTTPS outside local development. Must match API CORS and CSP configuration. |
| `NEXT_PUBLIC_SUPABASE_URL` | Public, browser bundle | Environment-specific Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public, browser bundle | Supabase anon/publishable key; RLS is the security boundary. Never substitute a service-role key. |

## Android / Expo (`apps/mobile/.env.example` and EAS build environments)

| Variable | Classification / owner | Purpose and deployment notes |
|---|---|---|
| `EXPO_PUBLIC_API_BASE_URL` | Public, embedded in app | API origin; use `https://` in release builds. The example uses Android emulator host routing only. |
| `EXPO_PUBLIC_SUPABASE_URL` | Public, embedded in app | Environment-specific Supabase project URL. |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | Public, embedded in app | Supabase anon/publishable key under RLS. Never place server secrets in Expo variables. |

EAS build environments should be created and populated by the founder for development/preview/production. `EXPO_PUBLIC_*` values are shipped to the app and are not secrets. EAS project ID and signing credentials are intentionally absent from committed config and remain founder-managed.

## CI and local-only variables

- CI PostgreSQL role/password values are ephemeral fixture credentials declared in the protected workflow; they are not production credentials.
- RLS integration tests use `DATABASE_URL` or the explicit disposable-only `CC_TEST_DATABASE_URL` / `CC_TEST_OWNER_URL`. These must point to a dedicated loopback test database and must never be copied from production.
- Do not use any application `.env` file as an inventory source in reviews or logs. This document and the `.env.example` templates are the approved inventory.
