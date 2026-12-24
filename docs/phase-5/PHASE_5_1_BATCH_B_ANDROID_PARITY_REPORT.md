# CreditCompass — Phase 5.1 Batch B: Android Remaining Parity Report

**Project:** CreditCompass  
**Repository:** `M:\Durvesh Developments\CreditCompass\creditcompass`  
**Branch:** `main`  
**Report date:** 21 December 2026  
**Current HEAD:** `d745d23f37d52dbeefa71cbef47bdcb24804fdca`  
**Guardrails approval:** `phase5-1b-android-remaining-parity` (approved `2026-12-21T07:15:02.243Z`, expires `2026-12-21T11:15:02.243Z`)  
**Proposal SHA-256 verified:** `3229796c233bd1b0409787a0badab17b9e6efb5eff12f2ef2e8164f5ea672acd` (matches approval file)

**Overall Batch B status:** **Implemented and verified at code, mobile/workspace typecheck and lint, unit-test, Android Metro export, and Android emulator read-only UI/runtime level.** Every remaining Android parity gap listed in the approved Batch B scope has been implemented using existing APIs only. **Authenticated mutating journeys (toggling notification preferences, marking notifications/articles read, bookmarking, creating/editing/deleting records, archive/restore, snapshots, sample-data add/reset, profile save, 401 sign-out) remain not runtime-verified** because they were deliberately not executed against the founder's live production account/database and no isolated staging API/test account was available. See Sections D, E, and F.

One unrelated workspace observation: `corepack pnpm build` failed in `@creditcompass/web` with Next.js `Invariant: no direct app page entry found for /_not-found`. Batch B changed no web files; `@creditcompass/mobile` build (`tsc -p tsconfig.json --noEmit`) and web lint/typecheck passed. This is recorded honestly in Section D.2.

---

## A. Scope & Approval Compliance

Batch B was implemented strictly within the 22 files listed in the approved proposal:

- Mobile screens (19): `academy.tsx`, `account-details.tsx`, `accounts.tsx`, `actions.tsx`, `add-account.tsx`, `article-details.tsx`, `create-reminder.tsx`, `dashboard.tsx`, `health-assessment.tsx`, `health.tsx`, `index.tsx`, `notifications.tsx`, `onboarding.tsx`, `profile.tsx`, `recommendation-details.tsx`, `recommendations.tsx`, `reminders.tsx`, `report.tsx`, `scores.tsx` (all under `apps/mobile/app/`).
- Mobile helpers (2): `apps/mobile/src/lib/api.ts`, `apps/mobile/src/lib/oauth.ts`.
- Report (1): `docs/phase-5/PHASE_5_1_BATCH_B_ANDROID_PARITY_REPORT.md` (this file).

### Compliance notes

- No new dependencies, lockfile changes, backend endpoints, contracts, database migrations, or RLS policies were added or modified.
- No protected paths (`.guardrails/`, `.github/workflows/`, `AGENTS.md`, etc.) were edited.
- No product UI redesign: existing colors, spacing, labels, and platform layout patterns were preserved; additions follow the existing card/button/input styles.
- No commit or `git push` was performed. Pre-existing uncommitted Phase 3/4/5 working-tree changes were left untouched outside the approved list.
- Approval file `.guardrails/approvals/phase5-1b-android-remaining-parity.json` was confirmed present and unexpired before edits; the proposal SHA-256 matched.
- Guardrails drift check: `node .guardrails/toolkit/bin/guard.mjs sync --check` → **`sync --check: OK (no drift)`**.
- No production database, production data, RLS tests, or migrations were touched for Batch B (mobile-only changes).

---

## B. Implementation Summary

### 1. Shared mobile API hook, safe routing, and error handling (`apps/mobile/src/lib/api.ts`)

- Retained Batch A's `createMobileApiClient()` factory (single 401 callback per client instance) and `getApiErrorMessage()`.
- Added `useMobileApiClient({ timeoutMs? } = {})`:
  - reads the current `useAuth()` session token via a memoized client;
  - on the **first HTTP 401 per client instance**, calls `signOut()` and redirects to `/sign-in` via `router.replace('/sign-in')`;
  - preserves the original API error for screen-level error display.
