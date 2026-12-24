# CreditCompass – Phase 5.2 Notification Architecture

**Project:** CreditCompass  
**Repository:** `M:\Durvesh Developments\CreditCompass\creditcompass`  
**Branch:** `main`  
**Document date:** 22 December 2026  
**Approval:** `phase5-2-notifications` (proposal SHA-256 `875cc040a2162bbe104e4abcc32e608f97ec37b603be9cb17b8fbe1c76aa6c94`)  
**Status:** Implemented within the approved 31-file scope. Runtime verification on a disposable local PostgreSQL database only; no remote/production database was written to.

---

## 1. Purpose & Scope

Phase 5.2 adds a durable, database-backed notification delivery system on top of the existing Phase 3.4 reminders/notifications tables, without introducing a message broker, Redis, Kafka, or a background microservice:

- a **delivery outbox** (`notification_deliveries`) with claim/lease, bounded retries with exponential backoff, stale-lease recovery, and idempotent enqueue;
- **channel adapters** for in-app (always on), email (config-gated HTTP relay), and Expo push (config-gated);
- **device push tokens** (`device_push_tokens`) registered/unregistered per authenticated user;
- **per-category preference overrides** layered over the existing channel preferences;
- a **background worker** that generates due/upcoming reminder notifications and drains the outbox, while the existing lazy generation path in `GET /api/v1/notifications` is preserved unchanged;
- **Web** channel/category preference UI and delivery feedback on the existing notifications screen;
- **Android** opt-in push registration with rationale, token refresh/upsert, unregister on session end, and tap deep-link routing through the existing safe route allowlist.

Existing Phase 1–4 APIs, modules, the modular monolith, and the Groq-primary/OpenRouter-fallback AI stack are unchanged.

---

## 2. Data Model (additive migration `db/migrations/0010_notification_delivery.sql`)

### 2.1 `device_push_tokens`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | `gen_random_uuid()` |
| `user_id` | uuid NOT NULL | owner; index |
| `platform` | text NOT NULL | CHECK `android`/`ios`/`web` |
| `token` | text NOT NULL | CHECK length 8–512; unique per `(user_id, token)` |
| `device_label` | text NULL | CHECK length <= 80 |
| `is_active` | boolean NOT NULL DEFAULT true | partial index on active rows per user |
| `last_seen_at`, `created_at`, `updated_at` | timestamptz NOT NULL | UTC |

A push token is **routing metadata only** and is never used to authorize data access.

### 2.2 `notification_deliveries` (outbox)

| Column | Type | Notes |
| --- | --- | --- |
| `id` | uuid PK | |
| `user_id` | uuid NOT NULL | owner; index |
| `notification_id` | uuid NOT NULL | FK → `notifications(id)` `ON DELETE CASCADE` |
| `channel` | text NOT NULL | CHECK `in_app`/`email`/`push` |
| `status` | text NOT NULL DEFAULT `pending` | CHECK `pending`/`claimed`/`sent`/`failed`/`skipped` |
| `attempts` | integer NOT NULL DEFAULT 0 | CHECK `0 <= attempts <= max_attempts` |
| `max_attempts` | integer NOT NULL DEFAULT 3 | CHECK 1–10 |
| `next_attempt_at` | timestamptz NOT NULL | partial index for `pending` rows |
| `claimed_at`, `claimed_by`, `lease_expires_at` | nullable | partial index on `claimed` leases |
| `last_error` | text NULL | CHECK length <= 500 |
| `sent_at` | timestamptz NULL | |
| `created_at`, `updated_at` | timestamptz NOT NULL | |

`UNIQUE (notification_id, channel)` makes enqueue idempotent per notification and channel.

### 2.3 `notification_preferences.category_preferences`

`jsonb NOT NULL DEFAULT '{}'` added with `ADD COLUMN IF NOT EXISTS`. Shape:

```json
{ "reminder_due": { "inApp": false, "email": true, "push": false } }
```

Missing category or channel entry means "inherit the channel default". Sanitization in `apps/api/src/notifications/notification-preferences.ts` drops unknown categories, unknown channels, and non-boolean values.

### 2.4 Migration safety

- Additive only: new tables, new indexes, one nullable/backed-by-default column, and `CREATE OR REPLACE FUNCTION`. No table drop, column rewrite, or data backfill.
- `IF NOT EXISTS` / `CREATE OR REPLACE` throughout; re-running both `0010` and `011` on the disposable database succeeded with exit 0.
- `SET lock_timeout = '2s'` and `SET statement_timeout = '10s'` follow the existing migration convention.
- `squawk` reports only warnings (same classes that existing migration `0007` already emits); no errors.

---

## 3. Outbox State Machine

