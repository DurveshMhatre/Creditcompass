---
description: Database, RLS, and expand/contract migration rules
globs: ["db/**", "**/migrations/**", "**/policies/**"]
---
# Database & Migration Rules (R3, R13)

- **R3 RLS**: API connects as a dedicated non-superuser role without `BYPASSRLS` and sets user id per transaction via `SET LOCAL`. Test RLS on a disposable local DB.
- **R13 Migrations**: All migrations must be expand/contract and linted with `squawk`. Agents only run migrations against a disposable local DB; the founder runs production/Supabase migrations manually.
- **Constraints**: Include `CHECK` constraints (score 300–900, limit >= 0), FK indexes, and partial index on pending reminders.
