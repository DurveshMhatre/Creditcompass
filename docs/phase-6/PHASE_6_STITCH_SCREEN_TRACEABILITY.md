# Phase 6 Stitch Screen Traceability

## Status legend

- **Implemented:** Stitch route/file exists and uses the shared Stitch component system.
- **Embedded/catalog:** State components are shared and included in `/ui-states` for QA.
- **Legacy reskinned:** Existing API behavior is retained while presentation is reconciled to Stitch.
- **Environment-limited:** Implementation verified statically/exported; visual emulator/device confirmation unavailable because no Android device/emulator is attached.

| Stitch | Screen/state | Route | Implementation | Status |
|---|---|---|---|---|
| 01 | Splash | `/` | `apps/mobile/app/index.tsx` | Implemented; session gate preserved |
| 02 | Welcome | `/welcome` | `apps/mobile/app/welcome.tsx` | Implemented; explicit illustrative preview |
| 03 | Sign In | `/sign-in` | `apps/mobile/app/sign-in.tsx` | Implemented; Supabase + Google OAuth preserved |
| 04 | Sign Up | `/sign-up` | `apps/mobile/app/sign-up.tsx` | Implemented; validation + OAuth preserved |
| 05 | Forgot Password | `/forgot-password` | `apps/mobile/app/forgot-password.tsx` | Implemented |
| 06 | Onboarding Introduction | `/onboarding-intro` | `apps/mobile/app/onboarding-intro.tsx` | Implemented |
| 07 | Financial Goals | `/onboarding-goals` | `apps/mobile/app/onboarding-goals.tsx` | Implemented; existing goal API preserved |
| 08 | Credit Profile | `/onboarding-profile` | `apps/mobile/app/onboarding-profile.tsx` | Implemented; first two answers UI-only; third persists existing situation |
| 09 | Onboarding Completion | `/onboarding-complete` | `apps/mobile/app/onboarding-complete.tsx` | Implemented |
| Legacy coordinator | Onboarding compatibility | `/onboarding` | `apps/mobile/app/onboarding.tsx` | Implemented |
| 10 | Home Dashboard | `/dashboard` | `apps/mobile/app/dashboard.tsx` | Implemented; Stitch composition + existing APIs |
| 11 | Credit Health | `/health` | `apps/mobile/app/health.tsx` | Implemented; existing health API preserved |
| 12 | Score History | `/scores` | `apps/mobile/app/scores.tsx` | Implemented; R13 self-reported/illustrative labels preserved |
| 13 | Credit Accounts | `/accounts` | `apps/mobile/app/accounts.tsx` | Implemented; account/utilisation APIs preserved |
| 14 | Add Account | `/add-account` | `apps/mobile/app/add-account.tsx` | Implemented; integer paise parsing preserved |
| 15 | Account Details | `/account-details` | `apps/mobile/app/account-details.tsx` | Implemented; optimistic version handling preserved |
| 16 | Recommendations | `/recommendations` | `apps/mobile/app/recommendations.tsx` | Implemented |
| 17 | Recommendation Details | `/recommendation-details` | `apps/mobile/app/recommendation-details.tsx` | Implemented |
| 18 | Action Tracker | `/actions` | `apps/mobile/app/actions.tsx` | Implemented; tabs + existing action mutations preserved |
| 19 | Credit Report | `/report` | `apps/mobile/app/report.tsx` | Implemented; no bureau fetch |
| 20 | Report Issue Tracker | `/report-issues` | `apps/mobile/app/report-issues.tsx` | Implemented; issue list/create/update/delete moved here |
| 21 | Reminders | `/reminders` | `apps/mobile/app/reminders.tsx` | Implemented |
| 22 | Create Reminder | `/create-reminder` | `apps/mobile/app/create-reminder.tsx` | Implemented; integer paise preserved |
| 23 | Notifications | `/notifications` | `apps/mobile/app/notifications.tsx` | Implemented; list/read/push-safe routing preserved |
| 24 | AI Coach Home | `/coach` | `apps/mobile/app/coach.tsx` | Implemented; availability, consent, conversations, plans preserved |
| 25 | AI Chat | `/coach-chat` | `apps/mobile/app/coach-chat.tsx`, `apps/mobile/src/features/coach/CoachChat.tsx` | Implemented; chat, send, feedback, markdown preserved |
| 26 | Credit Academy | `/academy` | `apps/mobile/app/academy.tsx` | Implemented |
| 27 | Article Details | `/article-details` | `apps/mobile/app/article-details.tsx` | Implemented |
| 28 | Profile | `/profile` | `apps/mobile/app/profile.tsx` | Implemented; profile bootstrap/update + version handling preserved |
| 29 | Settings | `/settings` | `apps/mobile/app/settings.tsx` | Implemented; unsupported controls explicitly disabled/unavailable |
| 30 | Notification Preferences | `/notification-preferences` | `apps/mobile/app/notification-preferences.tsx`, `apps/mobile/src/features/notifications/NotificationPreferencesPanel.tsx` | Implemented; existing preference/push APIs preserved |
| 31 | Help & Support | `/help` | `apps/mobile/app/help.tsx` | Implemented; no fabricated support channel/vendor |
| 32 | Empty States | `/ui-states` + embedded | `apps/mobile/src/components/stitch/States.tsx`, `apps/mobile/app/ui-states.tsx` | Implemented/cataloged |
| 33 | Loading States | `/ui-states` + embedded | `apps/mobile/src/components/stitch/States.tsx`, `apps/mobile/app/ui-states.tsx` | Implemented/cataloged |
| 34 | Error States | `/ui-states`, embedded, `+not-found` | `States.tsx`, `ui-states.tsx`, `+not-found.tsx`, `_layout.tsx` | Implemented/cataloged |
| 35 | Success States | `/ui-states` + embedded | `States.tsx`, `ui-states.tsx` | Implemented/cataloged |

## Shared design system

- Palette/spacing/radii/layout: `apps/mobile/src/theme/stitch.ts`
- Font loader: `apps/mobile/src/theme/useStitchFonts.ts`
- Format helpers (INR/Kolkata/relative time): `apps/mobile/src/lib/stitch-format.ts`
- Shared primitives: `apps/mobile/src/components/stitch/*`
- Safe Markdown: `apps/mobile/src/components/MarkdownText.tsx`