```
pending ──claim──▶ claimed ──success──▶ sent
   ▲                  │
   │                  ├─ retryable failure (attempts < max_attempts) ──▶ pending (next_attempt_at = now + backoff)
   │                  ├─ non-retryable / attempts exhausted ───────────▶ failed
   │                  └─ channel disabled / no recipient / unknown ───▶ skipped
   └──── lease expires (worker crash) ──── claimed (reclaimable)
```

- **Claim**: `claim_notification_deliveries(limit, worker, lease_seconds)` selects due `pending` rows and `claimed` rows whose lease expired, uses `FOR UPDATE SKIP LOCKED`, sets `status = claimed`, `claimed_at = now()`, `claimed_by`, `lease_expires_at`, and increments `attempts`.
- **Complete**: `complete_notification_delivery(id, status, error, retry_after_seconds)` finalizes the row, clears claim columns, sets `sent_at` on success, and schedules `next_attempt_at` for retries. Errors are truncated to 500 chars and passed through `sanitizeChannelReason` (control characters stripped).
- **Exhaustion sweep**: `fail_exhausted_notification_deliveries()` fails any `pending`/`claimed` row with `attempts >= max_attempts` so a crash loop cannot spin forever.
- **Backoff**: `retryDelaySeconds(attempts, base)` = `min(base * 2^(attempts-1), 86400)`. Defaults: base 60s, max attempts 3.
- **Delivery-time re-check**: before sending, the service reloads the notification and the user's preferences under the owner's RLS context. If the channel was disabled after enqueue, the delivery is marked `skipped` with `channel_disabled` instead of being sent.

---

## 4. Worker (`NotificationWorkerService`)

