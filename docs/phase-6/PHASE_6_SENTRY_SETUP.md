# Phase 6 — Sentry Verification Guide

## Scope

This document records the Sentry setup completed under `phase6-ocean-glass-redesign-security-sentry`, the local verification performed, and the founder-managed steps needed to confirm live delivery.

## Configuration now in the repository

| App | Files | Behaviour |
| --- | --- | --- |
| Web | `apps/web/src/instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `next.config.mjs` | Browser, Node server and edge runtimes initialize `@sentry/nextjs` with PII off (`dataCollection` disables user info, cookies, headers, bodies, query params and DB data). `withSentryConfig` targets org `durvesh-developments`, project `creditcompass-web`; `SENTRY_AUTH_TOKEN` is build-time only for source map upload. |
| API | `apps/api/src/instrument.ts`, `main.ts`, `app.module.ts` | `@sentry/nestjs` initializes before modules load; the exception filter reports unexpected server errors and skips expected 4xx client errors. DSN defaults to the API project and can be overridden with server-only `SENTRY_DSN`. |
| Mobile | `apps/mobile/app/_layout.tsx`, `metro.config.js`, `app.json` | `@sentry/react-native` initializes from `EXPO_PUBLIC_SENTRY_DSN` (disabled when empty), with `sendDefaultPii: false`; the Expo config plugin and `getSentryExpoConfig` wire native builds. The root `ErrorBoundary` captures runtime errors. |
| Workspace | `pnpm-workspace.yaml` | `allowBuilds: { esbuild: false, '@sentry/cli': true }` so pnpm stops reporting the ignored `@sentry/cli` build. |
| Opt-in error codes | `apps/web/src/lib/report-error.ts`, `apps/mobile/src/lib/report-error.ts`, `apps/api/src/app.controller.ts` | When `CLIENT_ERROR_REPORTING_ENABLED=true` on the API and `NEXT_PUBLIC_ERROR_REPORTING_ENABLED=true` / `EXPO_PUBLIC_ERROR_REPORTING_ENABLED=true` on clients, boundary errors send only fixed event codes to `POST /api/v1/client-errors` for aggregate counters (no messages, stacks, identities or payloads). |
| Temporary triggers | `apps/web/src/app/api/sentry-test-error/route.ts`, `apps/api/src/app.controller.ts` (`GET /api/v1/sentry-test-error`) | Throw a timestamped server error to confirm delivery in Sentry. Remove or disable after verification in a follow-up approved change. |
| Env docs | `apps/web/.env.example`, `apps/api/.env.example`, `apps/mobile/.env.example`, `apps/mobile/env.d.ts` | Document the DSNs, `SENTRY_AUTH_TOKEN` (web build only) and the opt-in client error reporting flags. No real secret is stored in the repository. |

## Local verification (executed)

| Check | Result |
| --- | --- |
| `pnpm --dir apps/web run typecheck` | exit 0 |
| `pnpm --dir apps/web test` | 3 passed, 0 failed |
| `pnpm --dir apps/web run build` | Compiled successfully; Sentry wrapper applied; 32 static pages generated |
| `pnpm --dir apps/api run build` | exit 0 |
| `pnpm --dir apps/api test` | all tests passed |
| `pnpm --dir apps/mobile run typecheck` | exit 0 |
| `gradlew.bat assembleDebug` (`apps/mobile/android`) | `BUILD SUCCESSFUL` |
| `@sentry/cli` build script | Allowed via `pnpm-workspace.yaml` `allowBuilds` |

Local builds do not deliver live events: web/API builds ran without production DSN/auth-token overrides, and no Expo build with a real DSN was installed on a device in this environment.

## Founder-managed steps

### Web

1. In the hosting/CI environment set:
   ```dotenv
   NEXT_PUBLIC_SENTRY_DSN=<creditcompass-web public DSN>   # optional override of built-in default
   SENTRY_DSN=<server/edge DSN>                            # optional; defaults to NEXT_PUBLIC_SENTRY_DSN
   SENTRY_AUTH_TOKEN=<build-time source map upload token>  # CI/build only; never exposed to the browser
   ```
   Never commit the auth token.
2. Deploy the web app, then open `/api/sentry-test-error`. Confirm the error appears in the Sentry project `creditcompass-web` under org `durvesh-developments`.
3. Trigger a browser-side error (for example a thrown render error caught by the app error boundary in a preview deployment) and confirm it also arrives with no PII.

### API

1. Set server-only `SENTRY_DSN` in the API environment.
2. Deploy/run the API, then request `GET /api/v1/sentry-test-error`. Confirm the error appears in the API Sentry project.
3. Confirm an expected 4xx validation error does not create a Sentry issue.

### Mobile

1. Set `EXPO_PUBLIC_SENTRY_DSN` in each EAS environment (development / preview / production) and rebuild the native binary so the config plugin and `getSentryExpoConfig` apply. Never place auth tokens or service-role keys in `EXPO_PUBLIC_*`.
2. Install the rebuilt dev/preview build on an Android device/emulator, trigger a handled error caught by the root `ErrorBoundary`, and confirm delivery in the React Native Sentry project.
3. Optional: enable `EXPO_PUBLIC_ERROR_REPORTING_ENABLED=true` (with `CLIENT_ERROR_REPORTING_ENABLED=true` on the API) and verify `/api/v1/ops/observability` counts the fixed event code without any payload content.

### Cleanup after verification

- Remove the temporary `/api/sentry-test-error` route and `GET /api/v1/sentry-test-error` endpoint in a follow-up approved change (or gate them behind a server-only environment flag).
- Rotate/remove `SENTRY_AUTH_TOKEN` if it was only added for the verification build.
- Record the dashboard screenshots/event IDs in the phase evidence folder if your process requires live proof; none are fabricated here.
