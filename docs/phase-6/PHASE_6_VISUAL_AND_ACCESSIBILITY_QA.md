# Phase 6 Visual and Accessibility QA

## Verification status

- **TypeScript:** `pnpm --dir apps/mobile typecheck` exited `0` with no output.
- **Android export:** `pnpm --dir apps/mobile exec expo export --platform android --output-dir <temp>` commands were run twice against temp directories outside the repo and both exited `0` with no output. The second run used `--clear`.
- **Device/emulator QA:** Android emulator `emulator-5554` was attached and booted. Visual smoke checks were performed for `/welcome`, `/sign-in`, `/sign-up`, `/ui-states`, and deliberate invalid-route `/+not-found` behavior. `/ui-states` rendered all four Stitch 32 empty-state variants. Interactive signed-in/API and full 35-screen visual verification require a verified session/API environment and development build for remote push.
- **No production data or hosted services:** No production database, hosted migration, deployment, or EAS action was used.

## Required visual checks (to complete on Android emulator/device)

For 320–430 px portrait widths and Android keyboard states:

1. Splash, Welcome, Sign In, Sign Up, Forgot/Reset Password.
2. Onboarding Intro, Goals, Profile, Completion and legacy `/onboarding` coordinator fallback.
3. Dashboard greeting/date/avatar, score hero, 2×2 metrics, recommendation, reminders, activity, article card, bottom tabs.
4. Health, health assessment, score history, accounts, add/detail account, recommendations/detail, actions.
5. Report overview, report issue CRUD, reminders/create reminder, notifications/preferences.
6. Coach home/chat, Academy/article, Profile, Settings, Help, `/ui-states` and Not Found/ErrorBoundary.
7. Safe areas, bottom tab height, keyboard overlap, back navigation, scroll/pull refresh, long text, and 44 px touch targets.

## Accessibility checklist

- All shared icon-only actions have labels or are decorative.
- Progress bars, radios, switches, tabs, links, alerts, and headers use React Native accessibility roles/state where supported.
- Loading and empty/error states expose visible text and, where appropriate, `progressbar`/`alert`/live-region semantics.
- Password visibility controls preserve accessible Show/Hide labels.
- Notification and chat destructive/read actions are labeled with intent and busy/disabled state.
- Bottom-tab active state is represented through `selected` accessibility state.
- Long profile names, article titles, reminder labels, and notification bodies should be checked for truncation and text scaling.

## Honest-data and localization checks

- Every numeric 300–900 score entry in UI must display its source or an explicit “self-reported/illustrative/not an official bureau score” label.
- Money is represented by existing integer-paise/domain format helpers and rendered with INR/en-IN formatting.
- Asia/Kolkata is used for dashboard greeting and date helpers; UTC timestamps are not shown as raw UTC API values in the dashboard.
- No official bureau score or real report sample is fabricated.
- CreditCompass is clearly educational and not a bureau.
- Settings does not fake persistence for unsupported biometric, export, or connected-service controls.
- Account deletion is unavailable/purposefully disabled until the approved identity-removal process is active.

## Environment blockers

- Remote Expo Go push: `expo-notifications` remote push is unavailable in Expo Go SDK 53; a development/standalone build is required for remote Android push verification.
- Full authenticated/API interactions: visual route smoke passes are complete, but signed-in API mutations and all 35 interactive state transitions depend on a verified session plus reachable local/approved API environment.
- No hosted EAS build was run; no EAS action is approved.
