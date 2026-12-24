# Implementation notes — fix AI Coach raw JSON replies

Blocked on guardrail approval: `.guardrails/approvals/fix-ai-coach-json-response.json` does not exist yet.
After approval, apply the changes below.

## Root cause

- `apps/api/src/modules/ai/ai.controller.ts` stores `routed.content` verbatim for assistant chat messages.
- `buildCoachSystemPrompt()` in `ai-safety.service.ts` does not forbid JSON/code-fenced replies.
- If a provider/model returns a JSON payload (bare or fenced), the web and mobile chat UIs render it as raw JSON text.

## Changes

### `apps/api/src/modules/ai/safety/ai-safety.service.ts`

1. Bump `AI_PROMPT_VERSION` to `'2026.12.2'`.
2. In `buildCoachSystemPrompt()`, add a rule:
   `- Reply in plain readable text only (simple Markdown bullets are fine). NEVER return JSON, code fences, XML, or HTML.`
3. Export `normalizeCoachReply(raw: string): string`:
   - Trim input; return empty unchanged.
   - Strip a whole-response Markdown fence (```` ```json ... ``` ````).
   - Only process content that looks like a JSON object/array (`^[\[{]` and `[\]}]$`); otherwise return original prose unchanged.
   - `JSON.parse`; on parse failure return original.
   - For objects, prefer human text keys in order: `answer`, `response`, `reply`, `message`, `text`, `content`, `output`, `explanation`, `guidance`, `summary`.
   - For arrays/content blocks (`{ type: 'text', text: '...' }`), join text.
   - For unknown JSON objects/arrays, recursively humanize to readable `Key: value` / newline text (depth cap 4).
   - Recursively normalize JSON strings returned inside a chosen key.
   - Fall back to original only if nothing readable can be extracted.

### `apps/api/src/modules/ai/ai.controller.ts`

1. Import `normalizeCoachReply` from `./safety/ai-safety.service.js`.
2. In `serializeMessage()`, normalize assistant content on read for legacy rows:
   `const content = row.role === 'assistant' ? normalizeCoachReply(row.content) : row.content;`
3. In `sendMessage()`, normalize before persisting:
   `content: normalizeCoachReply(routed.content),`

### `apps/api/test/phase4-ai.test.mjs`

Import `normalizeCoachReply` and add tests:
- plain prose unchanged
- bare JSON `{"answer":"..."}` -> readable text
- fenced JSON -> readable text
- OpenAI-style content block array joined
- unknown JSON object humanized to `Key: value` lines
- malformed JSON-looking text returned unchanged
- `buildCoachSystemPrompt` forbids raw JSON replies

## Verification

From `creditcompass`:

```
pnpm --filter @creditcompass/api build
pnpm --filter @creditcompass/api test
pnpm --filter @creditcompass/api typecheck
```
