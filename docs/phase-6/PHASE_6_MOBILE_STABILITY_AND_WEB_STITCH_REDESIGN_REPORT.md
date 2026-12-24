# Phase 6 — Mobile Stability, Brand Lockup & Web Stitch Redesign Report

Plan: `phase6-mobile-stability-web-stitch-redesign` (approved, SHA-256 prefix `6b262282`).

## Scope delivered

### Android runtime warnings
- Removed the static `expo-notifications` import from `apps/mobile/app/_layout.tsx`.
- Reworked `apps/mobile/src/lib/push.ts` to lazy-load `expo-notifications` only in development/standalone builds. Expo Go is treated explicitly as `unavailable` (`expo_go_unsupported`) instead of triggering the SDK 53 Expo Go removal warning at module load.
- Preserved foreground notification handler setup, notification-tap subscription, cold-start tap routing through the safe internal-route allowlist, push token registration/unregistration, and stored registration cleanup on sign-out.
- Removed the unsupported `backgroundColor` prop from `<StatusBar>` while edge-to-edge is enabled (`<StatusBar style="dark" />` remains).

### Google OAuth / production readiness (code hardening)
- `apps/mobile/src/lib/oauth.ts` now sends the exact installed-build redirect `creditcompass://auth/callback` on Android/iOS instead of relying on `makeRedirectUri` host detection.
- In Expo Go, Google sign-in now fails fast with an actionable message rather than opening a browser that ends on `http://localhost:3000`. Expo Go always uses a temporary `exp://...` redirect, which is different from `creditcompass://auth/callback`; if Supabase does not allowlist the exact temporary URL it falls back to the project Site URL.
- `apps/mobile/src/lib/api.ts` fails closed in production builds when `EXPO_PUBLIC_API_BASE_URL` is missing and rejects non-HTTPS production API URLs. Development still defaults to `http://10.0.2.2:4000`.
- Updated `apps/mobile/.env.example` with the redirect allowlist and Site URL requirements (no secrets).

### Brand mark before the wordmark
- Derived a transparent 256×256 CreditCompass compass mark from the supplied vertical lockup:
  - `apps/mobile/assets/brand-mark.png`
  - `apps/web/public/brand/creditcompass-mark.png`
- Copied the supplied dark horizontal lockup to `apps/web/public/brand/creditcompass-web-logo.png` for future marketing use.
- Added `BrandMark` for mobile (`apps/mobile/src/components/stitch/BrandMark.tsx`) and shared web `BrandMark`/`BrandLockup` primitives (`apps/web/src/components/StitchUI.tsx`).
- Replaced generic shield/`trending_up` icon boxes with the brand mark before “CreditCompass” on mobile boot/welcome/auth headers and web public header, AuthShell, AppShell, onboarding header, and footer.
- Added the web metadata icon using the brand mark.

### Web Stitch redesign
- Extended `apps/web/tailwind.config.js` with Stitch shadow/transition tokens and aligned `apps/web/src/app/globals.css` with base focus/reduced-motion/material-symbol rules.
- Added shared presentational primitives in `apps/web/src/components/StitchUI.tsx` (cards, buttons, inputs, chips, alerts, page sections, state panels, skeletons, brand lockup).
- Rebuilt `AppShell` to match the Stitch sidebar/header layout (256 px desktop sidebar, mobile drawer, secondary Help/Settings/Profile links, sign-out, 1280 px content area) and updated `AuthShell` with the brand lockup.
- Restyled `forgot-password`, `reset-password`, `profile`/`ProfileForm`, `ApiStatusCard`, `SignOutButton`, `error`, and `not-found` to the Stitch system.
- Migrated the two remaining legacy inline-style pages (`scores`, `report`) off `@creditcompass/design-tokens` to Stitch Tailwind primitives, preserving all validation, API calls, optimistic/loading states, edit/delete flows, source labels, and illustrative-sample disclosures.
- Added `/settings` and `/help` pages using only capabilities active in this build. Unsupported mobile-reference features (2FA, biometric lock, live support inbox, identity-level account deletion) are explicitly shown as unavailable rather than simulated.
- Added `/settings` and `/help` to middleware protection and matcher.
- Existing data fetching, auth/session handling, middleware redirects, API client usage, contracts, validation, and accessible labels were preserved. No backend, contracts, domain, database, dependency, or production-data changes were made.

## Verification performed
- `pnpm --dir apps/web typecheck` — passed.
- `pnpm --dir apps/mobile typecheck` — passed.
- Source scan confirmed no remaining `@creditcompass/design-tokens` imports in `apps/web/src`.
- Source scan confirmed no static `expo-notifications` import remains in `apps/mobile/app/_layout.tsx` or at module top level in `apps/mobile/src/lib/push.ts`.

## Not verified / remaining
- No authenticated web or Android walkthrough was run against a live API/Supabase session during this change.
- No production EAS/AAB or web production build was executed (production env values and signing remain founder-managed).
- Remote push and installed-build OAuth deep-link return require a development/preview/production build on a device; Expo Go cannot validate either.
- Visual QA against every Stitch reference page at multiple breakpoints remains recommended once a reachable API/session is available.
