# Security Approach — CreditCompass

---

## 1. Authentication & Token Verification Flow

1. User registers or signs in via **Supabase Auth** on Web or Android.
2. Client stores the session securely:
   - **Android (`apps/mobile`)**: `expo-secure-store` (encrypted device storage). Never unencrypted `AsyncStorage`.
   - **Web (`apps/web`)**: Secure, HTTP-only, SameSite-configured cookies where applicable, with CSRF-aware design.
3. Client attaches `Authorization: Bearer <access_token>` to NestJS `/api/v1` requests.
4. **NestJS verifies every protected request**:
   - Validates cryptographic signature (JWKS / Supabase JWT verification).
   - Validates `iss` (issuer), `exp` (expiration), `aud` (audience), and `sub` (user ID).
   - Never trusts a decoded-but-unverified JWT.
   - Never accepts `userId` from request body, query params, or client-supplied headers.

---

## 2. Key Management Boundary

| Allowed in Client Bundles (`NEXT_PUBLIC_*` / `EXPO_PUBLIC_*`) | NEVER Allowed in Client Bundles |
| :--- | :--- |
| Supabase project URL | Supabase service-role / secret key |
| Supabase publishable / anon key | PostgreSQL connection strings & passwords |
| API base URL | Internal job shared secrets / private API keys |

---

## 3. PostgreSQL Row-Level Security (RLS) Backstop

- Ordinary API traffic connects as a **dedicated non-superuser role** (`NOINHERIT`, no `BYPASSRLS`, does not own tables).
- For every authenticated request, NestJS opens a transaction and executes:
  ```sql
  SELECT set_config('app.current_user_id', $1, true); -- transaction-local (SET LOCAL)
  ```
- RLS policies filter every row using `current_setting('app.current_user_id', true)::uuid`.
- Because `is_local = true`, PostgreSQL automatically resets the setting when the transaction ends — **preventing connection-pool leakage between users**.
- Cross-user record lookups return `404 Not Found` (not `403 Forbidden`) to prevent existence enumeration.

---

## 4. API & Logging Hardening

- Single uniform JSON error shape containing a `requestId`; never leak stack traces, SQL, or internal hostnames.
- Logs never include PII, raw tokens, secrets, or financial balances.
- Zod configuration validation at API boot; CORS allowlist; security headers; rate limiting.
- Planned Phase 1.7 security tests: missing token, invalid token, expired token, User A accessing User B's record, privileged key exposure check, and pool-context isolation.

---

## 5. Testing Strategy

- **Unit**: `packages/domain` (formatters, score range, integer paise) & `packages/contracts` (Zod schemas).
- **Integration**: NestJS + real local PostgreSQL (Docker) verifying `/api/v1/ping`, DB-down handling, JWT verification, and RLS isolation with two synthetic users.
- **Static & Supply Chain**: `gitleaks` (secrets), `semgrep` (SAST), `squawk` (migration lint), `agent-guardrails` (`sync --check` + `doctor`).
- **Deployment Note**: CI runs checks only in Phase 1 (no production deployments or destructive DB commands).
