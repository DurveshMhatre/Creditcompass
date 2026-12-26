# Phase 6 — Ocean Glass Redesign, Security & Sentry

## Status

- **Code/type/build complete under approved plan `phase6-ocean-glass-redesign-security-sentry`; live end-to-end verification remains founder-gated.**
- Follow-up round included in this pass: Android AI Coach chat-history hamburger + slide-over drawer, Stitch-style floating bottom navigation pill, and latency work (web `getClaims()` verification instead of per-navigation remote `getUser()`, bounded API MFA-status cache with in-flight dedupe, reduced dev tracing/tab-transition overhead on mobile).
- Local verification passed after the follow-up: mobile TypeScript, Android debug Gradle build (580 tasks), web TypeScript, web unit tests (3/3) and Next.js production build (31 static pages), plus API build and 49/49 tests (including new MFA cache/dedupe tests).
- No production credentials were read or written; no `.env*` file was read or modified except `.env.example` files; no commit, push, reset, migration or deployment was performed.
- Live Supabase MFA and live Sentry dashboard delivery require the founder-managed steps at the end of this document.

## What changed

### Web (`apps/web`)

| Area | Change |
| --- | --- |
| Theme foundation | `globals.css` and `tailwind.config.js` now carry the Ocean Glass token set (Midnight Ocean `#102A43`, Deep Atlantic `#164E72`, Ocean Blue `#2673A6`, Clear Blue `#4C91C8`, Ice Blue `#E7F1F8`, Sea Mist `#F2F7FB`, Slate Ink `#26384A`, Muted Slate `#718096`, Soft Border `#DCE6EF`) as light/dark CSS variables, with frosted glass surfaces, ambient gradient blobs, `ocean-hero` panels and Plus Jakarta Sans / Inter typography. |
| Theme switching | Added `ThemeProvider` / `ThemeToggle` and `lib/theme.ts`: follows OS light/dark by default, persists `system` / `light` / `dark`, injects a no-flash bootstrap script in `layout.tsx`. Settings offers the segmented control. |
| Layouts | `AppShell`, `AuthShell` and shared `StitchUI` primitives restyled to glass/ocean appearance; all existing authenticated pages inherit the re-themed shell. |
| Landing | Hero/header redesigned to Ocean Glass; the four existing landing content sections were kept unchanged in meaning and order. |
| Auth | Sign-in/sign-up screens and `post-auth` route MFA-enrolled users to `/mfa?next=…` when the session is only AAL1. `/auth/callback` is unchanged (OAuth sign-ins continue through `/post-auth`). Forgot/reset password pages restyled. |
| Latency | `middleware.ts` and the server-rendered `/dashboard`, `/settings`, `/security` and `/profile` pages now verify the session with `supabase.auth.getClaims()` (local JWKS signature/expiry verification when the project uses asymmetric signing keys; automatic server fallback for symmetric keys) instead of a remote `getUser()` call on every navigation. Missing/invalid claims still fail closed and redirect to `/sign-in`. |
| Security & Privacy | New `/security` page and `SecurityPrivacyPanel`: authenticator-app (TOTP) two-factor setup/challenge/disable, active browser session details. No passkeys, biometrics, SMS fallback or bureau sync controls. |
| TOTP 2FA | New `lib/mfa.ts`, `QrCode`, `MfaSetupDialog` (pop-up QR + manual key + 6-digit verification) and `MfaChallengeDialog` on top of Supabase Auth MFA. No SMS fallback. |
| Routes | Added `/security` and `/mfa`; middleware protects them. |
| Report Issue Tracker | `/report` is the internal note workspace only; no bureau report fetch, sync or dispute submission is claimed. |
| Bureau cleanup | Removed bureau-report/bureau-sync UI and claims from settings, help, scores, dashboard and report copy while keeping legacy API/contract fields compatible. |
| Sentry | `instrumentation.ts`, `instrumentation-client.ts`, `sentry.server.config.ts`, `sentry.edge.config.ts`, `next.config.mjs` (`withSentryConfig`, source-map upload via `SENTRY_AUTH_TOKEN`), privacy-preserving `dataCollection` settings, and the temporary `/api/sentry-test-error` verification route. |