- Added `getSafeNotificationRoute(linkHref)`:
  - accepts only internal routes starting with a single `/` (rejects `//`, `..`, backslashes, whitespace/control characters, external URLs, and links > 200 chars);
  - validates the path against an allowlist of existing mobile route prefixes (`/reminders`, `/notifications`, `/academy`, `/article-details`, `/coach`, `/actions`, `/accounts`, `/account-details`, `/scores`, `/report`, `/health`, `/health-assessment`, `/recommendations`, `/recommendation-details`, `/dashboard`, `/profile`, `/add-account`, `/create-reminder`).
- Adopted `useMobileApiClient()` and `getApiErrorMessage()` across all 19 approved API-calling screens, replacing per-screen `createApiClient()` construction and ad-hoc `ApiClientError` messages. No mobile screen under `apps/mobile/app/` constructs `createApiClient` directly anymore (except `coach.tsx`, which uses `createMobileApiClient()` from Batch A).

### 2. OAuth debug logging removal (`apps/mobile/src/lib/oauth.ts`)

- Removed both debug statements that logged the OAuth redirect URI and authorize URL (`console.log('[OAuth] redirectTo =', ...)` and `console.log('[OAuth] authorizeUrl =', ...)`). No `console.log` remains in the file.
- OAuth flow, PKCE/deep-link callback handling, and error messages are unchanged.

### 3. Credit Academy (`academy.tsx`, `article-details.tsx`)

- Academy list:
  - category filter tabs (`All topics` + server categories) with selected state;
  - debounced search (300 ms) calling `listAcademyArticles({ category, q })`;
  - bookmark toggle via `toggleAcademyBookmark` with busy/selected accessibility state and error display;
  - read badges (`Read`) and metadata (category, read time);
  - converted to `FlatList` with header, keyboard handling, empty state, and loading spinner;
  - accessible labels/roles for search, tabs, Read Guide links, and bookmark buttons.
- Article details:
  - slug parameter validation (`^[a-z0-9-]+$`) and not-found error;
  - rich, safe, non-HTML Markdown rendering through the existing Phase 5.1 `MarkdownText` component (headings, lists, quotes, code, links);
  - bookmark toggle and mark-as-read with busy state, completed state, and safe error handling;
  - accessibility header/button roles and educational disclaimer preserved.

### 4. Notifications & Dashboard entry (`notifications.tsx`, `dashboard.tsx`)

- Notifications screen:
  - loads both notifications (`listNotifications`) and channel preferences (`getNotificationPreferences`);
  - displays preference switches for in-app / email / push via `updateNotificationPreferences`, with honest copy that only in-app PostgreSQL notifications are active today and email/push toggles save preference for future providers;
  - individual `markNotificationRead` with unread count update, plus existing mark-all-read;
  - safe link navigation through `getSafeNotificationRoute`; opening a notification marks it read first when unread, then navigates only to allowlisted internal routes;
  - converted to `FlatList` with header (preferences card) and accessible switch/button/link labels and states.
- Dashboard:
  - added a Notifications tile to the grid with an unread-count badge (bounded to `99+`) sourced from `listNotifications().unreadCount`; failures are non-blocking;
  - tile accessibility label includes the unread count.

### 5. Credit Report (`report.tsx`)

- Category selector for new issues using the existing `REPORT_ISSUE_CATEGORIES` values (Wrong balance, Unknown account, Late payment error, Personal info error, Duplicate entry, Other).
- Create issue now submits the selected category, title, and description with validation.
- Added edit/update flow for existing issues (title, description, status open/under review/resolved) calling `updateReportIssue` with `expectedVersion`, plus cancel.
- Added delete with `Alert` confirmation calling `deleteReportIssue`.
- Moved issue list to `FlatList` with header, loading/empty states, accessible roles/labels for radio chips and edit/delete actions.

### 6. Credit Scores (`scores.tsx`)

- Added create-form date input (`YYYY-MM-DD`) with validation to an ISO timestamp and INR/score-range validation.
- Added edit flow for existing entries (score, provider, date, note) calling `updateCreditScore` with `expectedVersion`, plus cancel.
- Added delete with `Alert` confirmation calling `deleteCreditScore`, with busy state and error handling.
- Added score/source labels (`User-Provided - <provider>`, official-bureau label when applicable) and moved history to a `FlatList` with header.
- Added accessibility labels/states for inputs and actions; existing design tokens preserved.

