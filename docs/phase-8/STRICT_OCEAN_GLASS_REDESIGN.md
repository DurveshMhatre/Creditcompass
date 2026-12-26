# Phase 8 — Strict Ocean Glass Redesign, Security Hardening & Bureau Removal Audit

Plan: `docs/plans/phase8-strict-ocean-glass-redesign.json` (SHA-256 prefix `2944ac8c`)
Approval: `.guardrails/approvals/phase8-strict-ocean-glass-redesign.json`

## 1. Design system implementation

### Web (`apps/web`)
- `src/app/globals.css` defines the light canvas `#F2F7FB` with blurred ocean-blue ambient orbs (`#4C91C8`, `#2673A6`, `#164E72`) and the dark canvas `#071524` / surface `#0B1E33` with `#E7F1F8` / `#FFFFFF` text.
- Frosted surfaces: `glass` / `glass-soft` / `glass-strong` use translucent white, `#DCE6EF` borders, `#FFFFFF/90` specular top/left highlights and real `backdrop-filter: blur(...)`. Dark cards use `rgba(16,42,67,0.55)` with `#4C91C8/25` borders.
- Hero surfaces (`.ocean-hero`): `#164E72 → #102A43 → #2673A6` gradient, inner glow orbs, specular borders and blur. The dashboard main score card now renders the circular conic score ring, deep-blue hero treatment and 6-month trend chart.
- Typography: `Plus Jakarta Sans` display/headlines, `Inter` body/labels, `tabular-nums` for score, percentage and INR values.
- Status palette: no green default success. Success uses `#164E72` (light), warning `#904D00` on `#FFEDE3`, critical `#B52426` on `#FFEDEB`.
- Web chrome: frosted `w-64` sticky sidebar (`backdrop-blur-2xl`), sticky frosted utility top bar, active nav pills in `#E7F1F8` / `#164E72`, responsive frosted mobile drawer.
- `AuthShell` uses the ocean ambient canvas and frosted auth card.
- All invalid leading-dot class tokens (`.glass`, `.glass-strong`, `.glass-soft`, `.glass-soft-low`) were corrected.

### Mobile (`apps/mobile`)
- `src/theme/stitch.ts` aligned to the same light/dark Ocean Glass tokens (light canvas `#F2F7FB`, white/55 glass, `#DCE6EF` border, white/90 highlight; dark `#071524` / `#0B1E33`, `rgba(16,42,67,0.55)` glass, `#4C91C8/25` border/highlight).
- Added `expo-blur@~14.1.5` (Expo SDK 53 bundled version) and `GlassSurface.tsx` using real `BlurView` (Android `dimezisBlurView` experimental method, theme-aware tint and frosted fill/highlight).
- `Card`, `AuthLayout` card, `BottomTabBar`, `BiometricEnrollDialog`, `MfaSetupDialog` and `MfaChallengeDialog` now render through `GlassSurface`.
- Floating frosted bottom tab pill has 5 tabs, `#E7F1F8` active pill and `#164E72` active icon/text.
- Compass emblem header added to the dashboard header and to the shared `Header` when used without a back button.
- Legacy hardcoded route colors in `academy`, `recommendations`, `recommendation-details`, `reminders`, `create-reminder`, `article-details`, `health-assessment` and `security` were replaced with live theme tokens, including removal of legacy green/teal status colors.

## 2. Security, TOTP 2FA and fingerprint-only app lock

- Web `/security` (`SecurityPrivacyPanel`) and `/mfa` keep authenticator-app TOTP only: enrollment dialog with generated SVG QR code, manual setup key (with copy), 6-digit verification input, AAL2 session challenge, and an honest “this browser” active-session card. No SMS fallback.
- Mobile `/security` and `/mfa` keep TOTP enrollment/challenge dialogs (QR code, manual key, 6-digit code input) and fingerprint app lock.
- Fingerprint lock is fingerprint-only (`disableDeviceFallback: true`, fingerprint type check) with no device PIN/pattern fallback.
- Enrollment prompt narrowed: `markFingerprintOfferEligible()` is called only after first-time account creation (`sign-up`) or onboarding completion (`onboarding-complete`). `BiometricLockGate` opens the offer only when `eligible && !offered && available`; ordinary existing-user launches never prompt. Enable / Not now is persisted in SecureStore.

## 3. Bureau Report / bureau-sync removal audit

