# Phase 6 — Web Stitch Traceability

Reference: `stitch_creditpath_fintech_platform_web_app` + `creditpath_design_system.md`.

## Design system mapping
- Fonts: Inter as body/label, Spline Sans Mono for numbers/metadata; configured in `apps/web/tailwind.config.js` and `apps/web/src/app/layout.tsx`.
- Colors: navy primary `#142B4A`, teal secondary `#16A6A1`, background `#F6F8FB`, white surfaces, `#E5EAF0` borders — exposed as Tailwind tokens (`primary`, `secondary`, `background`, `surface`, `border`, containers).
- Shape/spacing: 12–16 px card radii, 1 px borders, compact shadows, 44 px minimum primary touch targets.
- Shell: 256 px left sidebar with primary navigation and secondary Help/Settings/Profile + sign-out; mobile drawer; top bar with notifications/profile; 1280 px max content width.
- Brand: transparent compass mark rendered before the “CreditCompass” wordmark everywhere via `BrandMark`/`BrandLockup`.

## Route coverage

| Web route | Stitch reference | Status |
| --- | --- | --- |
| `/` | 01 Landing, 02 Features, 03 How it works | Existing Stitch landing retained; brand lockup replaced icon box |
| `/sign-in`, `/sign-up` | 04 Sign in, 05 Registration | AuthShell brand lockup; existing auth logic unchanged |
| `/forgot-password`, `/reset-password` | 06 Forgot password (+ reset) | Rebuilt on AuthShell + Stitch primitives |
| `/onboarding` | onboarding_* references | Brand lockup updated; existing flow retained |
| `/dashboard` | 08 Overview dashboard | AppShell + Stitch cards + ApiStatusCard |
| `/health`, `/health/assessment` | 09 Credit health details | Already on Stitch classes; AppShell restyled |
| `/scores` | 10 Credit score history | Rebuilt from legacy inline styles to Stitch primitives |
| `/accounts`, `/accounts/new`, `/accounts/[id]` | 11–13 Accounts | Already on Stitch classes; AppShell restyled |
| `/recommendations`, `/recommendations/[key]` | 14–15 Recommendations | Already on Stitch classes; AppShell restyled |
| `/actions` | 16 Action tracker | Already on Stitch classes; AppShell restyled |
| `/report` | 17 Credit report, 18 Report issue tracker | Rebuilt from legacy inline styles to Stitch primitives |
| `/reminders`, `/reminders/new` | 19–20 Reminders | Already on Stitch classes; AppShell restyled |
| `/coach` | 21 AI credit coach | Already on Stitch classes; AppShell restyled |
| `/academy`, `/academy/[slug]` | 22–23 Credit academy | Already on Stitch classes; AppShell restyled |
| `/notifications` | 24 Notifications | Already on Stitch classes; AppShell restyled |
| `/profile` | 25 User profile | Rebuilt page shell/ProfileForm with Stitch primitives |
| `/settings` | 26 Settings | New page, supported capabilities only |
| `/help` | 27 Help & support | New page, FAQ + quick links, no simulated inbox |
| `/admin/academy` | 22 CMS management | Existing Tailwind admin UI under new AppShell |
| error/not-found | 28 Empty/loading/error states | Updated to Stitch tokens |

## Honest labels preserved
- CreditCompass is educational and not a credit bureau.
- Scores are self-reported or clearly marked bureau-provided; “Not officially verified by CreditCompass”.
- Credit report sample is illustrative only, never saved.
- Report issue tracker is internal and not submitted to bureaus/lenders.
- Unsupported settings (2FA, biometric lock, identity deletion, live support inbox) are shown as unavailable.
