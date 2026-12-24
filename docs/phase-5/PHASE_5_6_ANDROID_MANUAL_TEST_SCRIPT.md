# Phase 5.6 — Android Manual Test Script

**Status:** Script prepared for an Android emulator/physical device. **Not executed:** this environment has no emulator/device attached, no EAS project/signing credentials, and no approved native preview build. The Expo Android JS export was verified separately, but that is not an installable signed APK/AAB.

**App identity:** package `com.creditcompass.app`, display name `CreditCompass`, version `0.1.0`, Android `versionCode` `1`, scheme `creditcompass`, portrait light theme. EAS profiles exist for `development`, `preview`, and `production`; the EAS project ID and signing credentials remain founder-managed.

## Preconditions

- Use an **isolated staging/test** Supabase project and a synthetic test account only. Never use production credentials or real user data.
- Build/install a preview APK through a founder-approved EAS project, or run a local development build on an emulator/device. Do not paste credentials, tokens, or `.env` contents into evidence.
- Configure only public `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_SUPABASE_URL`, and `EXPO_PUBLIC_SUPABASE_ANON_KEY` values for the test environment. Keep notification email/push providers disabled unless separately approved.
- Record device model, Android version, build identifier, API/Web environment, test account synthetic ID alias (not email/password), and timestamp in IST.

## Required journeys

### 1. Fresh install

1. Uninstall any existing CreditCompass install or clear app data.
2. Install the test APK and launch from the Android launcher.
3. Verify launcher icon, adaptive icon, and splash screen render from the supplied brand assets without distortion or crash.
4. Verify first launch reaches onboarding or sign-in as designed; no sensitive values appear in logcat or UI error messages.
5. Complete or skip onboarding using synthetic data only; verify persistence after navigating away.
6. **Evidence to record:** launch result, any crash/logcat error category (no secrets), screenshots if permitted, onboarding/sign-in outcome.

### 2. Existing session

1. Sign in with the synthetic test account on the isolated project.
2. Verify dashboard loads and API calls succeed.
3. Force-stop the app, then reopen it.
4. Verify the session is restored securely (no re-login required unless token expired) and no token is logged.
5. Navigate to Scores, Accounts, Reminders, Notifications, AI Coach, and Action Tracker; verify each reads expected data or a clear empty/degraded state.

### 3. Expired or revoked session

1. In the isolated Supabase test project, revoke the synthetic user's sessions or wait for the test access token to expire.
2. Return to the app and trigger an authenticated API request (for example open or refresh Accounts/Scores).
3. Verify HTTP 401 handling signs the user out, clears local session state, and routes to sign-in without showing raw backend errors, SQL, stack traces, or tokens.
4. Verify SecureStore is used for session storage and the app does not silently fall back to unencrypted storage if SecureStore is unavailable.

### 4. Offline and poor network

1. Enable airplane mode, then launch or refresh dashboard and feature screens.
2. Verify explicit timeout/offline/degraded-state messaging and retry affordance; the app must not hang indefinitely, crash, or show raw exception text.
3. Restore network and retry; verify normal content returns.
4. Simulate poor network (emulator network throttling or device network constraint) and repeat a read journey.
5. If the AI provider keys are intentionally unset in the test API, verify AI Coach shows a clear degraded/unavailable state while non-AI features remain usable.

### 5. Background and resume

1. Start a multi-step flow (for example add or edit a score/action/reminder, or open AI Coach).
2. Send the app to background for at least 60 seconds, then resume.
3. Verify the screen state is coherent, no duplicate submissions occur, and auth is preserved or re-established safely if expired.
4. If push notifications are enabled for the test environment, trigger a synthetic reminder and verify tapping it opens only an allowlisted internal route.
5. Verify no reminder, prompt, account, or token data appears in unexpected system logs/notifications.

### 6. App restart

1. Fully kill the app and relaunch after performing writes with synthetic data.
2. Verify persisted session, reminders, notification preferences, Action Tracker state, and AI consent state reload from the isolated API.
3. Verify initial launch remains responsive and does not replay duplicate mutations or notifications.

## Cross-platform consistency checks

Compare Android results against the Web E2E plan for these product rules:

| Area | Check | Expected |
|---|---|---|
| INR formatting | Display a synthetic limit/balance/reminder amount | Integer paise source; Indian numbering and `₹`/INR display. No floating-point artifacts. |
| Credit score interpretation | View synthetic user-provided score `684` and boundaries `300`/`900` | 300–900 range enforced; source clearly labelled `user_provided`/User-Provided; never presented as an official bureau score. |
| Reminder state | Create/view synthetic due-date reminder | Due date, recurrence, status, and in-app notification behavior match Web; timezone display uses Asia/Kolkata where timestamps are shown. |
| Notification preferences | Toggle in-app/email/push and category preferences | Preferences persist across reload; push/email remain off unless configured; no real provider send unless approved. |
| AI consent | Open AI Coach without granting personalized consent | Educational/degraded use remains available; personalized context disabled by default; no prompt sent in this test. |
| Action Tracker | View/filter synthetic action and status history | Same status/category/priority semantics as Web; updates survive restart. |

## Accessibility observations during device pass

- Enable TalkBack and walk the sign-in, dashboard, score form, reminder form, and Action Tracker flows.
- Check focus order, labeled controls, error announcement, touch-target size, and color contrast.
- Record findings in `docs/phase-5/PHASE_5_6_ACCESSIBILITY_AUDIT.md`; do not fix product/UI defects without separate approved remediation.

## Evidence record template

| Field | Result |
|---|---|
| Date/time (Asia/Kolkata) | |
| Device / Android version | |
| APK/build identifier | |
| API/Web test environment | |
| Isolated Supabase project alias | |
| Fresh install | Pass / Fail / Blocked |
| Existing session | Pass / Fail / Blocked |
| Expired/revoked session | Pass / Fail / Blocked |
| Offline/poor network | Pass / Fail / Blocked |
| Background/resume | Pass / Fail / Blocked |
| App restart | Pass / Fail / Blocked |
| Cross-platform consistency checks | Pass / Fail / Blocked |
| Defects found (IDs/summaries, no secrets/PII) | |
| Tester and approver | |

## Current verification status

- `EXPO_NO_DOTENV=1 pnpm --filter @creditcompass/mobile exec expo config --type public`: exited 0; confirmed `CreditCompass`, version `0.1.0`, package `com.creditcompass.app`, `versionCode` 1, adaptive icon, splash image, and `creditcompass-reminders` notification channel.
- `EXPO_NO_DOTENV=1 pnpm --filter @creditcompass/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\cc-mobile-56-export`: passed; Hermes bundle emitted (`entry-f2635e8cabb84e5ff8e54d383f160b44.hbc`, 3.91 MB). This is a JS bundle export, not an APK/AAB.
- All manual device journeys above remain **blocked/unverified** until a device/emulator and approved preview build are available.
