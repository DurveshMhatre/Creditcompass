# Phase 6 — Production OAuth & Build Readiness

## Current status
**Not production-ready yet.** Code-side OAuth hardening and config fail-safes are in place, but deployment depends on founder-managed Supabase, Google Cloud, EAS and hosting configuration plus a real rebuilt binary.

## Why Android Google sign-in went to `http://localhost:3000`
1. **Expo Go uses a temporary redirect.** In Expo Go, `expo-auth-session` produces `exp://<metro-host>:8081/--/auth/callback` (or `exp://127.0.0.1:...`). It cannot use `creditcompass://auth/callback`. Earlier runtime evidence (the Expo Go `expo-notifications` SDK 53 warning) confirms the app was being run in Expo Go.
2. **Supabase falls back to Site URL.** When the OAuth `redirect_to` value is not in Supabase Auth → URL Configuration → Redirect URLs, Supabase redirects to the project **Site URL** instead. If Site URL is still `http://localhost:3000`, the browser lands there.
3. **Installed builds need the exact custom-scheme URL.** `app.json` declares `"scheme": "creditcompass"`, so development/preview/production builds must return to `creditcompass://auth/callback`.

### Code changes made
- Installed builds now always send `creditcompass://auth/callback`.
- Expo Go now fails fast with an explicit “use a development or preview build” message instead of opening a browser that ends on localhost.
- Production API client fails closed when `EXPO_PUBLIC_API_BASE_URL` is missing and rejects non-HTTPS URLs.
- Mobile `.env.example` documents the exact redirect URL and Site URL requirement.

## Founder-managed steps to make Google login work on Android
1. **Build and install a development/preview build** (not Expo Go), e.g. EAS `development` or `preview` profile, and test on the device/emulator.
2. In Supabase → Authentication → URL Configuration:
   - Set **Site URL** to the deployed web origin (for example `https://app.yourdomain.com`), never `http://localhost:3000` in production.
   - Add exact redirect URL: `creditcompass://auth/callback`.
   - Add the production web callback URL(s) used by `/auth/callback`, e.g. `https://app.yourdomain.com/auth/callback`.
   - For optional Expo Go experiments only: add the current `exp://<host>:8081/--/auth/callback` or `exp://**`. Expo Go still cannot receive remote push and may change host/IP.
3. In Google Cloud OAuth client, the authorized redirect URI remains Supabase's callback: `https://<project-ref>.supabase.co/auth/v1/callback` (not the app scheme). Confirm the Google client ID/secret are configured in Supabase Auth provider settings.
4. Configure EAS environment variables per profile (public client values only):
   - `EXPO_PUBLIC_API_BASE_URL` — HTTPS production/preview API origin.
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` (publishable/anon key only; never service role).
5. Confirm EAS Android signing credentials and package `com.creditcompass.app`; rebuild after env/code changes (old installs keep old redirect behavior).
6. Test the full flow on device: Google account choice → `creditcompass://auth/callback` returns to app → session established → API calls succeed.
7. For remote push: run on the installed development build, grant notification permission, and confirm Expo push token registration against the API. Expo Go is expected to report push as unavailable.

## Other production gates still open (from Phase 5.4)
- Web/API hosting, domain, DNS and TLS.
- Production/staging Supabase project, applied migrations, RLS verification, backups/RPO/RTO.
- Push/email provider credentials and delivery configuration.
- CORS allowed origins and production web/API env values.
- EAS production build (AAB) and Play Store signing/release setup.

## Verification limits for this change
- Web and mobile TypeScript checks passed.
- No EAS build, device OAuth round-trip, remote push delivery, or production deployment was executed in this change.
- Until the founder steps above are completed and verified on a rebuilt binary, production OAuth and deployability must not be claimed as ready.