- Disabled by default (`NOTIFICATION_WORKER_ENABLED=false`). Local development, tests, and CI never start network sends implicitly.
- Interval (default 30s, min 5s, unref'd timer), single-flight guard (`running`) so overlapping ticks are skipped inside one process.
- One tick:
  1. `fail_exhausted_notification_deliveries()`;
  2. `list_due_reminder_candidates(limit)` → active reminders whose `next_due_date` is within `remind_days_before`;
  3. per candidate, inside `withUserContext(userId)` (RLS enforced): skip if the user disabled in-app generation (matching the existing lazy path), else insert the notification with the same dedupe key and wording as the lazy path (`ON CONFLICT DO NOTHING`), then enqueue missing channel deliveries;
  4. `NotificationDeliveryService.processBatch()` claims and dispatches due deliveries;
  5. logs counts only: `generated/enqueued/claimed/sent/skipped/retried/failed/errors`. No titles, tokens, amounts, or user ids are logged.
- Multi-instance safety comes from `SKIP LOCKED` + leases: two API instances can run workers concurrently without double-claiming a row. A crashed worker's lease expires and another worker reclaims it (covered by tests).
- The existing lazy generation inside `GET /api/v1/notifications` is untouched and still works with the worker disabled; the worker reuses the same dedupe keys, so a notification generated lazily is later enriched with outbox rows on the next worker tick.

---

## 5. RLS & Function Security

New tables are granted to `creditcompass_app` with owner-isolation policies identical to the existing reminders/notifications pattern (`USING/WITH CHECK user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid`) and `ENABLE` + `FORCE ROW LEVEL SECURITY`. The app role remains non-superuser and non-`BYPASSRLS`.

The worker has no end-user context, so cross-user reads/writes happen only through five tightly-scoped `SECURITY DEFINER` functions (owned by the migration role, `SET search_path = public, pg_temp`, `REVOKE ALL ... FROM PUBLIC`, `GRANT EXECUTE ... TO creditcompass_app`):

| Function | Purpose | Exposure |
| --- | --- | --- |
| `claim_notification_deliveries(integer, text, integer)` | claim due/expired delivery rows | bounded batch (1–100), returns delivery rows only |
| `complete_notification_delivery(uuid, text, text, integer)` | finalize one delivery by id | single row |
| `fail_exhausted_notification_deliveries()` | fail rows that exhausted attempts | count only |
| `list_due_reminder_candidates(integer)` | bounded read of active due/upcoming reminders | reminder date/amount/title fields only, limit 1–500 |
| `notification_delivery_backlog()` | aggregate counts for health/observability | counts only, no user data |

### Owner-policy decision (reviewed against `FORCE ROW LEVEL SECURITY`)

`reminders` and `notification_deliveries` use `FORCE ROW LEVEL SECURITY`, which also applies to the table owner. Because the `SECURITY DEFINER` functions execute as that owner, the migration creates two explicit, narrowly-scoped owner policies at policy-apply time (dynamic `current_user` because the owner name differs between local and hosted environments):

- `reminders_notification_discovery` – `FOR SELECT` on `reminders` for the owner role only;
- `notification_deliveries_worker` – `FOR ALL` on `notification_deliveries` for the owner role only.

`creditcompass_app` keeps its owner-isolation policies and is unaffected; the owner role is the migration/admin connection and is never used by the API runtime. Verified on the disposable database with a non-superuser table owner (`cc_owner`): the app role calls the functions successfully while direct `SELECT` on both tables returns 0 rows without user context, and cross-user updates/deletes affect 0 rows.

No policy was disabled and no `BYPASSRLS` role was added.

---

## 6. Channel Adapters (`apps/api/src/notifications/channels/`)

| Channel | Class | Behavior |
| --- | --- | --- |
| `in_app` | `InAppChannel` | Always configured; the row already exists in `notifications`, so it records `sent`. |
| `email` | `EmailChannel` | Requires `NOTIFICATION_EMAIL_ENABLED=true`, a provider URL, a from address, and a recipient. Uses a generic subject/body (no amounts, balances, or account names) and posts `{ from, to, subject, text }`. Retryable: timeout/network/429/5xx; non-retryable: other 4xx. |
| `push` | `ExpoPushChannel` | Requires `NOTIFICATION_PUSH_ENABLED=true`; posts a batch to `NOTIFICATION_EXPO_PUSH_URL` (default Expo relay). Payload contains generic title/body plus `data: { linkHref, notificationId }` only. Tickets reporting `DeviceNotRegistered` deactivate the token (`is_active=false`); any delivered ticket marks the row `sent`; all-invalid fails without retry. |

Email recipient resolution: production recipient lookup is deliberately **not** invented here. The email channel requires an explicit `NOTIFICATION_EMAIL_TEST_RECIPIENT` (founder-approved test recipient); without it the delivery is `skipped` with `no_recipient`, never retried. A production recipient strategy is a Phase 5.4 decision.

Environment variables added to `apps/api/src/config/env.ts` and documented in `apps/api/.env.example` (placeholders only):

```
NOTIFICATION_WORKER_ENABLED=false
NOTIFICATION_WORKER_INTERVAL_MS=30000
NOTIFICATION_WORKER_BATCH_SIZE=25
NOTIFICATION_WORKER_LEASE_SECONDS=60
NOTIFICATION_MAX_ATTEMPTS=3
NOTIFICATION_RETRY_BASE_SECONDS=60
NOTIFICATION_DELIVERY_TIMEOUT_MS=8000

NOTIFICATION_EMAIL_ENABLED=false
NOTIFICATION_EMAIL_PROVIDER_URL=
NOTIFICATION_EMAIL_API_KEY=
NOTIFICATION_EMAIL_FROM=
NOTIFICATION_EMAIL_TEST_RECIPIENT=

NOTIFICATION_PUSH_ENABLED=false
NOTIFICATION_EXPO_PUSH_URL=https://exp.host/--/api/v2/push/send
```

---

## 7. API Endpoints

New controller `NotificationDeliveryController` (`@Controller('api/v1/notifications')`, `@UseGuards(JwtAuthGuard)`), layered alongside the unchanged Phase 3.4 `NotificationsController`:

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/notifications/preferences/categories` | Returns `{ categoryPreferences }` |
| PUT | `/api/v1/notifications/preferences/categories` | Validates + sanitizes and upserts category overrides |
| GET | `/api/v1/notifications/deliveries` | Returns the user's last 20 delivery attempts (channel, status, attempts, error, timestamps) |
| POST | `/api/v1/notifications/push-tokens` | Upserts a device token for the user |
| DELETE | `/api/v1/notifications/push-tokens` | Removes a device token (body `{ token }`) |

Unchanged legacy endpoints (still authoritative for backward compatibility): `GET/PUT /api/v1/notifications/preferences`, `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `POST /api/v1/notifications/read-all`. The backlog aggregate is **not** exposed on an end-user route; it is intended for the Phase 5.5 operations surface.

All errors use the existing single JSON error shape with request id; invalid payloads return 400 with a code (`INVALID_PUSH_TOKEN`, `INVALID_CATEGORY_PREFERENCES`); cross-user access is impossible through RLS and returns 404/empty rather than 403.

---

## 8. Contracts & API Client

`packages/contracts/src/index.ts` adds: `NOTIFICATION_CATEGORIES`, `NOTIFICATION_CHANNELS`, `NOTIFICATION_DELIVERY_STATUSES`, `NotificationCategoryPreferenceSchema`, `NotificationCategoryPreferencesSchema`, `NotificationDeliveryDtoSchema`, `RegisterPushTokenSchema`, `UnregisterPushTokenSchema`, `DevicePushTokenDtoSchema`, `NotificationCategoryPreferencesDtoSchema`, `UpdateNotificationCategoryPreferencesSchema`. `NotificationPreferencesDtoSchema.categoryPreferences` is optional so the pre-5.2 `GET /preferences` response still parses.

`packages/api-client/src/index.ts` adds: `listNotificationDeliveries`, `getNotificationCategoryPreferences`, `updateNotificationCategoryPreferences`, `registerPushToken`, `unregisterPushToken`.

---

## 9. Web

- `apps/web/src/components/NotificationPreferences.tsx` (new): channel toggles (existing endpoint), a category × channel override matrix with effective state and per-category reset, and recent delivery attempts with status chips. Uses existing Tailwind design tokens only.
- `apps/web/src/app/notifications/page.tsx` (extended): loads notifications, channel preferences, category preferences, and deliveries via the shared API client; secondary loads fail without hiding the notification list; errors use the shared error helper.

## 10. Android

- `apps/mobile/src/lib/push.ts` (new): notification handler installation, Android channel creation, permission status/request, Expo token acquisition via project id, API registration/upsert, SecureStore persistence of `{ token, userId, platform }`, masked display, unregister, and safe route extraction via the existing `getSafeNotificationRoute` allowlist.
- `apps/mobile/app/notifications.tsx`: adds an opt-in "Push on this device" card with rationale and explicit enable/disable actions (44dp touch targets), keeps channel switches, and updates copy to describe the real delivery behavior. Notification action buttons were raised to 44dp minimum.
- `apps/mobile/app/_layout.tsx`: `PushCoordinator` installs the foreground handler, routes taps (background listener and cold-start `getLastNotificationResponseAsync`) through the safe-route allowlist with `/notifications` fallback, and on session end calls `DELETE /api/v1/notifications/push-tokens` using the last access token (the API verifies JWTs statelessly, so this succeeds while the token is unexpired) and clears local storage.
- `apps/mobile/app.json`: adds the `expo-notifications` config plugin with the primary color and default channel.
- `apps/mobile/package.json` / `pnpm-lock.yaml`: adds `expo-notifications ~0.31.5`; the lockfile edit also records pre-existing uncommitted `apps/web` markdown dependencies that pnpm reconciled from the dirty working tree.
- **Expo Go limitation:** Expo Go on Android cannot obtain remote push tokens; the UI reports a clear "needs a development/standalone build" message instead of failing.

## 11. Privacy Rules

- Email and push payloads never contain amounts, balances, account names/numbers, or report content; only a generic message, category-level title, and an internal `linkHref`.
- `last_error` stores short, sanitized codes/messages, never tokens or financial data.
- Worker logs contain counters only.
- Push tokens are per-user rows under RLS; cross-user reads/writes are blocked.
- Category/channel preference writes are upserted under the authenticated user's id only.

## 12. Backward Compatibility

- Existing notifications/preferences endpoints, DTO shapes, and lazy generation behavior are preserved; new DTO fields are optional or new endpoints.
- `UpdateNotificationPreferencesSchema` was intentionally not extended with `categoryPreferences` (the legacy endpoint ignores it); category overrides use the dedicated endpoint.
- No existing migration or policy file was edited.

## 13. Founder Steps & Operational Notes

1. Apply `db/migrations/0010_notification_delivery.sql` then `db/policies/011_notification_delivery_rls.sql` as the DB owner (never by the agent; both are idempotent).
2. Leave `NOTIFICATION_WORKER_ENABLED=false` until the Phase 5.4 worker-hosting decision is made. When enabled, a single env flag turns the worker on inside the existing API process; multiple instances are safe through `SKIP LOCKED` + leases.
3. Real email/push sends remain disabled until the founder supplies provider credentials, approves a test recipient/device, sets an Expo `projectId`/EAS development build, and enables the corresponding flags.

## 14. Known Limitations & Follow-ups

- Generation of reminder notifications (lazy or worker) still requires in-app generation to be enabled on the user's channel preferences, matching the existing lazy path; a user who disables in-app currently receives no email/push reminder notifications. Revisiting this needs a product decision because the notification row is also the in-app list item.
- No production email recipient resolution (only an approved test recipient) and no real provider send was executed.
- Push registration requires an EAS/Expo `projectId`; Expo Go on Android cannot obtain tokens, so device-level push delivery is unverified until a development build exists.
- Server-side unregister on sign-out relies on the app observing the session transition and using the last unexpired access token; if the app is force-killed *after* Supabase sign-out there is no callback. A pre-sign-out hook in `apps/mobile/src/lib/auth-context.tsx` would make this deterministic but that file is outside the 5.2 approved scope.
- New tests are not yet wired into `apps/api/package.json` `test`/`test:rls` scripts (that file is outside the 5.2 approved scope); they were run explicitly (see the test report).
- Email/push tick with a live provider and the worker running against Supabase were not executed.
