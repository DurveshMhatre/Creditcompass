# Phase 5.6 — Performance Baseline

**Status:** No live Web, API, database, or Android runtime performance baseline was captured in this environment. The only measured artifact is the size of the current Android Expo JS export. All runtime latency, startup, memory, and Core Web Vitals figures remain **not measured**.

## Environment limitations

- No sanitized Web production build/runtime was available; the workspace has a prior recorded hazard where Next.js auto-loaded `apps/web/.env.local`, so no further Next build/dev server was started here.
- No local disposable PostgreSQL + API runtime or isolated Supabase project was available for end-to-end timing.
- No Android emulator/device or approved EAS preview/release build was available.
- No real AI provider call, notification send, or production/staging host was used.

## Artifact measurement captured

Command:

```powershell
$env:EXPO_NO_DOTENV='1'
pnpm --filter @creditcompass/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\cc-mobile-56-export
```

Observed result (expo export, SDK 53, Android):

- Passed; 1,183 modules bundled into one Hermes Android bundle.
- JS bundle: `_expo/static/js/android/entry-f2635e8cabb84e5ff8e54d383f160b44.hbc` — **3.91 MB**.
- 23 assets processed (mostly framework/navigation icons and mask assets); `metadata.json` emitted.
- This is only a bundle-size observation. It is **not** APK/AAB install size, cold-start time, frame rate, memory usage, or network performance, and it is not an EAS/native build.

## Existing instrumentation available for later baselines

Phase 5.5 provides in-process, privacy-safe signals without adding a vendor:

- Request log fields: method, Fastify route template, status, duration in milliseconds, sanitized request ID. No raw URLs, bodies, or identities.
- Admin-only aggregate endpoint: `GET /api/v1/ops/observability` with AI outcome/latency counters, notification worker heartbeat/backlog, and fixed client-error counters.
- Health endpoints: `/healthz` liveness and `/healthz/ready` DB readiness.
- Proposed initial alert thresholds in `PHASE_5_5_OBSERVABILITY_RELIABILITY_REPORT.md` (not configured alerts): DB readiness failure, 5xx rate, AI failure/fallback rate, queue backlog, stale worker heartbeat, repeated client boundary reports.

## Baseline procedure for the next approved environment

### Web

1. Build/run Web in a sanitized environment with public test values only.
2. Use browser performance tooling (for example Lighthouse and Chrome Performance panel) at desktop and mobile viewport/network profiles against isolated staging.
3. Capture cold load and navigation for: sign-in, post-auth/dashboard, Credit Health, Accounts, Scores, Action Tracker, Reminders, Notifications, AI Coach degraded state.
4. Record LCP, INP, CLS, TBT, JS transferred/parsed, API request timings/errors, and perceived loading/error states. Keep screenshots free of test credentials/PII.
5. Record build artifact sizes; do not treat local numbers as production SLAs without hosting and network details.

### API and database

1. Start API with the restricted runtime DB role against the disposable PostgreSQL database and isolated test Auth values; disable real AI/email/push providers.
2. Measure warm endpoints and representative authenticated reads/writes using local timing or existing request-log duration fields and the admin aggregate endpoint.
3. Record p50/p95/p99, error rates, DB readiness latency, and notification worker backlog during a controlled idle/active window.
4. Re-run in staging with confirmed hosting topology and realistic replica/connection-pool limits before setting production SLOs.

### Android

1. Install a founder-approved preview build on a mid-range physical device and an emulator with representative specs.
2. Measure cold start, warm start, screen navigation to dashboard/accounts/scores/actions/reminders, memory, and JS bundle/APK size using Android Studio/device tooling.
3. Repeat on poor network and after app restart; record crash/ANR counts and error boundary events.
4. Do not claim startup or memory numbers from an Expo JS export alone.

## Provisional targets to validate (not pass/fail evidence)

- Web on a mid-range mobile profile: LCP under 2.5 s, INP under 200 ms, CLS under 0.1 on the selected staging environment (proposed baseline target).
- API normal read p95 under 500 ms on the target staging region (proposed target; must account for Supabase region/network).
- No unexplained 5xx or readiness failures during a 10-minute idle/active baseline; error fallback states remain usable.
- Android cold start and memory thresholds to be set after the first approved-device baseline, not fabricated here.

## Required baseline actions

1. Provide sanitized Web build/runtime and isolated staging API/DB/Auth environment.
2. Capture and attach Web Core Web Vitals and API duration/aggregate measurements with timestamps and environment identifiers.
3. Capture Android device/emulator cold/warm start and screen timings from an approved preview build.
4. Compare against provisional targets and record deviations as separate remediation items if product changes are needed.