### Mobile (`apps/mobile`)

| Area | Change |
| --- | --- |
| Theme foundation | `src/theme/stitch.ts` now defines light and dark Ocean Glass palettes, live `stitchColors` getters, lazy `createThemedStyles` factories, glass/hero/ambient tokens and the new `fontFamilies` (Plus Jakarta Sans + Inter). All approved screens/components were converted from frozen style sheets. |
| Theme switching | `ThemeProvider` persists `system` / `light` / `dark` in SecureStore and follows OS appearance; `useStitchFonts` loads `PlusJakartaSans_600SemiBold`, `PlusJakartaSans_700Bold`, `Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`. `app.json` now uses `userInterfaceStyle: "automatic"` so OS dark mode is exposed to the app. |
| Layout | `Screen` and `AuthLayout` render ambient ocean blobs, glass surfaces and remount on theme change; `_layout.tsx` wires `ThemeProvider`, dynamic `StatusBar`/Stack background, route registration and `BiometricLockGate`. Settings exposes the System/Light/Dark selector and a Security & Privacy link. |
| Floating tab bar | `BottomTabBar` is now a Stitch-style floating glass pill (rounded, bordered, shadowed, `glassSurfaceStrong`, active pill around icon + label) overlaid above the safe-area bottom inset; `Screen` adds bottom scroll clearance so content is never hidden behind it. Tab-root routes use a short fade transition. |
| AI Coach chat history | `CoachChat` and the AI Coach home include a hamburger/history button that opens `CoachHistoryDrawer` (right-side glass slide-over with New conversation, conversation list with mode + relative time, and a privacy note). Selecting a conversation loads its messages; New conversation opens a blank `/coach-chat?newChat=1` session. |
| Latency | `_layout.tsx` sets Sentry `tracesSampleRate` to `0` in development (0.1 in release), removing full dev tracing overhead while keeping error capture enabled. Existing in-memory session token reuse and singleton Supabase client are unchanged. |
| Fingerprint lock | New `src/lib/biometric.ts` uses `expo-local-authentication` with fingerprint-only capability detection and `disableDeviceFallback: true`. Persists `creditcompass_fingerprint_enabled` and `creditcompass_fingerprint_offered` in SecureStore. `BiometricLockGate` + `BiometricEnrollDialog` unlock the app on launch/foreground and offer enrollment once after account creation (or on first authenticated launch if undecided); an explicit Enable or Not now choice is persisted and never re-prompted. Lock screen includes a Sign out escape hatch. |
| 2FA TOTP | New `src/lib/mfa.ts`, `QrCode` (react-native-svg + `qrcode-generator`), `MfaSetupDialog` (pop-up QR + manual key) and `MfaChallengeDialog`/`MfaChallengeForm` on Supabase Auth MFA. No SMS fallback. |
| MFA routing | Sign-in, sign-up, Google sign-in and the root splash check MFA status and route AAL1 sessions to `/mfa?next=/`; the API remains the enforcement boundary. |
| Screens | New `/security`, `/mfa`, `/score-simulator`. `/report` is an internal report-issue tracker overview; `/report-issues` is titled Report Issue Tracker. All approved screens/components were swept for old theme tokens and bureau/sync copy and restyled in the ocean system. |
| Sentry/test config | `env.d.ts` now types `EXPO_PUBLIC_ERROR_REPORTING_ENABLED`; `.env.example` documents `EXPO_PUBLIC_SENTRY_DSN` and the opt-in error-reporting flag. |

### API (`apps/api`)