### 7. Action Tracker (`actions.tsx`)

- Added `all` / `open` / `completed` / `skipped` filter tabs with counts from `listActions(filter).counts` and a `Skipped` KPI alongside `Open`, `Done`, and `Overdue`.
- Full create form (`+ Add action` toggle) with title, category selector (existing `ACTION_CATEGORIES`), priority selector, optional target date (`YYYY-MM-DD` validation), and optional note; submits via `createAction`.
- Per-action status controls: toggle completed (checkbox semantics), skip, reopen, and delete with `Alert` confirmation.
- Added per-action status history panel using `listActionHistory`, with explicit loading/empty/entries state, refreshed after status changes.
- Converted to `FlatList` with header, empty state per filter, error banner, and accessible labels/roles/states.

### 8. Credit Accounts & Account Details (`accounts.tsx`, `account-details.tsx`, `add-account.tsx`)

- Accounts list:
  - search by account/provider name, type filter (`All`, `Revolving`, `Loans` via `isRevolvingAccount`), and `Show archived` switch feeding `listCreditAccounts(showArchived)`;
  - sample-data controls: "Explore with sample data" adds the two illustrative sample accounts; "Remove sample data" calls `resetSampleAccounts()` behind an `Alert` confirmation;
  - archived/sample badges, disabled state, and empty-vs-filtered-empty messaging;
  - converted to `FlatList` with header and accessibility labels/roles/states.
- Account details:
  - balance update now includes an effective date (`YYYY-MM-DD`) passed to `updateCreditAccount`;
  - credit-limit update form (revolving accounts) with effective date and validation;
  - explicit snapshot upsert (`upsertAccountSnapshot`) with balance and date;
  - snapshots listed via `FlatList` with effective date, amount, and source label (`User provided` / `Sample data`);
  - archive/restore (`accountStatus: 'archived' | 'active'`) with confirmation dialog, and delete with confirmation plus error handling (previously delete errors were unhandled);
  - added success/error banners and accessibility labels/states.
- Add account:
  - added balance effective date, due day (1-31 validation), optional note, and revolving-line/other-loan type options;
  - switched to the shared mobile API hook and safe error mapping, with accessibility roles/labels.

### 9. Reminders & Create Reminder (`reminders.tsx`, `create-reminder.tsx`)

- Reminders list moved to `FlatList` with header actions, busy state, delete confirmation, formatted dates/amounts, note/type/remind-days/autopay metadata, and accessibility labels.
- Create reminder now supports all existing reminder types (payment due, statement closing, EMI due, credit check-in, custom), recurrence, remind days before (0-30 validated), autopay yes/no, optional note, INR amount validation, shared error handling, and accessibility roles/labels.

### 10. Recommendations, Health, Onboarding, Profile, Welcome (`recommendations.tsx`, `recommendation-details.tsx`, `health.tsx`, `health-assessment.tsx`, `onboarding.tsx`, `profile.tsx`, `index.tsx`)

- Migrated all to shared `useMobileApiClient()` + `getApiErrorMessage()` with stale-request guards where data loads asynchronously.
- Recommendations moved to `FlatList` with loading/empty/error states and accessible detail buttons.
- Recommendation details preserves step toggles, mark complete/reopen, and add-to-Action-Tracker using the new client hook; step rows use checkbox accessibility state.
- Health and health assessment preserve existing layout/data while adding error/accessibility labels.
- Onboarding wrapped in `ScrollView` for small screens with accessible goal/situation option states and validation/errors.
- Profile adds shared error handling, safe message states, and accessible inputs/buttons.
- Welcome screen uses the shared hook so a 401 during bootstrap signs out and redirects to sign-in instead of silently entering the dashboard; welcome copy has no HTML/emoji artifacts.

---

## C. Status Classification by Area

