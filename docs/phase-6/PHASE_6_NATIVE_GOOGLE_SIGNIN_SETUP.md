# Phase 6 — Native Google Sign-In (Google Sign-In SDK → Supabase)

## Status

- **Code implemented under approved plan `phase6-native-google-signin-supabase`; not yet end-to-end verified.**
- No real Google account sign-in has been executed in this change because the founder-managed Google Cloud OAuth clients, Supabase provider settings, and rebuilt binary with `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` are not available in this environment.
- Production/deployability is **not** claimed. Complete the founder-managed steps below, then test on a rebuilt binary.

## What changed

| Area | Change |
| --- | --- |
| Dependency | Added `@react-native-google-signin/google-signin@17.0.0` to `apps/mobile` and updated `pnpm-lock.yaml`. |
| Expo config | Added the library's Expo config plugin to `apps/mobile/app.json` with a placeholder `iosUrlScheme` (Android ignores it; see iOS note below). |
| Auth flow | `apps/mobile/src/lib/oauth.ts` now runs native `GoogleSignin.signIn()`, then `supabase.auth.signInWithIdToken({ provider: 'google', token: idToken })`. The browser/Custom Tab PKCE redirect flow was removed from the mobile Google button. |
| Config | Added public `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` to `apps/mobile/env.d.ts` and `apps/mobile/.env.example`. No client secret is used. |
| Screens | `apps/mobile/app/sign-in.tsx` and `apps/mobile/app/sign-up.tsx` keep existing navigation and cancellation handling, and now show an error if the helper throws unexpectedly. |
| Docs | This file. |

Unchanged: email/password auth, web app Google OAuth, password-recovery deep links (`creditcompass://auth/callback` for email links), API, contracts, database, migrations, RLS, domain.

### How the flow works

1. `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` and `EXPO_PUBLIC_SUPABASE_*` are read from the built-in app config.
2. `GoogleSignin.configure({ webClientId })` configures the native SDK with the **public Web client ID**.
3. `GoogleSignin.hasPlayServices()` ensures Google Play services is available on the device/emulator.
4. `GoogleSignin.signIn()` shows the native Google account picker (no Chrome Custom Tab, no `localhost` redirect) and returns a Google ID token (JWT).
5. `supabase.auth.signInWithIdToken({ provider: 'google', token: idToken })` verifies the ID token with Google and creates the Supabase session, which is stored via the existing `expo-secure-store` adapter.

The public library version is built on the **legacy Android Google Sign-In SDK**. Google has deprecated that SDK, though it remains available in Google Play services for now; revisit this choice if it is removed or if the paid Credential Manager-based package becomes necessary.

## Founder-managed setup (required before testing)

Never put a Google client secret, Supabase service-role key, or other secret in `apps/mobile/.env*` or any `EXPO_PUBLIC_*` variable.

### 1. Google Cloud project and OAuth clients

In Google Cloud Console → APIs & Services → Credentials, in the same project used for your web OAuth setup:

1. **Configure the OAuth consent screen** (if not already done) with the app name, support email and test users as needed while in testing mode.
2. **Create or update an Android OAuth 2.0 client ID** (credential type **Android**):
   - Package name: `com.creditcompass.app`
   - SHA-1 certificate fingerprint: the fingerprint of the certificate that actually signs the APK you are testing.
   - For this workspace's local debug APK, Gradle signs with `apps/mobile/android/app/debug.keystore`, **not** with `%USERPROFILE%\.android\debug.keystore`. Registering the global debug keystore fingerprint is a common cause of error `10`. Read the fingerprint from the built/installed APK (authoritative):
     ```powershell
     $apk = "apps\mobile\android\app\build\outputs\apk\debug\app-debug.apk"
     & "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --print-certs $apk
     ```
     Or from the keystore Gradle uses:
     ```powershell
     keytool -list -v -keystore "apps\mobile\android\app\debug.keystore" -alias androiddebugkey -storepass android -keypass android
     ```
   - For the local debug APK built in this workspace (signed with `apps/mobile/android/app/debug.keystore`), package `com.creditcompass.app` and SHA-1:
     `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`
     (`5E8F16062EA3CD2C4A0D547876BAA6F38CABF625`). Re-run `apksigner` if the APK was rebuilt with another keystore or signing config.
   - For a release/EAS build, get the SHA-1 from the signing keystore/EAS credentials (`eas credentials` → Android → SHA-1) and create a second Android OAuth client ID for that package + SHA-1 if it differs.
   - The Play Store app signing key (if Play App Signing is used) also needs its SHA-1 registered when releasing.
