# Phase 6 — Score Flow & Web Stitch Charts

## Mobile

- Dashboard **Add a score** now routes to `/health` (Credit Health) instead of the legacy score tracker.
- Credit Health shows **Add credit score** when no score is recorded and **Update credit score** when a score exists. Both open an in-screen dialog (modal) prefilled for updating the latest entry, without leaving Credit Health; saving creates or updates the latest entry and reloads health + history.
- **View score history** still opens `/scores`.
- `/scores` was restyled on the shared Stitch `Screen` (`bottomTab="health"`), `Header`, cards, pills, text fields and buttons. Existing score create/edit/delete API behavior, validation, optimistic-locking `expectedVersion`, and honest self-reported / not-a-bureau-score labels are preserved.

## Web

- `/dashboard` uses a client `DashboardOverview` fed by live API data: Stitch 08-style dark score hero with 6-month trend chart, 2x2 key metrics, top recommendation, reminders, Credit Academy, improvement opportunities and recent activity. No sample/fabricated values.
- `/health` adds the Stitch 09-style score-history chart with `1M / 3M / 6M / 1Y / ALL` range selection and range analysis (latest, net change, low), preserving the factor breakdown, attention items and tracked-account snapshot.
- `/scores` matches Stitch 10: summary analysis cards (current, previous, 6-month low, 6-month net change), range-selectable historical trajectory chart, and score-events timeline, while preserving add/edit/delete flows and validation.
- New `StitchCharts.tsx` provides shared score-range filtering, `ScoreHistoryChart`, and `RangeSelector` SVG primitives.
- No backend, contracts, domain, database, RLS or auth behavior changed.

## Verification

- `pnpm.cmd --dir apps/mobile run typecheck`
- `pnpm.cmd --dir apps/web run typecheck`
- `pnpm.cmd --dir apps/web test`
- `pnpm.cmd --dir apps/web run build` (see session output for exact result)
- Local Android debug build/emulator smoke is limited to what this host can run; release/EAS/Play signing and iOS remain outside this change.
