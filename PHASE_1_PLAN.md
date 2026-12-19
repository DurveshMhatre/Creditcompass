# CreditCompass — Phase 1 Implementation Plan

**Product**: CreditCompass
**Tagline**: "Understand your credit. Navigate towards better credit health."
**Repository Root**: `M:\Durvesh Developments\CreditCompass\creditcompass` (child application repository; parent directory holds `agent-guardrails/` and original Stitch source exports).
**Status**: Phase 1 complete (1.1–1.12 verified; see `docs/PHASE_1_COMPLETION_REPORT.md`). Pending founder initial commit & Phase 2 kickoff.

---

## 1. Guiding Principles

- **No microservices**: Single modular NestJS monolith (Fastify adapter) backed by PostgreSQL.
- **No premature infrastructure**: No Redis, Kafka, Kubernetes, service mesh, or load balancers in Phase 1.
- **Honest data boundaries**: No CIBIL/Experian/Equifax/CRIF bureau API access exists. Every score and report view clearly identifies its source (`user_provided`, `illustrative`, `app_calculated`, or future `bureau_provided`).
- **All 35 Android screens are mandatory product scope** (implemented in later phases); Phase 1 inventories, specifies, and builds the foundation only.
- **India-first localisation**: Default `IN`, `INR`, `₹`, `en-IN`, `Asia/Kolkata`, `DD/MM/YYYY`, Indian numbering system, `+91`, integer paise storage, centralised score range `300–900`.

---

## 2. Subphase Execution Plan

| Subphase | Deliverable | Verification Gate |
| :--- | :--- | :--- |
| **1.1** | Discovery report, toolchain check, Stitch export counts (**35** Android, **32** Web) | Done & approved |
| **1.2** | `PHASE_1_PLAN.md` + 6 docs under `docs/architecture/` | Founder approval (current gate) |
| **1.3** | Initialize Git in child app repo, `.gitignore`, `.gitattributes`, `.nvmrc`, controlled `CreditPath` → `CreditCompass` rename | `git status --short`, `git diff --check`, parent files untouched |
| **1.4** | Vendor/configure `agent-guardrails`, `AGENTS.md`, Antigravity + OpenCode configs, `.githooks/` (relative paths where supported) | `guard sync --check` + `guard doctor` |
| **1.5** | `pnpm` + minimal Turborepo monorepo (`apps/{web,mobile,api}`, `packages/{contracts,domain,api-client,design-tokens}`) | All 3 apps resolve shared packages and start |
| **1.6** | NestJS (Fastify) bootstrap, Zod env validation, Drizzle ORM, restricted DB role, `/healthz` + DB health | API & DB health verified (plus DB-down case) |
| **1.7** | Supabase Auth flow, JWT verification in NestJS, non-superuser RLS with transaction-scoped `SET LOCAL` | Security tests: missing/invalid/expired JWT, User A vs User B |
| **1.8** | Walking skeleton: `GET /api/v1/ping` consumed by Web & Android via shared contract | 5 failure scenarios verified |
| **1.9** | `packages/domain` India localisation formatters (`INR`, `en-IN`, `Asia/Kolkata`), central `300–900` constant, source-aware score model | Unit tests pass |
| **1.10** | Read-only Stitch export intake into `design/{web,mobile}/`; `docs/product/android-screen-inventory.md` (35 screens) & `web-screen-inventory.md` (32 screens) | Exact counts verified; A/B/C/D classification |
| **1.11** | GitHub Actions CI (`--frozen-lockfile`, lint, typecheck, test, build, gitleaks, semgrep, squawk, guardrails check) | CI green on target branch |
| **1.12** | Final audit & `docs/PHASE_1_COMPLETION_REPORT.md` | Founder handover sign-off |

---

## 3. Out of Scope for Phase 1

- Building the 35 Android product screens or full web product screens.
- Credit bureau / Account Aggregator integrations or fabricated official scores.
- AI coaching / LLM backend implementation.
- Real lender integrations, payment gateways, or push/email delivery infrastructure.
- Production deployment, Kubernetes, Redis, Kafka, or microservices.

---

## 4. Risks & Mitigations

| Risk | Mitigation |
| :--- | :--- |
| Windows path contains space (`M:\Durvesh Developments\CreditCompass`) | Quote all paths in scripts/hooks; test with space-containing temp fixtures. |
| Docker Desktop `0xc000012d` (paging file too small) | Increase Windows paging file + optional `.wslconfig` `memory=4GB`; restart before Phase 1.6 DB tests. |
| Expo Metro shared-package resolution quirks | Test all 3 consumers (`web`, `mobile`, `api`) immediately in Phase 1.5 before expanding packages. |
| Absolute paths in generated guardrail hooks | Use relative/vendored runner paths inside the app repo in Phase 1.4. |
| Nested `.git` inside `M:\Durvesh Developments\CreditCompass` | Confirm whether root repo stays at `M:\Durvesh Developments\CreditCompass\.git` and ignore app repo dir, or keep strictly separated. |
