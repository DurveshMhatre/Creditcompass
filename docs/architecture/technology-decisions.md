# Technology Decisions — CreditCompass

| Area | Decision | Rationale |
| :--- | :--- | :--- |
| **Architecture** | Modular Monolith | Simplest architecture for a solo founder + strict deadline. Zero distributed-system overhead. |
| **Monorepo** | `pnpm` + minimal Turborepo | Fast, strict dependency resolution; single TypeScript toolchain without heavy orchestration. |
| **Runtime** | Node.js LTS (`>=24.20.0`), pinned via `.nvmrc` | Consistent behavior between Windows dev and Linux CI. |
| **Web** | Next.js + React + TypeScript + Tailwind CSS + shadcn/ui | Strong SSR/routing support, mature accessibility primitives, clean responsive web UI. |
| **Android** | React Native + Expo + Expo Router + TypeScript | Native mobile components matching Stitch reference designs; SecureStore for auth tokens. |
| **API** | NestJS + Fastify adapter + REST `/api/v1` | Structured DI/module boundaries with low overhead and fast startup. |
| **Database** | PostgreSQL + Drizzle ORM + SQL migrations | Type-safe SQL, explicit migration files committed to Git, native RLS support. |
| **Auth** | Supabase Auth (Web + Android) + JWT verification in NestJS | Managed auth lifecycle without building custom password/token cryptography. |
| **Contracts** | Zod schemas (`packages/contracts`) | Runtime validation + static TS types from one source. |
| **Security & Quality** | `gitleaks`, `semgrep`, `squawk`, `agent-guardrails` | Automated secret scanning, SAST, migration linting, and agent tool guardrails. |

## Deferred / Explicitly Excluded in Phase 1
- Microservices, Kubernetes, Redis, Kafka, service mesh, load balancers.
- Bureau / Account Aggregator SDKs and LLM/AI coach providers.
- Multi-language translations beyond English structure readiness.