| Area | Change |
| --- | --- |
| AAL enforcement | `jwt.service.ts` exports `MfaStatusResolver`, `createSupabaseMfaStatusResolver`, `hasVerifiedTotpFactor` and adds optional `aal` to `AuthUser`. `JwtAuthGuard` rejects non-AAL2 tokens with `AUTH_MFA_REQUIRED` (401) for MFA-enrolled users and fails closed with `AUTH_MFA_STATUS_UNAVAILABLE` (503) if status lookup fails. |
| Latency | The Supabase MFA-status resolver now caches successful per-user lookups for 30 seconds (bounded to 5,000 entries) and deduplicates concurrent in-flight lookups for the same user, so a screen firing several API calls in parallel performs one admin round trip instead of one per request. Errors are never cached, so failures still fail closed and retry on the next call. |
| Configuration | `env.ts` adds optional `SUPABASE_SERVICE_ROLE_KEY` (requires `SUPABASE_URL` when set); `app.module.ts` wires the resolver only when both are configured; `.env.example` documents the server-only key. |
| Compatibility | Legacy `{ userId, role }` shape is preserved when no MFA resolver is configured; no new API files or contract/schema changes were made. |
| Tests | `test/security.test.mjs` expanded with AAL/MFA and resolver coverage; `pnpm --dir apps/api run build` and the full API test suite pass. |

### Workspace

- `pnpm-workspace.yaml` now includes `'@sentry/cli': true` in `allowBuilds` so installs stop reporting the ignored build.
- Mobile dependencies: added `expo-local-authentication@~16.0.5`, `qrcode-generator@2.0.4`, `@expo-google-fonts/plus-jakarta-sans@0.4.2`, `@expo-google-fonts/inter@0.4.2`; removed the old Google font packages.
- Web dependencies: added `qrcode-generator@2.0.4` (bundled types used; no custom `.d.ts` was needed).

## Verification (local, executed)

| Check | Exact result |
| --- | --- |
| Mobile TypeScript | `pnpm --dir apps/mobile run typecheck` — exit 0, no errors |
| Android debug build | `gradlew.bat assembleDebug` in `apps/mobile/android` (with `ANDROID_HOME` set; JDK 21) — `BUILD SUCCESSFUL in 2m 29s`, 580 actionable tasks (49 executed, 531 up-to-date) |
| Web TypeScript | `pnpm --dir apps/web run typecheck` — exit 0, no errors |
| Web unit tests | `pnpm --dir apps/web test` — 3 passed, 0 failed |
| Web production build | `pnpm --dir apps/web run build` (after removing stale `.next`) — compiled successfully, 31 static pages generated; no web `/score-simulator` route |
| API build | `pnpm --dir apps/api run build` — exit 0 |
| API tests | `pnpm --dir apps/api test` — 49 passed, 0 failed across 9 suites, including MFA resolver cache/dedupe/failure/bounds cases and AAL guard cases |

Not executed locally: live Supabase TOTP enrollment/challenge, live fingerprint prompt on a physical Android device/emulator, live Sentry event receipt in the Sentry dashboard, EAS/release builds. These require the founder-managed steps below.

## Founder-managed setup (required before live use)

### 1. Supabase Auth TOTP (authenticator apps)

1. In Supabase Dashboard → Authentication → Providers (or Multi-Factor Authentication settings), enable **TOTP (Authenticator app)**.
2. Ensure the project URL and anon/publishable key are set in `NEXT_PUBLIC_SUPABASE_*` (web) and `EXPO_PUBLIC_SUPABASE_*` (mobile builds).
3. Do not enable SMS as an MFA fallback; the apps intentionally expose authenticator-app codes only.

### 2. API MFA enforcement (server-only)

