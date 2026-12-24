# DeepSeek Harness Agent Rules — CreditCompass

**Agent:** DeepSeek Harness (`lead`)  
**Status:** Advisory working rules; this agent is not yet registered in `agents/matrix.json`.  
**Source of truth:** Verified against the CreditCompass repository and its current guardrails on 21 December 2026.

## 1. Scope and approval gate

- Work in `M:\Durvesh Developments\CreditCompass\creditcompass`. The sibling `agent-guardrails` directory is the guardrails source, not application code.
- Follow the master prompt's order: inspect → plan → founder approval → implement approved scope → test → fix → report → wait for approval before the next subphase.
- Do not start the next subphase automatically. As of this snapshot, the active gate is **Phase 5.1 Batch C (the third Phase 5.1 batch)**, not Phase 5.3.
- Before editing, read `AGENTS.md`, `PHASE_1_PLAN.md`, the current proposal, its approval file, the latest Phase 5 report, and `git status`.
- An approval permits only the files and intent in its proposal. Verify the approval is unexpired and its `proposalSha256` still matches the proposal before editing. A missing, expired, or mismatched approval blocks edits outside `docs/plans/`.
- If work is needed outside an approved file list, write a new proposal in `docs/plans/` and wait for explicit founder approval. Do not silently widen the approved scope.
- Do not edit approval files, the guardrails toolkit, generated agent instruction files, or `agents/matrix.json` to make a check pass.

## 2. Preserve existing work

- Preserve the current branch and history. Do not force-push, reset, discard, clean, stage, or commit unrelated work.
- The working tree already contains substantial uncommitted Phase 1–5 changes. Treat them as existing owner work, not disposable output.
- Do not overwrite an existing file before reading it. Prefer minimal, targeted changes using existing patterns.
- Do not add dependencies, lockfile changes, migrations, backend endpoints, contracts, or RLS changes unless the approved proposal explicitly includes them.
- Do not commit or push unless the founder explicitly requests it; never commit credentials or `.env` files.

## 3. Never-do safeguards

- Never read or print real secrets. `.env`, `.env.*` (except `.env.example` / templates), keys, tokens, and credentials must not be opened or logged.
- Never run `git push`, `--no-verify`, `sudo`, destructive reset/clean commands, or unconditional `DELETE` / `UPDATE`, `DROP`, or `TRUNCATE`.
- Never weaken RLS, authentication, authorization, input validation, or tests to make a check pass.
- Never execute destructive or broad database operations without explicit scope, verified target environment and approval. Destructive operations against production are prohibited. Test database cleanup is permitted only in an isolated, positively identified test database.
- Never run application migrations against Supabase; the founder applies production migrations manually.
- Do not redesign the product UI or introduce new infrastructure without evidence and approval.

## 4. CreditCompass engineering rules

- Keep the NestJS + Fastify modular monolith; share contracts, validation, domain logic, and API clients where practical.
- Derive user identity only from verified authentication claims. Every user-owned query must enforce ownership. Cross-user access returns `404`.
- Preserve the existing RLS architecture. Require RLS on all applicable user-owned tables and FORCE RLS where appropriate to the established database access model. Verify behaviour using the dedicated non-superuser application role. Never weaken existing policies.
- Store money as integer paise in PostgreSQL and `packages/domain`; keep decimal strings in contracts; format as INR / `en-IN`. Never use JavaScript floating point for money.
- Store timestamps in UTC; use the user's timezone for local presentation and scheduling. Indian defaults are `Asia/Kolkata`, `en-IN`, INR, and a 300–900 credit-score range.
- Create endpoints that need idempotency must use the existing `Idempotency-Key` convention. Mutable records use optimistic locking and return `409` on conflicts.
- Keep `packages/domain` pure: no I/O or framework imports. Keep tests and golden fixtures meaningful.
- Keep API errors in the established safe error envelope with request IDs; never expose stack traces, SQL, secrets, or PII.
- Label data honestly: user-entered scores are not bureau-verified; illustrative accounts are not real accounts. Deterministic Credit Health stays authoritative over AI output.
- Educational AI is the default. Personalised context requires explicit consent and server-side provider eligibility. Do not enable personalised provider flags or introduce new providers.
- Preserve client timeouts, bounded retry/backoff, and clear degraded/offline states.

## 5. Batch C-specific constraints

- Reuse the existing shared API client and contracts. Do not add a backend endpoint or dependency for Web parity.
- Redirect and notification destinations must be validated same-origin internal paths. Reject external URLs, protocol-relative URLs, traversal, control characters, and non-allowlisted notification routes.
- Protected Web routes must fail closed when Supabase auth configuration is absent, while public/auth pages remain renderable with clear messaging.
- Preserve the full validated intended path and query through sign-in, sign-up, callback, middleware, and post-auth; never trust raw client-supplied redirects.
- Reuse the existing sanitized Markdown renderer for Academy article content; do not introduce unsafe HTML rendering.
- Keep existing design tokens, navigation conventions, labels, and responsive behavior. Do not redesign screens.
- Keep prior Batch A/B changes intact, including mobile safe Markdown, shared mobile API error handling, and the Metro React-resolution fix.

## 6. Verification and reporting

- Run the narrowest relevant checks first, then the required workspace checks from the approved plan.
- Report exact commands, exit codes, pass/fail counts, and limitations. Never claim a check passed without observing its result.
- Distinguish product failures from sandbox/environment failures. `spawn EPERM` and failure to write build metadata are environment restrictions, not evidence that application tests failed.
- Before closure, run the relevant tests, typecheck, lint, build, guardrail drift check, and diff hygiene checks when the active plan requires them and permitted write access exists.
- Update the Phase 5 parity/closure report only with observed evidence. Clearly label unexecuted mutating journeys, real provider/channel tests, and release builds as not verified.
- Keep the working tree untouched outside the approved file list. Report any unrelated failures separately.

## 7. Session-start snapshot (refresh from current files; do not treat as permanent)

- Branch: `main`; HEAD at inspection: `d745d23f37d52dbeefa71cbef47bdcb24804fdca`.
- Prior completed documents: Phase 5.0 discovery and Phase 5.1 Batches A and B.
- Active approved proposal: `docs/plans/phase5-1c-web-parity-and-5-1-closure.json`; approval: `.guardrails/approvals/phase5-1c-web-parity-and-5-1-closure.json`.
- At inspection the proposal hash matched approval `55ec0b980d5e87cc8306c487b4889125ea2166c4ea99b4afb82e587b679a8110`, and the approval expired at `2026-12-21T17:00:49.273Z`; re-check before acting.
- Batch C files were already modified in the working tree, but the Phase 5.1 report had not yet been updated with Batch C evidence. Do not assume Batch C is complete until verified.
- Guardrails drift check passed; `git diff --check` passed. Web test/typecheck attempts in the read-only session were blocked by sandbox restrictions and were not product-test evidence.
- Next action, only within the approved Batch C scope: verify implementation and tests with adequate permissions, fix approved-scope defects, update the Phase 5.1 parity report with honest evidence, then present the closure report and wait for founder approval before Phase 5.2.
- Request elevated permissions only when a specific approved task cannot proceed with existing permissions. Explain the exact commands and operations requiring elevation. Prefer scoped permissions and individual command approval. Full access must not be treated as permission to expand the approved task, access secrets, change production infrastructure, modify guardrails or perform unrelated Git operations.