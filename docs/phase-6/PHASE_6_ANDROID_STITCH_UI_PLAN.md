# Phase 6 — Android Stitch UI Redesign Plan

## Approval and scope

- **Phase:** `phase6-android-stitch-ui-redesign`
- **Approval record:** `.guardrails/approvals/phase6-android-stitch-ui-redesign.json`
- **Proposal hash:** `cbf90e82d9fdfd342ee7ffb0d65e1ec1a391c13d4a7d042e36ace6cd4d7b4b9d`
- **Approved at:** `2026-12-23T08:47:49.572Z` (expires `2026-12-23T12:47:49.572Z`)
- **Approved file scope:** the 70 files listed in `docs/plans/phase6-android-stitch-ui-redesign.json` — `apps/mobile` screens/shared UI/feature components/package metadata/lockfile, plus the four Phase 6 evidence docs.
- **Out of scope and untouched:** API, contracts, domain, design tokens, web app, database/RLS, Supabase migrations, EAS builds, commits/pushes, hosted deployments, new vendors or services, and reading `.env*` secret files.

The redesign replaces the legacy card-grid Android UI with a shared Stitch design system and implements all 35 reference screens/states (`stitch_creditpath_android_fintech_app`, folders `01`–`35`) while preserving existing product behavior.

## Design foundation

### Palette, typography, spacing

The shared tokens live in `apps/mobile/src/theme/stitch.ts` and mirror the Stitch palette:

- Primary action: `#142B4A` (`lightPrimary`) with `#FFFFFF` text.
- Teal secondary/accent: `#16A6A1` (`secondary`), `#006A66` (`tealText`), `#DDF5EF` (`accent`).
- Surfaces: `#F6F8FB` background/variant, `#FFFFFF` surface, `#E5EAF0` outline variant.
- Status: success `#159B70` / `#DDF5EF`, warning `#E8A23B` / `#FFEEDD`, danger `#DC6262` / `#FFEDEB`.
- Typography: Wix Madefor Display for display/headline styles (600/700), Instrument Sans for titles/body/labels (400/600), Source Code Pro for code/metadata (500). `useStitchFonts` loads Google Fonts through `expo-font` and falls back to system fonts if loading fails.
- Radii: 8/12/16/24/full px. Spacing: 4/8/12/16/24/28 px with 16 px page margin and 430 px reference max width adapted responsively to Android portrait widths.
- Layout: safe-area-aware scroll/static shell, optional bottom tab bar (Home, Health, Actions, Coach, Profile), keyboard avoidance, pull-to-refresh support, and 44 px minimum touch targets.

### Dependencies added (mobile only)

- `@expo-google-fonts/wix-madefor-display@0.4.2`
- `@expo-google-fonts/instrument-sans@0.4.2`
- `@expo-google-fonts/source-code-pro@0.4.2`
- `@expo/vector-icons@^14.1.0`
- `expo-font@~13.3.2`
- `react-native-svg@15.11.2`
- `expo-modules-autolinking@2.1.15` retained unchanged.

### Shared component library

`apps/mobile/src/components/stitch/` provides `Screen`, `Header`, `BottomTabBar`, `Button`, `IconButton`, `Card`, `TextField`, `PasswordField`, `GoogleSignInButton`, `Pill`, `ProgressBar`, `Sparkline`, `TrendLineChart`, `ScoreGauge`, `SegmentedControl`, `ListRow`, `SectionHeader`, `AuthLayout`, `EmptyState`, `LoadingState`, `ErrorState`, `SuccessState`, `InlineAlert`, `StitchText`, and `Icon`. `MarkdownText` retains safe markdown parsing/external-link filtering with Stitch typography.

`src/components/stitch/States.tsx` implements the Stitch 32–35 state families (empty, loading/skeleton, error, success) and is embedded across data screens and showcased in the QA-only `/ui-states` catalog.

## Route plan

- Splash remains `/` (`index.tsx`). It gates session restore/bootstrap and then routes:
  - signed-out → `/welcome`
  - signed-in onboarding complete → `/dashboard`
  - signed-in onboarding incomplete → `/onboarding` coordinator
- New `/welcome` is the signed-out Stitch welcome screen.
- Existing auth routes preserved: `/sign-in`, `/sign-up`, `/forgot-password`, `/reset-password`.
- New discrete onboarding steps: `/onboarding-intro`, `/onboarding-goals`, `/onboarding-profile`, `/onboarding-complete`.
  - `/onboarding` remains as a compatibility coordinator that routes to the correct step or dashboard based on API onboarding state.
- New routes added to `app/_layout.tsx` and the conservative notification route allowlist in `src/lib/api.ts`:
  `/welcome`, `/onboarding-intro`, `/onboarding-goals`, `/onboarding-profile`, `/onboarding-complete`, `/report-issues`, `/coach-chat`, `/settings`, `/notification-preferences`, `/help`, `/ui-states`.
- All previous routes remain valid and deep-linkable.

## Screen implementation map (35 Stitch references)

