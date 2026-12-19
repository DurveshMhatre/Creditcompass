# System Overview — CreditCompass

**Tagline**: "Understand your credit. Navigate towards better credit health."

---

## 1. Architecture Diagram

```mermaid
flowchart LR
    Web["Web App (Next.js + Tailwind + shadcn/ui)"]
    Mobile["Android App (Expo + Expo Router)"]
    Auth["Supabase Auth (Email / OAuth)"]
    API["NestJS API (Fastify, /api/v1)"]
    DB[("PostgreSQL (Drizzle ORM + RLS)")]
    FutureBureau["Future Authorised Bureau Adapter (Not in v1)"]

    Web -->|"Sign in / Session"| Auth
    Mobile -->|"Sign in / Session"| Auth
    Web -->|"HTTPS + Bearer JWT"| API
    Mobile -->|"HTTPS + Bearer JWT"| API
    API -->|"Verify JWT (JWKS / Signature)"| Auth
    API -->|"Restricted Role + SET LOCAL"| DB
    API -.->|"Boundary Interface Only"| FutureBureau
```

---

## 2. Component Responsibilities

| Component | Responsibility | Must NOT Do |
| :--- | :--- | :--- |
| **Web (`apps/web`)** | Next.js UI, Supabase Auth session handling, calls NestJS `/api/v1` via `packages/api-client`, loading/empty/error/retry states. | Never hold service-role keys, DB credentials, or direct privileged DB access. |
| **Android (`apps/mobile`)** | Native React Native (Expo Router) UI rebuilt from Stitch designs, SecureStore session storage, calls NestJS `/api/v1` via `packages/api-client`. | Never embed Stitch HTML in a WebView as a substitute for native components; never hold privileged keys. |
| **API (`apps/api`)** | NestJS + Fastify monolith. Verifies Supabase JWT, validates requests with Zod contracts, enforces authorization, executes business logic from `packages/domain`, accesses PostgreSQL via Drizzle using a restricted role. | Never trust `userId` from request body/query/custom headers; never bypass RLS for ordinary user requests. |
| **Database (PostgreSQL)** | Stores user-managed accounts, score snapshots, history, reminders, educational content, and idempotency/audit records with Row-Level Security (RLS). | Never run API traffic as superuser or `BYPASSRLS`. |
| **Supabase Auth** | Registration, login, password reset, session tokens. | Not used as a bypass around NestJS business rules. |

---

## 3. Shared Packages (Minimal, Justified Reuse)

- **`packages/contracts`**: Zod schemas and TypeScript DTO types shared by API, Web, and Mobile.
- **`packages/domain`**: Pure TypeScript domain constants (`SCORE_RANGE = 300..900`, `IN` / `INR` / `en-IN` / `Asia/Kolkata`), integer paise helpers, locale-aware formatters, and score-source enums. Zero I/O, zero framework imports.
- **`packages/api-client`**: Thin typed HTTP client consuming `packages/contracts` (timeout, retry/backoff, uniform error shape).
- **`packages/design-tokens`**: Color, spacing, typography tokens aligned with the navy/teal Stitch direction.

---

## 4. Critical Data Boundary (Future Bureau Integration)

No authorised CIBIL/TransUnion, Experian, Equifax, or CRIF High Mark API access exists today.
All credit data in v1 originates from:
1. User-entered accounts, liabilities, payments, and score snapshots.
2. Documented application calculations (clearly labelled as estimates/educational indicators).
3. Clearly labelled illustrative sample data and backend-served educational content.

Future bureau access will sit behind a dedicated port/adapter interface inside `apps/api` so no UI or domain module assumes live bureau connectivity.
