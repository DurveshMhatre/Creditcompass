# Phase 6 Android UI Density Refactor Report

## Scope

UI/UX density, spacing, typography, button placement, scroll behavior and bottom-navigation usability refactor for `apps/mobile` only. No API, contracts, domain, database, migrations, authentication logic, RLS, web UI or production data was changed.

## Audit

Audited Expo SDK 53, React 19, React Native 0.79.2, Expo Router 5, shared Stitch theme/components, route structure, Screen/SafeArea/BottomTab layout, onboarding/auth, health and assessment, accounts, add/detail account, recommendations/detail, actions, scores, report/issues, reminders, notifications/preferences, Coach home/chat, Academy/article, profile/settings/help and UI-state catalog routes.

### Main layout problems found

- Mixed rebuilt/shared and legacy standalone screen implementations.
- Excessive 32–36 dp card/list bottom padding and loading/empty-state margins.
- 36–40 dp controls on compact screens instead of consistent 44 dp touch targets.
- Duplicate local horizontal padding after shared Screen gutters.
- Oversized Dashboard header/hero/metric and recommendation spacing.
- Standalone legacy screens with raw colors/fonts instead of shared tokens.
- Excessive onboarding goal/card padding and fixed 48 dp Health Assessment/Reminder actions.
- Coach Composer required tighter keyboard/safe-area spacing.
- React key warning risk when spreading Dashboard metric props.

## Shared design-system changes

- Off-white background aligned to `#F7F9FA`.
- Page margin set to 16 dp.
- Shared content bottom padding reduced to 16 dp.
- Shared section gap reduced to 12 dp.
- Shared Card border radius tightened and card padding standardized at 12 dp.
- Shared TextField height tightened to 44 dp.
- Shared primary button height compacted while preserving 44 dp minimums.
- Header compacted to 48 dp; bottom tab compacted to 62 dp.
- Bottom-tab icon padding/labels reduced without reducing touch targets.
- AuthLayout scroll and form gaps tightened.

## Dashboard changes

- Header vertical padding reduced.
- Profile/avatar control reduced to 36 dp.
- Hero card padding/gaps compacted.
- Hero score changed to a compact mobile display scale.
- Hero source badge remains in the top label row.
- Bureau disclaimer collapsed to a one-line source label.
- Sparkline reduced to 96×44 dp.
- 2×2 grid gaps reduced to 6 dp.
- Metric cards padding reduced to 8 dp.
- Repetitive metric footers replaced with concise “View details”, assessment, unavailable or account captions.
- Dashboard bottom padding reduced from 32 dp to 16 dp.
- Recent activity row height/padding compacted.
- Section gaps reduced to 8 dp.
- Dashboard MetricCard props corrected to avoid React key spreading warnings.

## Remaining screens modified

- Add Account: tighter form groups, row gaps and submit spacing.
- Health: compact gauge and 44 dp action chip.
- Health Assessment: compact 44 dp pills and 44 dp submit button.
- Account Details: compact summary/action sizing.
- Accounts: 44 dp Add CTA and tighter content spacing.
- Scores: compact 16 dp gutters, 32 dp score value and 44 dp actions.
- Reminders: compact cards, 44 dp actions and reduced empty/loading margins.
- Create Reminder: compact container, 44 dp pills and 44 dp submit action.
- Actions: compact KPI/add-form/cards/tabs/action controls and 44 dp touch targets.
- Recommendations: compact list/container/card/button spacing.
- Recommendation Details: compact cards, step rows and 44 dp action buttons.
- Academy: compact container/cards and 44 dp Read/Bookmark controls.
- Article Details: compact container/cards and retained 44 dp bookmark/read controls.
- Notifications: tighter body, card and section gaps.
- Profile/Settings/Help: compact body and FAQ spacing.
- Report/Report Issues/UI States: compact body gaps and card spacing.
- Coach Chat: tighter messages/bubbles/composer, independent scroll flow and compact 44 dp send control.
- Onboarding Intro/Goals/Profile: compacted section and card padding.

## Preserved behavior

- Existing API calls and mutations remain unchanged.
- Optimistic version handling remains unchanged.
- Authentication/session, 401 handling and push/deep-link routing remain unchanged.
- Score values remain 300–900 and source-disclosed.
- INR/paise formatting remains unchanged.
- Educational, illustrative and not-a-bureau disclosures remain present.
- Bottom tabs remain Home, Health, Actions, Coach and Profile.
- No backend, contract, domain, database, migration or Web changes were made.

## Verification

| Check | Result |
|---|---|
| Mobile TypeScript | `pnpm --dir apps/mobile typecheck` exited `0`, no output |
| Android export | `pnpm --dir apps/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\creditcompass-density-stage-d --clear` exited `0` |
| Final Android export | `pnpm --dir apps/mobile exec expo export --platform android --output-dir C:\Users\Admin\AppData\Local\Temp\opencode\creditcompass-density-final --clear` exited `0` |
| Emulator | `emulator-5554` attached and running |
| Welcome smoke | Rendered successfully without module/redbox error |
| Sign In smoke | Rendered successfully; compact fields and actions visible |
| UI States smoke | Rendered Stitch 32 empty states and 33 loading section |
| React key warning | Dashboard MetricCard spread warning corrected; final reload log search found no matching key/redbox/module warnings |

## Remaining visual limitations

- Full 35-screen visual parity and authenticated API mutation testing require a verified session and reachable approved API environment.
- Remote push cannot be fully exercised in Expo Go SDK 53; development/standalone build is required.
- Large system font scaling and multiple Android screen sizes require a longer emulator/device matrix to inspect clipping and wrapping.
- A final screenshot comparison is recommended against the compact reference at 360 dp and 430 dp widths.