3. **Use your existing Web OAuth client ID** (credential type **Web application**, `*.apps.googleusercontent.com`):
   - It must belong to the **same Google Cloud project** as the Android OAuth client above. Do not put the Android client ID into `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`; the Web client ID is what Google puts in the ID token audience and what Supabase verifies.
   - Its authorized redirect URI for the web flow is still Supabase's callback: `https://<project-ref>.supabase.co/auth/v1/callback`.
   - Its **client secret stays only in Supabase** (web OAuth provider config). It is never placed in the mobile app.
   - Copy the Web client ID into `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`.
4. If Google Cloud shows a warning that the Android client has no matching SHA-1, double-check the keystore and package name; otherwise the native SDK returns error `10` / `DEVELOPER_ERROR` (see troubleshooting below).

### 2. Supabase Auth provider

In Supabase Dashboard → Authentication → Providers → Google:

1. Enable Google and confirm the **Web Client ID** and **Web Client Secret** match the Google Cloud Web client.
2. Add the Android client ID(s) you created for `com.creditcompass.app` (debug and release SHA-1) if the dashboard field for additional/authorized client IDs is available. Supabase validates the ID token's audience against the configured client IDs.
3. **Nonce setting:** this implementation does not send a custom nonce (`GoogleSignin.signIn()` without a nonce). If Supabase rejects the ID token because a nonce is required, enable **"Skip nonce checks"** for the Google provider (Supabase Dashboard → Authentication → Providers → Google → nonce verification setting) or update the code to generate/pass a nonce in a future approved change. Do not claim sign-in works until this is tested against your Supabase project.
4. Native ID-token sign-in does **not** use a redirect URL. Keep the existing URL Configuration (`creditcompass://auth/callback`, deployed web origin) for web OAuth and email/password recovery links.

### 3. App environment variables

Add the public Web client ID to the relevant env file/profile (for example `apps/mobile/.env`, or EAS environment variables for each profile):

```dotenv
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=1234567890-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx.apps.googleusercontent.com
```

Keep the existing `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`.

`EXPO_PUBLIC_*` values are inlined at bundle time; **rebuild** after changing them. Do not commit `.env` files.

### 4. Device/emulator requirements

- Google Play services must be installed and up to date. Use an emulator image with Google Play Store (the local AVD `Pixel_8` uses `google_apis_playstore`), not a bare AOSP image.
- Sign in to a Google account in the emulator/device under Android Settings → Google (or add one when prompted by the account picker).
- Use an installed development/preview build or local APK. **Expo Go cannot load this native module**; the app shows a clear message instead.
- On Windows with this repository under the long `M:\Durvesh Developments\...` path, local native builds need the Android SDK CMake `3.31.6` (bundles ninja 1.12.1, which supports long paths) instead of SDK CMake `3.22.1` / ninja `1.10.2`. The generated `android/` directory is gitignored; the workaround is local-only:
  - `node_modules/.pnpm/expo-modules-core@2.5.0/node_modules/expo-modules-core/android/build.gradle` and the active `react-native-screens` `android/build.gradle` under `node_modules/.pnpm`: add `version "3.31.6"` inside `externalNativeBuild { cmake { ... path "CMakeLists.txt" } }`.
  - Delete stale `.cxx` directories under those modules before rebuilding. These `node_modules` edits are lost on `pnpm install`; they are a local Windows workaround, not a tracked change.
  - The generated `:app` module also runs autolinked codegen CMake (`:app:buildCMakeDebug[abi]`) and needs `externalNativeBuild { cmake { version "3.31.6" } }` inside the `android { ... }` block of `apps/mobile/android/app/build.gradle`, followed by deleting `apps/mobile/android/app/.cxx`. Without it, `arm64-v8a` fails with `ninja: error: Stat(...safeareacontextJSI-generated.cpp.o): Filename longer than 260 characters`. Both `apps/mobile/android/**` and `node_modules` changes are local-only and must be reapplied after a fresh prebuild/reinstall.
