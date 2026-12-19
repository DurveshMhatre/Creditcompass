# Web Screen Inventory — CreditCompass (32/32 Screens)

Source export (read-only): `design/web/` (exact count verified: **32** distinct screens — note `07` is not present in the Stitch web export; 5 onboarding screens use unnumbered folder names).

Classification legend: **A** Internal real · **B** User-provided · **C** Educational/illustrative · **D** External integration-dependent.

| # | Folder / Stitch Ref | Screen Name | Class | Auth | Key Purpose & Interactions | API / DB Path | Android Parity / Notes |
| :- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | `01._landing_page` | Landing Page | **A + C** | Public | Marketing entry, value prop, CTAs to Sign Up / Features. **Fix required**: `+14 pts` illustrative example must be explicitly labelled *Illustrative example, not guaranteed*. Replace `$` with `₹`. | Static SSR (Next.js) | Web-only marketing |
| 02 | `02._features` | Features | **A + C** | Public | Feature showcase with honest bureau boundary & India `300–900` range. | Static SSR | Web-only marketing |
| 03 | `03._how_it_works` | How It Works | **A + C** | Public | Step-by-step walkthrough (no bureau pull implied). | Static SSR | Web-only marketing |
| 04 | `04._sign_in` | Sign In | **D + A** | Public | Email/password login via Supabase Auth; HTTP-only/SameSite cookie session. | Supabase Auth + `GET /api/v1/me` | Matches Android `03` |
| 05 | `05._registration` | Registration | **D + A** | Public | Sign up with India defaults (`IN`, `INR`, `Asia/Kolkata`). | Supabase Auth + `POST /api/v1/profile/bootstrap` | Matches Android `04` |
| 06 | `06._forgot_password` | Forgot Password | **D** | Public | Password reset request (generic non-enumerating confirmation). | Supabase Auth | Matches Android `05` |
| 07 | `onboarding_introduction` | Onboarding Introduction | **A** | Required | Step 1/5: privacy & no-bureau-pull overview. | `PATCH /api/v1/onboarding` | Matches Android `06` |
| 08 | `onboarding_financial_goals` | Onboarding Financial Goals | **B** | Required | Step 2/5: multi-select credit goals. | `PUT /api/v1/onboarding/goals` | Matches Android `07` |
| 09 | `onboarding_credit_profile` | Onboarding Credit Profile | **B** | Required | Step 3/5: optional `user_provided` score (`300–900`) & INR income. | `PUT /api/v1/onboarding/profile` | Matches Android `08` |
| 10 | `onboarding_review` | Onboarding Review | **A + B** | Required | Step 4/5: review & edit selections before finishing. | Reads onboarding state | **Web-only extra step** (parity note below) |
| 11 | `onboarding_completion` | Onboarding Completion | **A** | Required | Step 5/5: confirm setup and launch dashboard. | `PATCH /api/v1/onboarding/complete` | Matches Android `09` |
| 12 | `08._overview_dashboard` | Overview Dashboard | **A + B + C** | Required | Score gauge (`300–900` + source chip), INR metrics, actions, reminders, sidebar nav. | `GET /api/v1/dashboard` | Matches Android `10` |
| 13 | `09._credit_health_details` | Credit Health Details | **A + B + C** | Required | Factor breakdown calculated from user-entered accounts (`app_calculated`). | `GET /api/v1/credit-health` | Matches Android `11` |
| 14 | `10._credit_score_history` | Credit Score History | **B + C** | Required | `300–900` chart (`DD/MM/YYYY` IST), source chips, add/delete entries. | `GET/POST/DELETE /api/v1/credit-scores` | Matches Android `12` |
| 15 | `11._credit_accounts` | Credit Accounts | **B** | Required | Table/card list of user-maintained accounts, INR balances, filters. | `GET /api/v1/accounts` | Matches Android `13` |
| 16 | `12._add_credit_account` | Add Credit Account | **B** | Required | Form for card/loan (no full card numbers/CVVs). | `POST /api/v1/accounts` (`Idempotency-Key`) | Matches Android `14` |
| 17 | `13._credit_account_details` | Credit Account Details | **B** | Required | View/edit/delete account with optimistic locking (`version`, `409`). | `GET/PATCH/DELETE /api/v1/accounts/:id` | Matches Android `15` |
| 18 | `14._recommendations` | Recommendations | **A + C** | Required | Rule-based tips with **Illustrative impact** labels. | `GET /api/v1/recommendations` | Matches Android `16` |
| 19 | `15._recommendation_details` | Recommendation Details | **A + C** | Required | Rationale, steps, Start Action CTA. | `GET /api/v1/recommendations/:id`, `POST /api/v1/actions` | Matches Android `17` |
| 20 | `16._action_tracker` | Action Tracker | **A + B** | Required | Manage active/completed/custom credit-health actions. | `GET/POST/PATCH/DELETE /api/v1/actions` | Matches Android `18` |
| 21 | `17._credit_report` | Credit Report | **B + C** *(future **D**)* | Required | User-managed report workspace + clearly labelled sample report view. **Never claims official bureau fetch.** | `GET/POST /api/v1/report-entries` | Matches Android `19` |
| 22 | `18._report_issue_tracker` | Report Issue Tracker | **B + A** *(future **D**)* | Required | Tracks user-logged discrepancies, notes, evidence refs, status (internal only — not submitted to bureaus). | `GET/POST/PATCH/DELETE /api/v1/report-issues` | Matches Android `20` |
| 23 | `19._reminders` | Reminders | **A + B** | Required | Upcoming/completed reminders (`DD/MM/YYYY` IST). | `GET/PATCH/DELETE /api/v1/reminders` | Matches Android `21` |
| 24 | `20._create_reminder` | Create Reminder | **A + B** | Required | Create/edit payment or check-in reminder. | `POST /api/v1/reminders` | Matches Android `22` |
| 25 | `21._ai_credit_coach` | AI Credit Coach | **C + D** | Required | Combined coach home + chat UI; future server-side LLM with prompt-injection & RLS isolation boundaries. | Future `POST /api/v1/coach/messages` | Combines Android `24` + `25` |
| 26 | `22._credit_academy` | Credit Academy | **C + A** | Required/Public | Searchable CMS-backed educational articles. | `GET /api/v1/academy/articles` | Matches Android `26` |
| 27 | `23._article_details` | Article Details | **C + A** | Required/Public | Article reader + bookmarks (safe markdown, no raw HTML). | `GET /api/v1/academy/articles/:slug` | Matches Android `27` |
| 28 | `24._notifications` | Notifications | **A** *(push **D** later)* | Required | In-app notification inbox, mark-read actions. | `GET/PATCH/POST /api/v1/notifications/*` | Matches Android `23` |
| 29 | `25._user_profile` | User Profile | **A + B** | Required | Name, email read-only, `+91` phone, India defaults, sign out. | `GET/PATCH /api/v1/profile` | Matches Android `28` |
| 30 | `26._settings` | Settings | **A** | Required | Region/currency display, privacy, notification prefs, delete account. | `GET/PATCH /api/v1/settings` | Combines Android `29` + `30` |
| 31 | `27._help_and_support` | Help and Support | **A + C** | Required | FAQ accordions, support info, official bureau contact guidance. | `GET /api/v1/support/faqs` | Matches Android `31` |
| 32 | `28._empty_loading_and_error_states` | Empty, Loading & Error States | **A** | Shared UI | Reusable Web state library (loading skeletons, empty CTAs, error retry with requestId). | Driven by `@creditcompass/api-client` | Combines Android `32`, `33`, `34` (+ success toasts from `35`) |

## Key Web vs Android Structural Differences
1. **Marketing pages**: Web has `01._landing_page`, `02._features`, `03._how_it_works`; Android starts with `01._splash_screen` and `02._welcome_screen`.
2. **Onboarding step count**: Web has an extra `onboarding_review` step (5 steps) vs Android (4 steps).
3. **AI Coach**: Web combines home + chat (`21._ai_credit_coach`); Android splits them (`24._ai_coach_home` + `25._ai_chat`).
4. **Settings / Notification Prefs**: Web combines them (`26._settings`); Android splits them (`29._settings` + `30._notification_preferences`).
5. **State showcases**: Web groups empty/loading/error (`28`); Android has 4 separate screens (`32`–`35`).
6. **Numbering gap**: Web export jumps from `06._forgot_password` to `08._overview_dashboard` (because onboarding screens are unnumbered).
