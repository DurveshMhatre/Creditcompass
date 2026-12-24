# CreditCompass — Phase 4 Completion Report

**Project:** CreditCompass — *Understand your credit. Navigate towards better credit health.*
**Repository:** `M:\Durvesh Developments\CreditCompass\creditcompass`
**Branch:** `main`
**Date:** 20 December 2026

---

## 1. Executive Summary

Phase 4 delivered the **AI Credit Coach** end-to-end as a server-side, privacy-gated assistant across `@creditcompass/contracts`, `@creditcompass/api-client`, `@creditcompass/api` (NestJS + Fastify + Drizzle), PostgreSQL migrations and RLS policies, Web (Next.js 15), and Android (Expo Router):

1. **Provider-independent AI routing** — Groq primary + OpenRouter fallback through a shared OpenAI-compatible adapter with bounded retries, exponential backoff, `Retry-After` handling, request timeouts, and sanitised error categories.
2. **Consent-based personalisation** — educational mode by default; personalised context requires explicit user consent and an explicitly approved provider.
3. **AI Credit Coach chat** — conversation CRUD, message history, safe input inspection, Credit Academy grounding, provider/model attribution, daily quota enforcement, message feedback, and graceful unavailable/degraded states.
4. **AI improvement plans** — structured plan generation with user-approved actions that can be added to the existing Action Tracker (`credit_actions` + `credit_action_history`).
5. **Safety, privacy & honest-data controls** — prompt-injection screening, sensitive-value redaction, retrieved-content sanitisation, privacy-safe usage logs, deterministic Credit Health remains authoritative, and no API keys in clients.
6. **Chat presentation fixes** — raw JSON model replies are normalised into readable text on write and read; Web assistant replies render sanitised GitHub Flavored Markdown; system instructions are tuned for concise mobile/chat-friendly formatting.

---

## 2. Delivered Scope

### 2.1 Server-Side Provider Layer

- `apps/api/src/modules/ai/ai-provider.interface.ts` — shared adapter contract, provider names (`groq`, `openrouter`), usage metadata, and typed `AiProviderError` categories.
- `apps/api/src/modules/ai/providers/openai-compat.provider.ts` — OpenAI-compatible HTTP adapter with abort/timeout support, optional JSON response format, Retry-After parsing, and safe error classification (`rate_limit`, `auth_error`, `invalid_model`, `server_error`, `timeout`, `network_error`, `malformed_response`, `cancelled`, `unconfigured`).
- `apps/api/src/modules/ai/routing/provider-router.service.ts` — primary/fallback routing, retry backoff, availability summary, and strict block on sending personalised context to unapproved providers.
- `apps/api/src/app.module.ts` — wires both provider adapters, `ProviderRouterService`, and `AI_RUNTIME_LIMITS`.
- `apps/api/src/config/env.ts` + `apps/api/.env.example` — Zod-validated, server-only AI configuration:
  - `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_BASE_URL`, `GROQ_ALLOW_PERSONALIZED`
  - `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`, `OPENROUTER_BASE_URL`, `OPENROUTER_ALLOW_PERSONALIZED`
  - `AI_PRIMARY_PROVIDER`, `AI_FALLBACK_PROVIDER`, `AI_PROVIDER_FALLBACK_ENABLED`
  - `AI_REQUEST_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MAX_OUTPUT_TOKENS`, `AI_MAX_CONTEXT_TOKENS`, `AI_DAILY_USER_LIMIT`

### 2.2 AI Credit Coach API (`/api/v1/ai`)