- Make sure `ANDROID_HOME`/`ANDROID_SDK_ROOT` points to the Android SDK and JDK 21 is available.

## Local build and test commands

Regenerate native projects after changing `app.json` (the config plugin runs during prebuild):

```powershell
cd "M:\Durvesh Developments\CreditCompass\creditcompass"
pnpm.cmd --dir apps/mobile exec expo prebuild --platform android
```

(If `pnpm` resolves to a silent PowerShell shim on your machine, call `pnpm.cmd` explicitly.)

Then reapply the CMake `3.31.6` local workaround above and build/install. For the emulator ABI only:

```powershell
cd apps\mobile\android
.\gradlew.bat :app:assembleDebug -PreactNativeArchitectures=x86_64 --console=plain
adb install -r app\build\outputs\apk\debug\app-debug.apk
```

Debug builds load JavaScript from Metro (`pnpm.cmd --dir apps/mobile exec expo start`); release builds embed JavaScript:

```powershell
cd apps\mobile\android
.\gradlew.bat :app:assembleRelease -PreactNativeArchitectures=x86_64 --console=plain
```

Release notes:
- `apps/mobile/src/lib/api.ts` rejects a missing or non-HTTPS `EXPO_PUBLIC_API_BASE_URL` in release; use an HTTPS API origin (or a debug build with `http://10.0.2.2:4000` for local testing).
- A local release build is signed with the debug keystore unless you configure a release keystore; it is not Play Store-ready.
- Do not use EAS cloud builds for this local APK workflow.

Read `apps/mobile/app.json` plugin note below before any iOS work.

## Manual verification checklist (after setup)

Run these on a rebuilt APK with a real Google account and Supabase project:

- [ ] `pnpm.cmd --dir apps/mobile run typecheck` passes.
- [ ] `expo config --type public` resolves the config plugin without error.
- [ ] Debug/release build succeeds and installs on an emulator/device with Google Play services.
- [ ] Without `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, tapping **Continue with Google** shows the honest "not configured" message and no browser opens.
- [ ] In Expo Go, tapping **Continue with Google** shows the "not available in Expo Go" message and no crash.
- [ ] With the Web client ID and matching Android OAuth client (package + SHA-1), tapping **Continue with Google** opens the **native Google account picker** (not Chrome/Custom Tabs, not a `localhost` page).
- [ ] Cancelling the picker shows no error alert (loading stops and the user can retry).
- [ ] Selecting an account completes Supabase sign-in, navigates to `/`, and subsequent authenticated API calls succeed.
- [ ] Signing out and signing in again picks the intended account; a fresh account creates a Supabase user.
- [ ] Intentional misconfiguration (wrong SHA-1 or wrong Web client ID) produces a clear error message rather than a silent failure; fix config and confirm recovery.
- [ ] `git status` shows only intended tracked files; no `.env`, keystore, or secret is staged.

If the account picker opens but Supabase rejects the token, check: Web client ID matches `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, Android client IDs are listed in Supabase/the token audience matches, the Google provider is enabled, and the nonce setting matches this no-nonce implementation.

### Troubleshooting: `Google sign-in failed (10)` after choosing a Google account

Status `10` is `DEVELOPER_ERROR` from Google Play services. The account picker can open and then fail when the token is requested; this happens **before** Supabase receives anything. Confirm with logcat:

```powershell
adb logcat -d | Select-String "not registered to use OAuth2.0"
```

If that message appears, Google Play services rejected the app's package name / signing SHA-1 combination:

1. In Google Cloud Console → APIs & Services → Credentials, open the **Android** OAuth 2.0 client (create one if missing). Set package name `com.creditcompass.app` and the SHA-1 printed by `apksigner` for the **installed** APK. For the current local debug APK that is `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25` (from `apps/mobile/android/app/debug.keystore`). The global `%USERPROFILE%\.android\debug.keystore` is a different key and is not used by this project's Gradle debug build.
2. Confirm `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` is the **Web application** client ID from the **same Google Cloud project**, not the Android client ID. No app rebuild is needed after only changing Google Cloud OAuth clients; retry after a few minutes for propagation. If you changed `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `.env`, restart Metro (and rebuild for a release/embedded bundle) because `EXPO_PUBLIC_*` values are inlined at bundle time.
3. If you switch signing keys (release/EAS/Play App Signing), register an additional Android OAuth client for that SHA-1.

## Honest verification limits

- Verified in this change:
  - `pnpm.cmd --dir apps/mobile run typecheck` (exit 0).
  - `pnpm.cmd --dir apps/mobile exec expo config --type public` resolves the `@react-native-google-signin/google-signin` plugin and `iosUrlScheme` (exit 0).
  - `pnpm.cmd --dir apps/mobile exec expo prebuild --platform android --clean --no-install` (exit 0).
  - `.\gradlew.bat :app:assembleDebug -PreactNativeArchitectures=x86_64` (BUILD SUCCESSFUL), including `:react-native-google-signin_google-signin` Kotlin/Java compilation and autolinking (`RNGoogleSignInCGen`).
  - `.\gradlew.bat app:assembleDebug -x lint -x test --configure-on-demand --build-cache -PreactNativeDevServerPort=8081 "-PreactNativeArchitectures=x86_64,arm64-v8a"` (the exact Gradle command `expo run:android` uses) → BUILD SUCCESSFUL after pinning CMake `3.31.6` for `:app`, `expo-modules-core`, and `react-native-screens`.
- Runtime smoke check on the local `Pixel_8` emulator (`google_apis_playstore`, `emulator-5554`, Google Play services present): the rebuilt `app-debug.apk` installed and launched with Metro; the landing screen rendered, navigating to Sign In succeeded, and tapping **Continue with Google** showed the honest "Google sign-in is not configured. Set EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID..." message (no `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` was set in the local `.env`). This confirms the native module is linked and the JS flow reaches the helper; it does **not** exercise the Google account picker or Supabase token exchange.
- Not yet passing: a real Google account round-trip. On 2026-12-24 the installed local debug APK (`app-debug.apk`, signed with `apps/mobile/android/app/debug.keystore`, SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`) opened the native Google account picker, but after choosing an account returned `Google sign-in failed (10)`. Logcat showed Google Play services: "This android application is not registered to use OAuth2.0, please confirm the package name and SHA-1 certificate fingerprint match what you registered in Google Developer Console." The founder-managed Google Cloud Android OAuth client must be corrected as described in the troubleshooting section; Supabase ID-token verification, nonce behavior, Play Store signing, EAS builds, and production deployment remain unverified.
- Until the founder completes Google Cloud/Supabase setup and the manual checklist passes on a rebuilt binary with `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, native Google Sign-In must not be described as working or production-ready.

## iOS note

The config plugin requires an `iosUrlScheme` when not using Firebase. `apps/mobile/app.json` currently carries a clearly named placeholder:

```json
"iosUrlScheme": "com.googleusercontent.apps.replace-before-ios-build"
```

This only writes an iOS URL scheme and has no effect on Android builds, but **replace it with the real reversed iOS OAuth client ID (from the iOS OAuth client's `REVERSED_CLIENT_ID`) before any iOS build**, or remove the plugin entry if iOS is not targeted. Native Google Sign-In is currently scoped to Android only.