| Area | Classification | Evidence / Gap |
| --- | --- | --- |
| Shared mobile API hook, safe route allowlist, error mapping | **Implemented and verified** | Typecheck, lint, Metro export, emulator screens load; 401 sign-out path code-reviewed but not runtime-executed (see below). |
| OAuth debug logging removal | **Implemented and verified** | `rg "console.log" apps/mobile/src/lib/oauth.ts` returns no matches; typecheck/Metro export pass. |
| Academy categories/search/bookmarks/read state/Markdown | **Implemented and verified** (read-only UI/API paths) | Emulator: categories rendered, guides loaded, search input/bookmark controls present, article details rendered headings/lists/Markdown body. Bookmark/mark-read mutations not executed. |
| Notifications preferences/read/link navigation/dashboard tile | **Implemented and verified** (load/preferences UI/dashboard tile); mutations **not runtime-verified** | Emulator: preferences card, three channel switches, status copy, mark-all button, empty state rendered; dashboard tile present. Toggling switches, mark-read, link navigation not executed. |
| Report category/create/edit/delete | **Implemented and verified** (render/validation paths); mutations **not runtime-verified** | Emulator: workspace/sample toggle, category chips, form, logged issues section rendered. Create/edit/delete not executed. |
| Scores create/edit/delete | **Implemented and verified** (render/form/history UI); mutations **not runtime-verified** | Emulator: score scale/header, add form with date, history row with Edit/Delete rendered. Save/edit/delete not executed. |
| Actions filters/counts/create form/history | **Implemented and verified** (render/filter UI); mutations **not runtime-verified** | Emulator: KPI row including Skipped, add-action toggle, all/open/completed/skipped tabs with counts, empty state rendered. History panel and mutations not exercised. |
| Accounts search/filter/archive/sample/snapshot/delete | **Implemented and verified** (render/controls); mutations **not runtime-verified** | Emulator: utilisation card, add button, search, All/Revolving/Loans filters, Show archived switch, sample-data button, empty state rendered. Mutations not executed. |
| Account details update/archive/snapshot | **Implemented but not verified at runtime** | No account exists on the signed-in production account, so the detail screen could not be opened without creating data. Code/typecheck/Metro pass only. |
| Reminders list/create full fields | **Implemented and verified** (render only); mutations **not runtime-verified** | Emulator: new-reminder/notifications buttons and empty state rendered. Create/delete not executed. |
| Recommendations/health/onboarding/profile/welcome migration | **Implemented and verified** (read-only screens) | Emulator: health, recommendations, recommendation-details rendered live data; profile/onboarding/index typecheck/lint/Metro pass. Mutating profile save/assessment/onboarding not executed. |
| Accessibility & FlatList virtualization review | **Partially verified** | Accessibility roles/labels/states added and FlatList used in modified list screens; typecheck/lint/Metro pass. No screen-reader (TalkBack) or automated accessibility audit was run. |
| Read-only emulator runtime | **Implemented and verified** | Pixel_8 (Android 16, Expo Go), all listed read-only screens rendered without ReactNativeJS/redbox errors in logcat. |
| Authenticated mutating journeys | **Blocked / Not runtime-verified** | Deliberately not executed against the founder's live production account/database; requires isolated staging/local API and approved synthetic test account. |

---

## D. Verification Evidence

All commands were run from `M:\Durvesh Developments\CreditCompass\creditcompass` on 21 December 2026 (UTC).

### 1. Mobile typecheck

```powershell
corepack pnpm --filter @creditcompass/mobile typecheck
```

- Output: `$ tsc -p tsconfig.json --noEmit`
- Exit code: **0**.

### 2. Workspace lint / typecheck / build / unit tests

```powershell
corepack pnpm lint
corepack pnpm typecheck
corepack pnpm build
corepack pnpm --filter @creditcompass/api-client test
corepack pnpm --filter @creditcompass/domain test
corepack pnpm --filter @creditcompass/contracts test
corepack pnpm --filter @creditcompass/api test
```