| Stitch | Screen | Route | Primary implementation |
| --- | --- | --- | --- |
| 01 | Splash | `/` | `app/index.tsx` |
| 02 | Welcome | `/welcome` | `app/welcome.tsx` |
| 03 | Sign In | `/sign-in` | `app/sign-in.tsx` |
| 04 | Sign Up | `/sign-up` | `app/sign-up.tsx` |
| 05 | Forgot Password | `/forgot-password` | `app/forgot-password.tsx` |
| 06 | Onboarding Introduction | `/onboarding-intro` | `app/onboarding-intro.tsx` |
| 07 | Financial Goals | `/onboarding-goals` | `app/onboarding-goals.tsx` |
| 08 | Credit Profile | `/onboarding-profile` | `app/onboarding-profile.tsx` |
| 09 | Onboarding Completion | `/onboarding-complete` | `app/onboarding-complete.tsx` |
| 10 | Home Dashboard | `/dashboard` | `app/dashboard.tsx` |
| 11 | Credit Health | `/health` | `app/health.tsx` |
| 12 | Score History | `/scores` | `app/scores.tsx` |
| 13 | Credit Accounts | `/accounts` | `app/accounts.tsx` |
| 14 | Add Account | `/add-account` | `app/add-account.tsx` |
| 15 | Account Details | `/account-details` | `app/account-details.tsx` |
| 16 | Recommendations | `/recommendations` | `app/recommendations.tsx` |
| 17 | Recommendation Details | `/recommendation-details` | `app/recommendation-details.tsx` |
| 18 | Action Tracker | `/actions` | `app/actions.tsx` |
| 19 | Credit Report | `/report` | `app/report.tsx` |
| 20 | Report Issue Tracker | `/report-issues` | `app/report-issues.tsx` |
| 21 | Reminders | `/reminders` | `app/reminders.tsx` |
| 22 | Create Reminder | `/create-reminder` | `app/create-reminder.tsx` |
| 23 | Notifications | `/notifications` | `app/notifications.tsx` |
| 24 | AI Coach Home | `/coach` | `app/coach.tsx` |
| 25 | AI Chat | `/coach-chat` | `app/coach-chat.tsx` + `src/features/coach/CoachChat.tsx` |
| 26 | Credit Academy | `/academy` | `app/academy.tsx` |
| 27 | Article Details | `/article-details` | `app/article-details.tsx` |
| 28 | Profile | `/profile` | `app/profile.tsx` |
| 29 | Settings | `/settings` | `app/settings.tsx` |
| 30 | Notification Preferences | `/notification-preferences` | `app/notification-preferences.tsx` + `src/features/notifications/NotificationPreferencesPanel.tsx` |
| 31 | Help & Support | `/help` | `app/help.tsx` |
| 32 | Empty States | embedded + `/ui-states` | `src/components/stitch/States.tsx` + `app/ui-states.tsx` |
| 33 | Loading States | embedded + `/ui-states` | `src/components/stitch/States.tsx` + `app/ui-states.tsx` |
| 34 | Error States | embedded + `/ui-states` + `/ +not-found` | `src/components/stitch/States.tsx` + `app/ui-states.tsx` + `app/+not-found.tsx` |
| 35 | Success States | embedded + `/ui-states` | `src/components/stitch/States.tsx` + `app/ui-states.tsx` |

## Behavior preservation contract

- No API contract/client/domain/backend/database changes. All existing API calls, request-sequencing guards, validation, loading/error/empty handling, expected-version optimistic concurrency, and navigation parameters are retained.
- Auth/session: Supabase session restore, SecureStore verification, 401 sign-out and redirect, Google PKCE OAuth, password recovery/reset redirect URLs, and sign-out remain unchanged.
- Notifications: foreground handler, response/deep-link allowlist routing, push permission rationale, registration/unregistration, and preference APIs remain unchanged; only routes and presentation are updated. Unsupported settings are clearly marked non-interactive and never fake persistence.
- Report issue tracker CRUD moves from `report.tsx` to `report-issues.tsx` without losing list/create/update/delete or version handling.
- AI Coach consent, availability, conversation, message, plan, and feedback flows move to `CoachChat.tsx` and `/coach-chat` without API/semantic changes; `/coach` remains the coach home.
- Onboarding Profile: first two answers are transient UI context only and never sent/persisted; the third maps to the existing `saveOnboardingSituation` `CreditSituation` value. No sensitive identifiers are requested.
- Report locations/account data are treated as illustrative samples where already labelled; no real bureau report is fetched.
- R13 labelling: all scores remain 300–900; any user-entered, self-reported, or illustrative value is explicitly labelled as such, and the app never fabricates an official bureau score. Copy states that CreditPath is educational and not a credit bureau.
- Locale remains INR, `en-IN`, `Asia/Kolkata`, with integer paise through `@creditcompass/domain` helpers.

## Verification plan

1. `pnpm --dir apps/mobile typecheck` (also the mobile `lint` script) — zero errors.
2. Local Expo Android export/bundle to a temporary directory outside the repository to confirm fonts/icons/SVG/assets and route imports bundle cleanly.
3. Android emulator/device visual and accessibility QA for the Stitch screens and the `/ui-states` catalog; record any environment-limited items honestly.
4. Static preservation checks confirming no out-of-scope file changes and no regression of auth/notification/deep-link/safety behavior.
5. Complete traceability, visual/accessibility QA, and implementation report docs under `docs/phase-6/`.