All endpoints are JWT-protected and execute inside `DatabaseService.withUserContext(...)` with transaction-local `SET LOCAL app.current_user_id`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/v1/ai/status` | Provider availability, primary/fallback provider, consent state, daily quota usage/limit. |
| `PUT` | `/api/v1/ai/consent` | Store/update per-user personalised-context consent. |
| `GET` | `/api/v1/ai/conversations` | List the authenticated user's conversations. |
| `POST` | `/api/v1/ai/conversations` | Create a conversation (`educational` or `personalized`). |
| `PATCH` | `/api/v1/ai/conversations/:id` | Rename a conversation. |
| `DELETE` | `/api/v1/ai/conversations/:id` | Delete a conversation (cascades messages/feedback). |
| `GET` | `/api/v1/ai/conversations/:id/messages` | List conversation messages. |
| `POST` | `/api/v1/ai/conversations/:id/messages` | Send a message and receive the assistant reply (or blocked/failed state). |
| `POST` | `/api/v1/ai/messages/:id/feedback` | Upsert `helpful` / `not_helpful` feedback for an owned assistant message. |
| `GET` | `/api/v1/ai/plans` | List generated improvement plans. |
| `POST` | `/api/v1/ai/plans/generate` | Generate a structured educational plan from a goal. |
| `POST` | `/api/v1/ai/plans/:id/accept` | Accept selected plan actions into the Action Tracker. |

**Chat behaviour implemented in `ai.controller.ts`:**

- Backend-enforced consent gate: a personalised request falls back to educational mode unless `ai_consents.personalized_context_enabled = true` and the selected mode is `personalized`.
- Daily quota check against `ai_usage_logs` since start of UTC day; over-limit returns HTTP `429` with `AI_QUOTA_EXCEEDED`.
- Input safety screening runs before any provider call. Blocked messages are persisted with `status = 'safety_blocked'` alongside a safe refusal message.
- Credit Academy grounding retrieves up to 2 published article summaries by keyword match and sanitises snippets before placing them in a delimited context block.
- Personalised context is assembled only from user-owned data and includes the authoritative deterministic Credit Health band (never a fabricated 300–900 bureau score), non-sample account utilisation, latest user-entered score source, open report issues, and open actions.
- Conversation history sent to the provider is limited to the most recent 8 completed messages (reversed into chronological order).
- Every provider call writes a privacy-safe `ai_usage_logs` row (no raw prompts or financial context).
- Provider failures are caught and returned as a persisted `failed` assistant message plus a safe user-facing message; non-AI features remain unaffected.

**Improvement plans:**

- `buildPlanSystemPrompt()` requests validated JSON with `title`, `summary`, `observations`, and up to 5 `actions` (`title`, `description`, `priority`, `timeframe`, `category`).
- Generated plans are stored as `draft` in `ai_plans`.
- Accepting plan actions inserts real `credit_actions` rows with `credit_action_history` entries, marks each accepted proposal with its `actionId`, and sets the plan to `active`.
- Provider/JSON failures return HTTP `503` with `AI_PLAN_UNAVAILABLE` and guidance to use deterministic Recommendations/Action Tracker.

### 2.3 Database Migration & RLS

- `db/migrations/0009_ai_coach.sql` creates six tables:
  - `ai_consents` — per-user consent flag and timestamp.
  - `ai_conversations` — user-owned conversations with mode (`educational` / `personalized`).
  - `ai_messages` — user-owned messages with role/status checks, provider/model, context summary, academy refs, prompt version, and cascade FK to conversation.
  - `ai_message_feedback` — unique `(user_id, message_id)` rating with comment.
  - `ai_plans` — generated plan metadata and JSONB observations/proposed actions.
  - `ai_usage_logs` — privacy-safe operational metadata for quota/observability.
- `db/policies/010_ai_coach_rls.sql` grants least-privilege DML to `creditcompass_app` and enables + forces RLS on all six tables:
  - Owner isolation via `user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid`.
  - `ai_messages` `WITH CHECK` additionally requires `EXISTS` ownership of the parent `ai_conversations` row.
  - `ai_message_feedback` `WITH CHECK` additionally requires `EXISTS` ownership of the parent `ai_messages` row.

### 2.4 Contracts & API Client

- `packages/contracts/src/index.ts` adds Zod schemas/types for AI availability, consent, conversations, messages, academy references, feedback, plans, plan actions, plan generation, and plan acceptance.
- `packages/api-client/src/index.ts` adds typed methods:
  - `getAiAvailability`, `updateAiConsent`
  - `listAiConversations`, `createAiConversation`, `renameAiConversation`, `deleteAiConversation`
  - `getAiMessages`, `sendAiMessage`, `submitAiFeedback`
  - `listAiPlans`, `generateAiPlan`, `acceptAiPlanActions`

### 2.5 Web Experience

- `apps/web/src/app/coach/page.tsx` — full `/coach` workspace:
  - Provider readiness badge, daily quota display, consent toggle, Educational/Personalised mode selector.
  - Conversation creation, selection, deletion, suggested topics, and message thread.
  - Assistant metadata: provider attribution, context summary, Credit Academy guide links, and helpful/not-helpful feedback.
  - Improvement Plans view with goal input, plan list, proposed actions, and “Accept to Tracker” action.
  - Graceful error banner and unavailable-provider messaging.
- `apps/web/src/components/MarkdownContent.tsx` — sanitised GFM rendering using `react-markdown`, `remark-gfm`, `rehype-raw`, and `rehype-sanitize`, with Tailwind styling for headings, paragraphs, lists, links, code, blockquotes, tables (horizontally scrollable), and rules.
- `apps/web/src/components/AppShell.tsx` and `apps/web/src/app/dashboard/page.tsx` — AI Credit Coach navigation entry and dashboard tile.
- `apps/web/package.json` + `pnpm-lock.yaml` — added `react-markdown`, `remark-gfm`, `rehype-raw`, and `rehype-sanitize`.

### 2.6 Android Experience

- `apps/mobile/app/coach.tsx` — AI Coach screen with readiness badge, consent switch, chat thread, message composer, loading/error states, and API client integration.
- `apps/mobile/app/dashboard.tsx` and `apps/mobile/app/_layout.tsx` — AI Credit Coach tile and stack route.
- Current mobile scope is intentionally lighter than Web (see Known Limitations).

### 2.7 CI Updates

- `.github/workflows/ci.yml` (`rls-integration` job) now applies **all** migrations `0000`–`0009` and **all** RLS policies `001`–`010`, then runs `pnpm --filter @creditcompass/api run test:rls`.
- Migration lint step uses `npx --yes squawk-cli --exclude require-concurrent-index-creation db/migrations/*.sql`.
- `@creditcompass/api` test scripts include `phase4-ai.test.mjs` in `test` and `ai-rls.test.mjs` in `test:rls`.

---

## 3. AI Safety, Privacy & Honesty Controls

- **Server-only provider secrets:** API keys exist only in `apps/api/.env`/runtime config; no AI provider keys are exposed to Web or Android client bundles. `.env.example` contains placeholders only.
- **Consent & provider privacy gate:** personalised data is only assembled when user consent is enabled, and the router refuses to send personalised data to any provider whose `*_ALLOW_PERSONALIZED` flag is false (default `false`).
- **Prompt-injection defence:** `inspectUserMessageSafety()` blocks known injection patterns (`ignore previous instructions`, system-prompt/secret extraction, role override, security/RLS/consent bypass attempts) and redacts card numbers, CVVs, OTPs, UPI PINs, and password-like values before persistence/provider use.
- **Untrusted retrieved content:** `sanitizeRetrievedText()` strips spoofed `<system>`, `<developer>`, `<assistant>`, and `<instructions>` tags from Academy snippets before injecting them into prompts.
- **Prompt hardening & versioning:** `AI_PROMPT_VERSION = '2026.12.3'`, with explicit rules against claiming official bureau scores, guaranteeing score increases, asking for secrets, revealing system prompts, returning raw JSON/HTML, or using wide Markdown tables/raw `<br>`.
- **Raw JSON reply normalisation:** `normalizeCoachReply()` unwraps fenced/bare JSON model output and humanises keyed content into readable text. It is applied when persisting assistant replies and when serialising legacy rows on read.
- **Safe Web rendering:** assistant Markdown is rendered with `rehype-sanitize`; raw HTML is sanitised rather than injected.
- **Honest data boundaries:**
  - AI is strictly educational; deterministic `evaluateCreditHealth()` remains authoritative for Credit Health bands.
  - Sample accounts (`is_sample = true`) are excluded by the deterministic domain calculation used for context.
  - User-entered scores are labelled as `user_provided` and explicitly marked “NOT verified bureau”.
  - No credit-score increase or loan approval is guaranteed.
- **Privacy-safe observability:** `ai_usage_logs` stores feature, provider, model, status, error category, fallback flag, latency, token counts, and prompt version only — never raw prompts or user financial context.
- **Ownership isolation:** cross-user conversation/message/plan/message-feedback lookups return `404` and database RLS enforces owner isolation including parent-row `EXISTS` checks.

---

## 4. Files Created / Modified (Key Additions)

### API

- `apps/api/src/modules/ai/ai-provider.interface.ts`
- `apps/api/src/modules/ai/ai.controller.ts`
- `apps/api/src/modules/ai/providers/openai-compat.provider.ts`
- `apps/api/src/modules/ai/routing/provider-router.service.ts`
- `apps/api/src/modules/ai/safety/ai-safety.service.ts`
- Modified: `apps/api/src/app.module.ts`, `apps/api/src/config/env.ts`, `apps/api/src/db/schema.ts`, `apps/api/.env.example`, `apps/api/package.json`

### Database

- `db/migrations/0009_ai_coach.sql`
- `db/policies/010_ai_coach_rls.sql`

### Shared Packages

- Modified: `packages/contracts/src/index.ts`, `packages/api-client/src/index.ts`

### Web

- `apps/web/src/app/coach/page.tsx`
- `apps/web/src/components/MarkdownContent.tsx`
- Modified: `apps/web/src/app/dashboard/page.tsx`, `apps/web/src/components/AppShell.tsx`, `apps/web/package.json`, `pnpm-lock.yaml`

### Android

- `apps/mobile/app/coach.tsx`
- Modified: `apps/mobile/app/dashboard.tsx`, `apps/mobile/app/_layout.tsx`

### Tests, CI & Planning Docs

- `apps/api/test/phase4-ai.test.mjs` — 6 mocked Phase 4 tests (provider routing/fallback, personalised provider block, injection/redaction, retrieved-text sanitation + prompt rules, JSON reply normalisation).
- `apps/api/test/ai-rls.test.mjs` — live PostgreSQL RLS isolation test for AI conversations/messages (with consent/plan cleanup).
- Modified: `.github/workflows/ci.yml`
- Guardrail proposals/proposals notes under `docs/plans/`:
  - `fix-ai-coach-json-response.json` + `fix-ai-coach-json-response-impl.md`
  - `ai-coach-markdown-formatting.json`

---

## 5. Verification Results (Exact Outputs)

Run from `M:\Durvesh Developments\CreditCompass\creditcompass` on 20 December 2026:

| Check | Command | Result |
|---|---|---|
| Workspace Build | `corepack pnpm -r run build` | **Passed** (scope 7 projects; API, Web, Mobile, domain, design-tokens, contracts, api-client all `Done`; Next.js `✓ Compiled successfully in 19.2s`, `✓ Generating static pages (27/27)`) |
| Workspace Typecheck | `corepack pnpm -r run typecheck` | **Passed** (7/7 `Done`, exit 0) |
| Workspace Lint | `corepack pnpm -r run lint` | **Passed** (7/7 `Done`, exit 0) |
| Unit & Security Tests | `corepack pnpm -r run test` | **Passed** (59/59: `domain` 16/16, `contracts` 4/4, `api-client` 6/6, `api` 33/33 incl. Phase 4 `phase4-ai.test.mjs` 6/6; exit 0) |
| SQL Migration Lint | `npx --yes squawk-cli --exclude require-concurrent-index-creation db/migrations/*.sql` | **Passed** — `Found 0 issues in 10 files 🎉` (exit 0) |
| Guardrails Drift | `node .guardrails/toolkit/bin/guard.mjs sync --check` | **Passed** — `sync --check: OK (no drift)` (exit 0) |
| Live PostgreSQL RLS (`test:rls`) | `corepack pnpm --filter @creditcompass/api run test:rls` | **Pending / not run in this session** — requires DB environment with migration `0009` and policy `010` applied; `ai-rls.test.mjs` is included in the `test:rls` script. |

**Mocked Phase 4 test coverage (`apps/api/test/phase4-ai.test.mjs`):**

- Primary Groq provider succeeds without fallback.
- Groq `429` rate limit falls back to OpenRouter (`fallbackUsed = true`).
- Personalised context is blocked for providers without `allowPersonalizedData`.
- Prompt-injection attempt is blocked; OTP/CVV values are redacted.
- Retrieved Academy content strips spoofed prompt tags; system prompt forbids raw JSON, wide Markdown tables, and raw `<br>`.
- `normalizeCoachReply()` leaves prose unchanged and unwraps/humanises fenced JSON, decoded JSON, OpenAI-style content-block arrays, nested JSON strings, and unknown keyed objects while leaving malformed JSON-looking text unchanged.

---

## 6. Critical Fixes & Operational Notes

1. **Raw JSON replies in AI Coach chat** — Models occasionally returned bare or fenced JSON, which the chat UIs displayed verbatim. Added deterministic `normalizeCoachReply()` in `ai-safety.service.ts`, applied it when persisting assistant messages and when serialising existing rows in `ai.controller.ts`, hardened the coach prompt, and added unit coverage.
2. **AI Coach Markdown rendering on Web** — Assistant replies previously rendered as pre-wrapped plain text. Added `MarkdownContent.tsx` with GFM + sanitised HTML rendering, replaced the raw text bubble in `apps/web/src/app/coach/page.tsx`, installed required Web dependencies, and updated the prompt to prefer short paragraphs, bullets, and bold lead-ins while avoiding wide tables/raw HTML.
3. **Next.js `.next` cache corruption incident (operational)** — Running `next build` while `next dev` was active overwrote `.next` and produced `Cannot find module './73.js'`. Resolved operationally by stopping dev processes, removing `apps/web/.next`, and restarting the dev server cleanly. No source-code workaround was required.

---

## 7. Known Limitations & Deferred Scope

- **Live provider credentials not exercised in this session:** all provider tests are mocked; real Groq/OpenRouter calls require server-side API keys configured in `apps/api/.env`.
- **No provider approved for personalised data by default:** `GROQ_ALLOW_PERSONALIZED` and `OPENROUTER_ALLOW_PERSONALIZED` default to `false`; enabling either requires an explicit privacy decision.
- **Hosted DB migration/RLS verification pending:** `0009_ai_coach.sql` and `010_ai_coach_rls.sql` still need to be applied to the target Supabase/local database, followed by the full `test:rls` run (9 suites including `ai-rls`).
- **Android parity gaps:** `apps/mobile/app/coach.tsx` supports consent toggle and plain-text chat (resuming the first existing conversation), but does not render Markdown, manage multiple conversations, show quota details, submit feedback, or expose improvement-plan generation/acceptance. Web `/coach` supports all of those.
- **Non-streaming responses:** coach replies are request/response; token streaming is not exposed by the API or UIs.
- **Limited provider/grounding scope:** only Groq and OpenRouter OpenAI-compatible adapters exist; Credit Academy grounding is keyword-based snippet retrieval (no embeddings/vector store).
- **CI not yet verified for Phase 4 on GitHub:** Phase 4 changes are currently uncommitted in the working tree; push is required to validate the updated workflow remotely.
- **Carried-over non-Phase-4 items remain:** custom SMTP email setup, Android Google OAuth redirect on `Pixel_8`, local env hygiene (move backend variables out of `apps/mobile/.env` and move `RESEND_API_KEY` out of `apps/web/.env.local`).
- **Out of scope for Phase 4:** real bureau/Account Aggregator integrations, push/email delivery workers, additional LLM vendors, production deployment/APK release pipeline.

---

## 8. Status Breakdown & Handover

### Completed & Verified Locally

- Phase 4 AI Credit Coach backend, provider router/adapters, safety controls, consent/privacy gating, chat/conversation/message/feedback flows, improvement plans with Action Tracker acceptance, contracts, API client, Web `/coach` UI with sanitised Markdown, Android chat screen, migration/RLS files, and unit/security tests.
- Local verification: `build` 7/7, `typecheck` 7/7, `lint` 7/7, `test` 59/59, `squawk` 0 issues in 10 files, `guard sync --check` OK.

### Pending Manual / External Actions (Founder)

1. **Apply Phase 4 SQL in order:**
   - Run `db/migrations/0009_ai_coach.sql`.
   - Run `db/policies/010_ai_coach_rls.sql`.
   - Re-run `corepack pnpm --filter @creditcompass/api run test:rls` against the database and confirm all 9 suites pass (including `ai-rls.test.mjs`).
2. **Configure server-only AI provider keys:** set `GROQ_API_KEY` and/or `OPENROUTER_API_KEY` (plus model/base URL if needed) only in `apps/api/.env` or the API host environment. Keep both `*_ALLOW_PERSONALIZED` flags `false` until privacy review explicitly approves personalised context for that provider.
3. **Verify live AI flows manually:** sign in on Web `/coach` and Android Coach screen, confirm provider-ready badge, send educational chat messages, test consent + personalised mode (only after explicit approval), generate a plan, and accept an action into the Action Tracker.
4. **Commit & push Phase 4 changes** to `main` to verify the updated GitHub Actions pipeline end-to-end.
5. **Optional product docs sync:** update `docs/product/product-specification.md` “future” labels for AI Coach once Phase 4 is accepted/merged.

### Verification Sign-Off

- **Engineering verification:** passed locally for builds, typechecks, lint, 59/59 unit/security tests, SQL lint, and guardrails drift check as recorded above.
- **Founder/hosted verification:** pending for live provider calls, hosted migration/RLS application, and full `test:rls` run.
