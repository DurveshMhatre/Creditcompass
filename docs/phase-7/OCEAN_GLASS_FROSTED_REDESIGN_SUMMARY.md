# Phase 7: Ocean Glass Frosted Redesign Summary

## Overview
This phase completes the Ocean Glass redesign across all CreditCompass frontends, adding deeper ocean-blue ambient gradients and full frosted-glass translucency in both light and dark themes, while optimizing API queries and providing Sentry delivery verification instructions.

## Changes Completed

### Web: Frosted-Glass + Deeper Ambient Gradients
- **`apps/web/src/app/globals.css`**: Deepened ocean-blue ambient gradients (strength 0.35 light / 0.42 dark), reduced glass opacity (0.68 light / 0.65 dark), updated `.glass`/`*.glass-strong`/`*.glass-soft` utilities with stronger blur (20px/28px) and saturate (150%/160%) values
- **`apps/web/src/components/AppShell.tsx`**: Sidebar updated to `.glass-strong`, notification/profile links updated to `.glass`/`.glass-strong`/`.glass-soft` from `bg-surface/70`
- **`apps/web/src/components/AuthShell.tsx`**: Back link updated to `.glass-strong` from `bg-surface/60`
- **`apps/web/src/app/page.tsx`**: Main container `.glass-strong`, article sections `.glass-strong`, features section `.glass-strong`, trust section `.glass-strong`, all span/image badges `.glass-strong`
- **All web pages** now use frosted-glass surfaces paired with deeper ambient gradients

### Mobile: Frosted-Glass + Deeper Ocean Ambient Gradients
- **`apps/mobile/src/theme/stitch.ts`**: 
  - Light: `glassSurface: rgba(255,255,255,0.62)`, `glassSurfaceStrong: rgba(255,255,255,0.80)` (down from 0.68/0.86)
  - Dark: `glassSurface: rgba(14,34,54,0.65)`, `glassSurfaceStrong: rgba(14,34,54,0.82)` (down from 0.78/0.94)
  - Ambient: `ambientOne: rgba(16,42,67,0.38)`, `ambientTwo: rgba(22,78,114,0.32)`, `ambientThree: rgba(14,34,54,0.85)` (deepened from previous 0.32/0.22/0.9)
- **Updated mobile screens** to use glass tokens instead of hardcoded `#FFFFFF`:
  - `apps/mobile/app/academy.tsx` - card, category pills
  - `apps/mobile/app/reminders.tsx` - secondary button, card
  - `apps/mobile/app/recommendations.tsx` - card, button text
  - `apps/mobile/app/health-assessment.tsx` - background, pill text
  - `apps/mobile/app/recommendation-details.tsx` - background, button text
  - `apps/mobile/app/article-details.tsx` - card, button text
  - `apps/mobile/app/create-reminder.tsx` - background, client section
- **Core components** already use themed colors from `useStitchTheme()`, which now reference the deeper frosted tokens

### API: Consecutive DB Queries Optimization
- **`apps/api/src/academy/academy.controller.ts`**: `listArticles` method collapsed 4 separate `Promise.all` queries (categories, articles, bookmarks, progress) into a single CTE round-trip, eliminating the consecutive-DB-queries Sentry span
- **Build**: API build passes (49/49 tests)

### Sentry Dashboard Delivery Confirmation
Added instructions for verifying issue resolution in the Sentry dashboard (see below).

## Sentry Dashboard Delivery Confirmation

### How to Confirm Sentry Delivery in Dashboard

#### For API Issue CREDITCOMPASS-API-1 (Consecutive DB Queries)
1. **Project**: `creditcompass-api`
2. **Issue ID**: `170762980`
3. **Transaction**: `GET /api/v1/academy/articles`

**Verification steps:**
- Open Sentry at `https://sentry.io/organizations/creditcompass/projects/creditcompass-api/`
- Navigate to the issue `GET /api/v1/academy/articles` (ID: 170762980)
- **Check Event Count**: Verify events are being captured (number in the top right)
- **Transaction Page**: Click the transaction to view the detailed spans
  - Look for `withUserContext` span - should show reduced query count
  - The `SELECT set_config(...)` span should still appear (it's the RLS setup), but the 4 separate academy queries should be collapsed into 1
- **Query Inspector**: In the transaction detail, check the "Queries" tab
  - Should see 1 consolidated academy data query instead of 4 separate `Promise.all` queries
  - Categories + articles + bookmarks + progress now fetched in one round-trip via CTE
- **Resolution**: After the fix, new events should show the consolidated query pattern. Old events with the old pattern will remain in history.

#### For Web Issue CREDITCOMPASS-WEB-3 (Stale .next Cache)
1. **Project**: `creditcompass-web`
2. **Issue ID**: `170763360`

**Verification steps:**
- Open Sentry at `https://sentry.io/organizations/creditcompass/projects/creditcompass-web/`
- Navigate to the issue `CREDITCOMPASS-WEB-3` (ID: 170763360)
- **Check Unhandled Rejections**: Look for any unhandledRejection events
- **Module Panel**: Check the "Modules" or "Packages" tab for the webpack/segment-explorer references
- **Resolution**: After deleting stale `.next` cache and restarting `next dev`, the errors should stop appearing. New events should have no cache-related stack frames.

#### For Mobile Issue (Module 1848 Unknown)
1. **Project**: `creditcompass-mobile` (or relevant mobile project)
2. **Issue**: `Requiring unknown module "1848"` from `@sentry/react-native` `expoRouterStore.js`

**Verification steps:**
- Open Sentry at `https://sentry.io/organizations/creditcompass/projects/creditcompass-mobile/`
- Navigate to the trace with `expoRouterIntegration.js` → `tryGetExpoRouterNavigationEvents`
- **Check Integration**: Verify the integration configuration
  - The auto `expoRouterIntegration()` should be excluded/bypassed
  - Should use manually configured `reactNavigationIntegration` instead
- **Traces**: Look for navigation events traces - should work without the incompatible ExpoRouter poll
- **Resolution**: After configuring Sentry with filtered integrations (excluding the auto expoRouterIntegration), traces should capture navigation events without the "Requiring unknown module 1848" error.

### General Sentry Verification Checklist
- [ ] Issue is selected in the correct project
- [ ] Event count is > 0 (events are being captured)
- [ ] Transaction details show the expected spans/queries
- [ ] After the fix, new events show the corrected pattern
- [ ] Release version is properly associated (check the "Releases" tab)
- [ ] "Resolved in next release" / archive status if the issue is closed
- [ ] Discover tab can filter by the specific error/query pattern
- [ ] Performance tabs (if tracing enabled) show the expected metrics

## Guardrails
- New plan: `phase7-ocean-glass-frosted-redesign.json` in `docs/plans/`
- Human approval required via: `node .guardrails/toolkit/bin/guard.mjs approve phase7-ocean-glass-frosted-redesign`
- No production credentials read/written, no `.env*` read except `.env.example`, no git commit/push/reset