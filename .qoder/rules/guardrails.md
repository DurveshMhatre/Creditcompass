<!-- GENERATED - edit rules/ then run guard sync | sha256:9eeb47a1c7beca5e -->
# Permissions, Safety & Honesty

- **Write/Read Roots**: Only operate inside policy-approved roots. Never touch paths outside roots.
- **Plan-Approved Edits**: File edits outside `docs/plans/` require an unexpired human-approved plan in `.guardrails/approvals/`.
- **Never Tier**: Never run `git push`, `--no-verify`, `rm -rf`, `DROP`, `TRUNCATE`, `DELETE/UPDATE` without `WHERE`, `sudo`, `curl | sh`, or read `.env*` (except `.env.example`) or `~/.ssh`.
- **Protected Paths**: Never edit `.guardrails/`, `.githooks/`, `.github/workflows/`, agent hook/rule folders, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, or `agents/matrix.json`. Propose rule changes in `docs/plans/` only.
- **Secrets**: Never read or log real secrets. Create `.env.example` with placeholder names only.
- **Honesty**: Never claim a test or check passed without running it and stating exact output. Report blockers immediately; never weaken tests, types, or auth checks.

# CreditCompass Design Rules (R1–R14) & Session Protocol

- **Session Start**: Read `AGENTS.md` and `PHASE_1_PLAN.md`; state current phase, last gate status, and next task.
- **R1–R4 Auth & Isolation**: User identity comes only from verified JWT. Every repository query requires `userId`. RLS is enforced via non-superuser role + `SET LOCAL` per transaction. Cross-user access returns `404`, not `403`.
- **R5 Money**: Integer paise (`BIGINT`) in PostgreSQL and `packages/domain`, formatted with `en-IN` / `INR` (`₹`). Never use floating-point numbers for money.
- **R6–R8 Integrity**: Create POSTs accept `Idempotency-Key`. Mutable rows use optimistic locking (`version` column, `409` on conflict). Store timestamps in UTC; display in `Asia/Kolkata`.
- **R9–R10 API**: Single JSON error shape with request id; never leak stack traces, SQL, or PII. Versioned `/api/v1`, Zod-validated config.
- **R11–R12 Boundaries**: `packages/domain` is pure (no I/O, no framework imports), built test-first with golden fixtures. Modules import only another module's `index.ts`.
- **R13 Honest Data**: Clearly label every score/report source (`user_provided`, `illustrative`, `app_calculated`, or future `bureau_provided`). Never fabricate official bureau scores.
- **R14 Resilience**: Clients apply explicit request timeouts and retry/backoff with clear degraded-state UI when the API is unavailable or waking up.

## Scoped (db/**, **/migrations/**, **/policies/**)

# Database & Migration Rules (R3, R13)

- **R3 RLS**: API connects as a dedicated non-superuser role without `BYPASSRLS` and sets user id per transaction via `SET LOCAL`. Test RLS on a disposable local DB.
- **R13 Migrations**: All migrations must be expand/contract and linted with `squawk`. Agents only run migrations against a disposable local DB; the founder runs production/Supabase migrations manually.
- **Constraints**: Include `CHECK` constraints (score 300–900, limit >= 0), FK indexes, and partial index on pending reminders.

## Scoped (packages/domain/**, packages/contracts/**)

# Domain & Contracts Rules (R5, R11)

- **R5 Paise**: Represent all monetary values inside `packages/domain` as integer paise, and in `packages/contracts` as decimal strings.
- **R11 Purity & Golden Tests**: Keep `packages/domain` 100% pure (zero I/O, zero Nest/DB/framework imports). Write golden-file tests first.
- **Product Rule**: Analysis is a transparent heuristic with `engine_version`. Never claim or imply a credit score will increase.