Live repository audit (web `apps/web/src`, mobile `apps/mobile/app` + `src`):

- **No Bureau Report route**: no `/bureau-report` (or similar) page in web app routes; no bureau report file/screen in mobile routes. Route inventories:
  - Web app routes: `academy, accounts, actions, admin, api, auth, coach, dashboard, forgot-password, health, help, mfa, notifications, onboarding, post-auth, profile, recommendations, reminders, report, reset-password, scores, security, settings, sign-in, sign-up`.
  - Mobile routes: `+not-found, academy, account-details, accounts, actions, add-account, article-details, coach-chat, coach, create-reminder, dashboard, forgot-password, health-assessment, health, help, index, mfa, notification-preferences, notifications, onboarding-*, profile, recommendation-details, recommendations, reminders, report-issues, report, reset-password, score-simulator, scores, security, settings, sign-in, sign-up, ui-states, welcome, _layout`.
- **No bureau nav/component/control**: sidebar, tab bars, drawers and screens contain no Bureau Report entry. `rg -ni "bureau report|auto.?sync"` returns only educational disclaimers, not features.
- **Removed/absent “Auto Sync Bureau Data”**: zero matches for `auto.?sync` in web/mobile app code, including the Security & Privacy pages. The design ZIP’s `web_bureau_report` / `bureau_report` references were intentionally not implemented.
- **Preserved**:
  - Internal Report Issue Tracker (`/report` web; `/report` and `/report-issues` mobile).
  - Educational “not a credit bureau / no hard credit pulls / no bureau login” disclaimers.
  - Legacy API/domain compatibility labels: `isOfficialBureauScore` and `source='bureau_provided'` are displayed only as honest source labels (“Tracked entry”), never as bureau-report or sync features.

## 4. Android APK download on Web

- Shared `StitchUI` exposes `ANDROID_APK_URL`, `ApkDownloadCard` and a compact download link.
- Public landing hero has a **Download Android APK** button; features/FAQ/trust area includes the full `ApkDownloadCard`; authenticated `AppShell` top bar has a compact **Download Android APK** pill.
- Default download URL: `/downloads/creditcompass-android.apk` (relative to the deployed web origin). Override with `NEXT_PUBLIC_ANDROID_APK_URL` (for example a Supabase Storage public URL or GitHub Release asset URL). `download` and `rel="noopener noreferrer"` are set.
- Deploying the file: place the signed APK at `apps/web/public/downloads/creditcompass-android.apk` (or set the env override) and redeploy the web app.

## 5. Verification results

| Check | Command | Result |
| --- | --- | --- |
| Web typecheck | `pnpm --dir apps/web run typecheck` | PASS (exit 0) |
| Web unit tests | `pnpm --dir apps/web test` | PASS — 3 tests, 3 pass, 0 fail |
| Web production build | `pnpm --dir apps/web run build` | PASS — 31 routes built, compiled successfully |
| Mobile typecheck | `pnpm --dir apps/mobile run typecheck` | PASS (exit 0) |
| Invalid dotted glass tokens | `rg "\.glass-strong|\.glass-soft|\.glass\b|glass-soft-low" apps/web/src` | 0 matches |
| Legacy green/amber/red Tailwind status classes | `rg -ni "emerald|bg-green|text-green|bg-red-|text-red-|bg-amber|text-amber" apps/web/src apps/mobile/{app,src}` | 0 matches |
| Auto Sync / bureau sync UI | `rg -ni "auto.?sync" apps/web/src apps/mobile/{app,src}` | 0 matches |
| Bureau report files/routes | directory filename scan | 0 matches |
| Landing sections | anchor scan of `apps/web/src/app/page.tsx` | `#how-it-works`, `#features`, `#education`, `#trust` all present (plus hero) |
| Required dark tokens | token scan | Present in web `globals.css` and mobile `stitch.ts` (`#071524`, `#0B1E33`, `rgba(16,42,67,0.55)`, `#4C91C8/25`, `#E7F1F8`, `#FFFFFF`) |

## 5a. Runtime incident followed up after Phase 8 delivery