1. Generate a Supabase **service_role** key in the Supabase Dashboard.
2. Add it to the API server environment only (never `NEXT_PUBLIC_*`, never `EXPO_PUBLIC_*`, never the mobile app):
   - `apps/api/.env` (local server) and the API hosting environment variables (deployed):
     ```dotenv
     SUPABASE_URL=https://<project-ref>.supabase.co
     SUPABASE_SERVICE_ROLE_KEY=<server-only service role key>
     ```
   - Keep the API's existing JWT settings (`SUPABASE_JWKS_URL`, `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE`) as documented in `apps/api/.env.example`.
   - Mobile `apps/mobile/.env` holds only public client values: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` (plus the other documented `EXPO_PUBLIC_*` values). Web `apps/web/.env.local` holds `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`. **Never place the service-role key in the mobile or web env files or in any `EXPO_PUBLIC_*` / `NEXT_PUBLIC_*` variable.**
3. Restart the API. Without the key the API runs in legacy mode (no AAL1 rejection); with the key, MFA-enrolled accounts must present an AAL2 token. The short MFA-status cache only applies after the key is configured.

### 3. Sentry

1. **Web:** set `NEXT_PUBLIC_SENTRY_DSN` (or rely on the existing project default), optional `SENTRY_DSN`, and `SENTRY_AUTH_TOKEN` (build-time source-map upload only) in the hosting/CI environment. `next.config.mjs` already targets org `durvesh-developments`, project `creditcompass-web`.
2. **API:** set `SENTRY_DSN` in the API server environment. `@sentry/nestjs` is initialized in `apps/api/src/instrument.ts` before modules load.
3. **Mobile:** set `EXPO_PUBLIC_SENTRY_DSN` in each EAS environment/build profile and rebuild (native config comes from `@sentry/react-native/expo` + `getSentryExpoConfig` in `metro.config.js`). The DSN is a public client key; never put auth tokens or service-role keys in Expo env.
4. Optional fixed-code client error reporting: set `CLIENT_ERROR_REPORTING_ENABLED=true` on the API and `NEXT_PUBLIC_ERROR_REPORTING_ENABLED=true` / `EXPO_PUBLIC_ERROR_REPORTING_ENABLED=true` on the clients. Only fixed event codes are sent, never messages/stacks/PII.
5. **Verify once deployed:**
   - Web: open `/api/sentry-test-error` and confirm the error appears in the `creditcompass-web` Sentry project.
   - API: open `/api/v1/sentry-test-error` and confirm the error appears in the API Sentry project.
   - Mobile: trigger a handled test error in a dev/preview build (for example via the ErrorBoundary) and confirm it appears under the React Native project configured on the Sentry side; then remove/ignore the temporary test events.
6. After confirming delivery, remove or disable the temporary `/api/sentry-test-error` and `/api/v1/sentry-test-error` routes in a follow-up approved change.

### 4. Device/live QA checklist

- [ ] Android device/emulator: create an account → fingerprint enrollment dialog appears once; choose Enable → lock screen appears on next launch and on return from background; unlock with fingerprint.
- [ ] Choose Not now → relaunch and confirm the offer does not reappear; enable/disable from Settings → Security & Privacy with fingerprint confirmation.
- [ ] Device without fingerprint hardware/enrollment → offer does not appear; Security & Privacy explains how to enable it and shows it unavailable.
- [ ] Enable 2FA from web Security & Privacy via the QR dialog; sign out; sign in again → `/mfa` challenge appears before the dashboard; API rejects an AAL1 token with `AUTH_MFA_REQUIRED` (and `AUTH_MFA_STATUS_UNAVAILABLE` if the admin lookup fails).
- [ ] Mobile sign-in with an MFA-enrolled account routes to `/mfa` before `bootstrapProfile`; challenge succeeds with the 6-digit code.
- [ ] Toggle System / Light / Dark on web and mobile; confirm persistence across refresh/relaunch and legible text on all primary screens.
- [ ] Confirm no page/screen claims bureau report fetch, auto-sync, CIBIL/Experian/Equifax sync, passkeys/biometric login on web, or SMS 2FA.