- **Lint:** `Tasks: 7 successful, 7 total`; exit **0**.
- **Typecheck:** `Tasks: 11 successful, 11 total` across 7 packages (including mobile/web); exit **0**.
- **Build (partial failure, honest record):** `@creditcompass/mobile#build` passed (`tsc -p tsconfig.json --noEmit`); `@creditcompass/web#build` failed with:
  ```
  Build error occurred
  [Error: Invariant: no direct app page entry found for /_not-found]
  ```
  Exit code 1. Re-running `corepack pnpm --filter @creditcompass/web build` reproduced the same error. **No web files were modified in Batch B**; this failure is outside the approved Batch B file list and was not worked around by editing unapproved files. The earlier Batch A report recorded a passing web build; the cause of this change (likely existing web app/`.next` state or prior workspace edits) was not investigated further within Batch B scope. Web `lint` and `typecheck` passed.
- **Unit tests (real suites only):**
  - `@creditcompass/api-client`: `tests 11`, `pass 11`, `fail 0` (exit 0).
  - `@creditcompass/domain`: `tests 16`, `suites 3`, `pass 16`, `fail 0` (exit 0).
  - `@creditcompass/contracts`: `tests 4`, `suites 1`, `pass 4`, `fail 0` (exit 0).
  - `@creditcompass/api`: `tests 36`, `suites 9`, `pass 36`, `fail 0` (exit 0).
  - Total real unit tests observed passing: **67 / 67**.
  - `@creditcompass/mobile` and `@creditcompass/web` test scripts remain the pre-existing placeholder scripts (no mobile test runner configured; no dependency changes made).
- No RLS/DB integration tests were run because no API/DB/RLS files changed and production DB access is prohibited.

### 3. Android Metro export

```powershell
corepack pnpm --filter @creditcompass/mobile exec expo export --platform android --output-dir "C:\Users\Admin\AppData\Local\Temp\opencode\cc-mobile-batchb-export"
```

- Exit code: **0**.
- `Android Bundled 19740ms ... entry.js (1046 modules)`.
- Output: one Android bundle `_expo/static/js/android/entry-30be3dd3100e7f1a64452d6ab145be67.hbc` (3.69 MB), 23 assets, and `metadata.json`.
- Exported to a temporary directory outside the repository. This verifies Metro Android bundling, **not** an APK/AAB release build or an installed release app.

### 4. Android emulator read-only runtime verification

Environment: `Pixel_8` emulator (`emulator-5554`), Android 16 / API 36, Expo Go (`host.exp.exponent`), Metro running from `apps/mobile`, API at `127.0.0.1:4000` (remote production Supabase data via existing `.env`); app signed in as the founder's existing account. Only GET/read-only navigation and UI inspection were performed. Captures were written to `C:\Users\Admin\AppData\Local\Temp\opencode\cc-emulator\` (`batchb-*.xml` / `batchb-*.png`).

Verified screens and observed live text:

- **Dashboard:** loads; `Notifications` tile added and visible with accessibility label support; all existing tiles intact.
- **Notifications:** `0 unread (in-app active)`, `Mark all read`, `Channel preferences`, `In-app alerts (active)`, `Email (future provider)`, `Push (future provider)`, honest in-app-only note, `All caught up` empty card. No preference toggle was tapped.
- **Academy:** search placeholder, `All topics` + `Utilisation`, `Payment Habits`, `Credit Reports`, `First-Time Credit` category chips; guide cards with `Read Guide` and `Bookmark` controls; `Read` badge. No bookmark tapped.
- **Article details:** navigated from the first guide; rendered `Credit Reports - 6 min read`, title, summary, `Bookmark`/`Mark as Read` controls, Markdown heading `What to verify on your authorised report`, bullet list, `Important boundary` heading/paragraph, and educational disclaimer. No bookmark/mark-read tapped.
- **Action Tracker:** `Open/Done/Skipped/Overdue` KPIs all `0`, `+ Add action`, tabs `All (0)`, `Open (0)`, `Completed (0)`, `Skipped (0)`, empty state. Form not opened to avoid accidental mutation; no writes.
- **Accounts:** utilisation card `--` with limitation note, `+ Add Credit Account`, search input, `All (0)`, `Revolving`, `Loans`, `Show archived` switch, `Explore with sample data`, empty state. No sample accounts added.
- **Credit Scores:** latest `450` (`User-Provided - Self-reported`, scale 300-900, recorded 19/12/2026), add form with score/provider/date/note, History row `450` with `Edit` and `Delete` buttons. No save/edit/delete tapped.
- **Credit Report:** workspace card with `View Sample Report`, `Report Issue Tracker` with category chips (`Wrong balance` ... `Other`), title/description inputs, `Log Issue`, `Logged Issues (0)` and `No issues logged yet.` No issue created.
- **Reminders:** `+ New Reminder` and `Notifications` buttons, empty state.
- **Credit Health:** live summary `Needs attention`, factors (Payment behaviour, Credit utilisation, Overdue status, Credit account mix, Recent applications), `Retake Check`, `Tips (1)`.
- **Recommendations:** live recommendation `Bring revolving credit utilisation below 30%`, `View Details`.
- **Recommendation details:** full detail with effort, disclaimer, `Suggested steps (2/3)`, step checkboxes, why-it-matters/source/rules, `Mark as Completed` and `Add to Action Tracker`. No step/status/add tapped.
- **Runtime error check:** `adb logcat -d -t 800` filtered for `ReactNativeJS|FATAL EXCEPTION|AndroidRuntime|Invariant Violation|Invalid hook call|RedBox|Unable to resolve` showed only `uiautomator`/`AndroidRuntime` tool entries from UI dumps; **no React Native JS errors, redbox, or crashes**.
- **Explicitly not executed on emulator:** all mutating API calls and dialogs (notifications prefs/mark read/link open, article bookmark/mark read, report create/edit/delete, score save/edit/delete, action create/toggle/skip/reopen/history/delete, account add/update/archive/delete/snapshot/sample add+reset, reminder create/mark paid/delete, profile save, health assessment save, onboarding save/complete, 401 sign-out). These require an isolated staging/local API and approved synthetic test account.

### 5. Guardrails and approval checks

- `node .guardrails/toolkit/bin/guard.mjs sync --check` → **`sync --check: OK (no drift)`** (run after report creation).
- Proposal file `docs/plans/phase5-1b-android-remaining-parity.json` SHA-256: `3229796c233bd1b0409787a0badab17b9e6efb5eff12f2ef2e8164f5ea672acd` — matches approval `proposalSha256`.
- Approval `phase5-1b-android-remaining-parity`: approved `2026-12-21T07:15:02.243Z`, expires `2026-12-21T11:15:02.243Z`; edits were completed well before expiry.
- Only the 22 approved files were modified for Batch B. No dependency/lockfile changes; no commits, pushes, migrations, or production writes.

---

## E. Known Gaps / Not Verified

1. **Mutating authenticated journeys on device:** not executed due to lack of an isolated test account/API. All mutation handlers are implemented against existing, typechecked api-client methods, but only code/typecheck/static verification applies until run in staging.
2. **Account details screen:** could not be opened on the emulator because the signed-in account has no tracked accounts; creating one would be a production write. It is typechecked, linted and bundled only.
3. **401 sign-out/redirect:** implemented in `useMobileApiClient` via the existing Batch A `createMobileApiClient` 401 hook and covered structurally by typecheck; not triggered at runtime.
4. **Accessibility:** labels/roles/states and `FlatList` virtualization added to modified screens; no TalkBack or automated accessibility audit was run.
5. **Release build:** no APK/AAB was produced; Android Metro export verifies bundling only. Real notification delivery (email/push) remains future-provider work and the UI states this honestly.
6. **Workspace web build:** reproduced unrelated `@creditcompass/web#build` Next.js `Invariant: no direct app page entry found for /_not-found` failure; outside Batch B file scope and not fixed here.

---

## F. Next Steps / Blockers

- Provide an **isolated staging/local API + approved synthetic test account** (or explicitly approve mutating specific test journeys against a disposable test user) so Batch B write journeys and 401 handling can be runtime-verified on the Android emulator.
- Run a native Android release build when signing credentials and explicit approval are available.
- Investigate the pre-existing/unrelated `@creditcompass/web#build` `_not-found` invariant separately under an approved plan if web production build verification is required.
- Remaining Phase 5 subphases (5.2 notifications/background processing, 5.3 security/privacy hardening, 5.4 production deployment, 5.5 observability, 5.6 E2E QA & launch readiness) remain as previously planned and require separate approval-gated proposals.