- **Mobile `Requiring unknown module "1851"`**: traced to `@sentry/react-native` auto-registering its `ExpoRouter` default integration even though `Sentry.init` passed only `reactNavigationIntegration()`. That integration calls optional `expo-router` 56+ deep imports (`getRouteInfoFromState`, `internalNavigationEvents`) which do not exist in `expo-router@5.1.11`; Metro leaves those dependency-map entries undefined. Fixed in `apps/mobile/app/_layout.tsx` by filtering the default `ExpoRouter` integration out of the defaults callback. Rebuilt/installed the debug APK, launched it on the `Pixel_8` emulator, and verified the Welcome screen renders with no `unknown module`/ReactNativeJS error.
- **Web dashboard 503s**: `apps/api/.env`'s `SUPABASE_SERVICE_ROLE_KEY` is rejected by Supabase Admin API (`401 Invalid API key`), so `JwtAuthGuard` fails closed with `AUTH_MFA_STATUS_UNAVAILABLE` (503) for every non-AAL2 token. The dashboard warning and empty sections are downstream of this API outage, not a UI render failure. Fix requires replacing `SUPABASE_SERVICE_ROLE_KEY` with a valid Supabase secret/service-role key and restarting the API; no secret can be generated or committed by the agent.

Additional checks:

- `pnpm-lock.yaml` updated with `expo-blur@~14.1.5` via pnpm; `apps/mobile/package.json` lists `"expo-blur": "~14.1.5"`.
- Android debug Gradle build: **PASS** — `gradlew.bat assembleDebug` with JDK 21: `BUILD SUCCESSFUL in 3m 13s`, expo-autolinking detected `expo-blur (14.1.5)`, output `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk` (debug build, not the signed release APK).
- Device-gated checks (not executed here): live Supabase TOTP enrollment/verification, physical Android fingerprint prompt/unlock, visual comparison on real devices, and Sentry dashboard delivery.

## 6. Deployment notes (₹0 / $0 options)

### Web + API
- **Web (Next.js 15, SSR middleware, Sentry)**: Vercel Hobby is the lowest-friction $0 option. Set the project root to `apps/web`, add the `NEXT_PUBLIC_*` env vars from `apps/web/.env.example`, and set `NEXT_PUBLIC_ANDROID_APK_URL` (or ship the APK in `public/downloads`). Render Free Web Service also works (Node build `pnpm --dir apps/web build`, start `pnpm --dir apps/web start`) but sleeps on inactivity and cold-starts are slower.
- **API (NestJS)**: **Render Free Web Service** is more suitable than AWS for a $0 always-managed Node service. Use Supabase-hosted Postgres/Auth (free tier) rather than a self-hosted DB. AWS’s $0 paths are less suitable: EC2 free tier is time-limited, Lightsail is paid, and Lambda needs an adapter plus API Gateway/Lambda cold starts for NestJS. Keep the API on Render (Docker or Node) and accept free-tier spin-down; if you need always-on later, upgrade Render or move to AWS ECS/Fargate/App Runner.
- Database/Auth: Supabase free project (Postgres + Auth + RLS migrations applied manually via Supabase).
- Errors/telemetry: Sentry free tier (web + mobile DSNs).

### Android APK with expo.dev (EAS)
1. `pnpm --dir apps/mobile install` (already adds `expo-blur`).
2. Install EAS CLI: `pnpm dlx eas-cli@latest login` and ensure `apps/mobile/eas.json` (already present) is used.
3. Configure build profile secrets/production env in EAS (`EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`, `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, optional `EXPO_PUBLIC_SENTRY_DSN`). Production API URL must be HTTPS; the app fails closed without it.
4. Build an installable APK: `pnpm --dir apps/mobile exec eas build -p android --profile preview` (`buildType: apk` in the preview profile; the production profile is `app-bundle` for Play Store). EAS free tier includes a monthly Android build quota and slower queue times.
5. Download the APK artifact from the EAS build page.
6. Publish it for the web:
   - Option A: copy the APK to `apps/web/public/downloads/creditcompass-android.apk` and redeploy web.
   - Option B (recommended for large/versioned files): upload to Supabase Storage public bucket or a GitHub Release asset and set `NEXT_PUBLIC_ANDROID_APK_URL` to that HTTPS URL, then redeploy web.
7. To rebuild natively locally for free: `pnpm --dir apps/mobile exec expo run:android --variant release` (requires Android SDK + JDK 21; do not point `JAVA_HOME` at JDK 25). The existing Android project must be prebuilt/regenerated after adding `expo-blur` if Gradle does not auto-link it.
