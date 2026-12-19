# Repository Structure — CreditCompass

Target application repository root: `M:\Durvesh Developments\CreditCompass\creditcompass` (created in Phase 1.3; parent folder contains `agent-guardrails/` and original Stitch export archives).

```text
creditcompass/
├── .github/workflows/       # Authoritative CI (lint, typecheck, test, build, security)
├── .githooks/               # Local convenience git hooks (pre-commit, commit-msg, pre-push)
├── .guardrails/             # Vendored guardrail policy/config (protected)
├── .agents/                 # Antigravity rules & hooks (generated)
├── .opencode/               # OpenCode plugin config (generated)
├── apps/
│   ├── web/                 # Next.js + Tailwind + shadcn/ui
│   ├── mobile/              # Expo + Expo Router (Android)
│   └── api/                 # NestJS + Fastify (/api/v1)
├── packages/
│   ├── contracts/           # Zod schemas & shared API DTOs
│   ├── domain/              # Pure domain rules, score range, INR/en-IN formatters
│   ├── api-client/          # Typed fetch client (timeout + backoff + error shape)
│   └── design-tokens/       # Shared navy/teal palette, spacing, typography tokens
├── db/
│   ├── migrations/          # Drizzle-generated SQL migrations (committed, reviewed)
│   ├── policies/            # PostgreSQL RLS policy definitions & tests
│   └── seeds/               # Synthetic dev seeds only
├── design/
│   ├── web/                 # Read-only copy of Stitch web export (32 screens, Phase 1.10)
│   └── mobile/              # Read-only copy of Stitch Android export (35 screens, Phase 1.10)
├── docs/
│   ├── architecture/        # Phase 1.2 architecture docs (this folder)
│   └── product/             # Phase 1.10 screen inventories & specs
├── AGENTS.md                # Generated root instructions for all coding agents
├── PHASE_1_PLAN.md          # Phase 1 roadmap & checkpoints
├── pnpm-workspace.yaml
├── turbo.json
└── tsconfig.base.json
```

## Boundary Rules
1. `packages/domain` has zero I/O and zero framework imports (no NestJS, Next.js, Expo, or DB drivers).
2. Apps import shared packages via workspace package names, never relative `../../packages/...` traversal.
3. Original Stitch exports under `design/` are read-only design references.
4. No empty placeholder directories are created until their owning subphase begins.
