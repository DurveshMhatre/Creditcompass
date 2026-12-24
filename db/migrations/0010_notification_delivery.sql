-- Phase 5.2: Notification delivery outbox, device push tokens, and category preferences.
-- Additive only: no historical table is dropped or rewritten. Safe to re-run.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

-- ---------------------------------------------------------------------------
-- Device push tokens: routing metadata only. Never a credential for data access.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "device_push_tokens" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "platform" text NOT NULL,
  "token" text NOT NULL,
  "device_label" text,
  "is_active" boolean DEFAULT true NOT NULL,
  "last_seen_at" timestamptz DEFAULT now() NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "device_push_tokens_platform_chk" CHECK (
    "platform" IN ('android', 'ios', 'web')
  ),
  CONSTRAINT "device_push_tokens_token_len_chk" CHECK (
    char_length("token") BETWEEN 8 AND 512
  ),
  CONSTRAINT "device_push_tokens_label_len_chk" CHECK (
    "device_label" IS NULL OR char_length("device_label") <= 80
  ),
  CONSTRAINT "device_push_tokens_user_token_unique" UNIQUE ("user_id", "token")
);

CREATE INDEX IF NOT EXISTS "device_push_tokens_user_id_idx"
  ON "device_push_tokens" ("user_id");

CREATE INDEX IF NOT EXISTS "device_push_tokens_active_idx"
  ON "device_push_tokens" ("user_id")
  WHERE "is_active";

-- ---------------------------------------------------------------------------
-- Notification deliveries: DB-backed outbox with claim/lease and bounded retries.
-- One row per (notification, channel); UNIQUE makes enqueue idempotent.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "notification_deliveries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "notification_id" uuid NOT NULL,
  "channel" text NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "attempts" integer DEFAULT 0 NOT NULL,
  "max_attempts" integer DEFAULT 3 NOT NULL,
  "next_attempt_at" timestamptz DEFAULT now() NOT NULL,
  "claimed_at" timestamptz,
  "claimed_by" text,
  "lease_expires_at" timestamptz,
  "last_error" text,
  "sent_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "notification_deliveries_channel_chk" CHECK (
    "channel" IN ('in_app', 'email', 'push')
  ),
  CONSTRAINT "notification_deliveries_status_chk" CHECK (
    "status" IN ('pending', 'claimed', 'sent', 'failed', 'skipped')
  ),
  CONSTRAINT "notification_deliveries_attempts_chk" CHECK (
    "attempts" >= 0 AND "attempts" <= "max_attempts"
  ),
  CONSTRAINT "notification_deliveries_max_attempts_chk" CHECK (
    "max_attempts" BETWEEN 1 AND 10
  ),
  CONSTRAINT "notification_deliveries_error_len_chk" CHECK (
    "last_error" IS NULL OR char_length("last_error") <= 500
  ),
  CONSTRAINT "notification_deliveries_notification_channel_unique"
    UNIQUE ("notification_id", "channel"),
  CONSTRAINT "notification_deliveries_notification_fk"
    FOREIGN KEY ("notification_id") REFERENCES "notifications" ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "notification_deliveries_user_id_idx"
  ON "notification_deliveries" ("user_id");

CREATE INDEX IF NOT EXISTS "notification_deliveries_due_idx"
  ON "notification_deliveries" ("next_attempt_at")
  WHERE "status" = 'pending';

CREATE INDEX IF NOT EXISTS "notification_deliveries_lease_idx"
  ON "notification_deliveries" ("lease_expires_at")
  WHERE "status" = 'claimed';

-- ---------------------------------------------------------------------------
-- Category preferences: per-category channel intent. Empty object = inherit channels.
-- ---------------------------------------------------------------------------
ALTER TABLE "notification_preferences"
  ADD COLUMN IF NOT EXISTS "category_preferences" jsonb DEFAULT '{}'::jsonb NOT NULL;

-- ---------------------------------------------------------------------------
-- Worker functions.
--
-- The worker runs with no end-user context, so RLS would hide every row. These
-- SECURITY DEFINER functions are the only cross-user surface: they are scoped to
-- delivery rows, bounded by a batch limit, and locked down to the app role.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION "claim_notification_deliveries"(
  p_limit integer,
  p_worker text,
  p_lease_seconds integer
)
RETURNS SETOF "notification_deliveries"
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  RETURN QUERY
  WITH candidate AS (
    SELECT d."id"
    FROM "notification_deliveries" d
    WHERE (
        d."status" = 'pending'
        AND d."next_attempt_at" <= now()
      )
      OR (
        d."status" = 'claimed'
        AND d."lease_expires_at" IS NOT NULL
        AND d."lease_expires_at" < now()
      )
    ORDER BY d."next_attempt_at" ASC
    LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 25), 100))
    FOR UPDATE SKIP LOCKED
  )
  UPDATE "notification_deliveries" d
  SET
    "status" = 'claimed',
    "claimed_at" = now(),
    "claimed_by" = LEFT(COALESCE(p_worker, 'worker'), 80),
    "lease_expires_at" = now() + make_interval(secs => GREATEST(5, LEAST(COALESCE(p_lease_seconds, 60), 3600))),
    "attempts" = d."attempts" + 1,
    "updated_at" = now()
  FROM candidate c
  WHERE d."id" = c."id"
  RETURNING d.*;
END;
$$;

CREATE OR REPLACE FUNCTION "complete_notification_delivery"(
  p_id uuid,
  p_status text,
  p_error text DEFAULT NULL,
  p_retry_after_seconds integer DEFAULT NULL
)
RETURNS SETOF "notification_deliveries"
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF p_status NOT IN ('pending', 'sent', 'failed', 'skipped') THEN
    RAISE EXCEPTION 'invalid delivery status: %', p_status;
  END IF;

  RETURN QUERY
  UPDATE "notification_deliveries" d
  SET
    "status" = p_status,
    "last_error" = NULLIF(LEFT(COALESCE(p_error, ''), 500), ''),
    "sent_at" = CASE WHEN p_status = 'sent' THEN now() ELSE d."sent_at" END,
    "claimed_at" = NULL,
    "claimed_by" = NULL,
    "lease_expires_at" = NULL,
    "next_attempt_at" = CASE
      WHEN p_status = 'pending'
        THEN now() + make_interval(secs => GREATEST(0, LEAST(COALESCE(p_retry_after_seconds, 30), 86400)))
      ELSE d."next_attempt_at"
    END,
    "updated_at" = now()
  WHERE d."id" = p_id
  RETURNING d.*;
END;
$$;

-- Marks claimed/pending rows that have exhausted their attempts as failed so they
-- cannot spin forever after a worker crash loop.
CREATE OR REPLACE FUNCTION "fail_exhausted_notification_deliveries"()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  affected integer;
BEGIN
  UPDATE "notification_deliveries" d
  SET
    "status" = 'failed',
    "last_error" = COALESCE(d."last_error", 'retry attempts exhausted'),
    "claimed_at" = NULL,
    "claimed_by" = NULL,
    "lease_expires_at" = NULL,
    "updated_at" = now()
  WHERE d."status" IN ('pending', 'claimed')
    AND d."attempts" >= d."max_attempts";

  GET DIAGNOSTICS affected = ROW_COUNT;
  RETURN affected;
END;
$$;

REVOKE ALL ON FUNCTION "claim_notification_deliveries"(integer, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "complete_notification_delivery"(uuid, text, text, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "fail_exhausted_notification_deliveries"() FROM PUBLIC;

-- Read-only, bounded candidate scan so the worker can generate notifications
-- without BYPASSRLS. Writes still happen per-user under RLS.
CREATE OR REPLACE FUNCTION "list_due_reminder_candidates"(p_limit integer)
RETURNS TABLE (
  "user_id" uuid,
  "reminder_id" uuid,
  "title" text,
  "next_due_date" text,
  "amount_paise" bigint,
  "autopay_enabled" boolean,
  "remind_days_before" integer,
  "days_away" integer,
  "is_due" boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    r."user_id",
    r."id",
    r."title",
    r."next_due_date",
    r."amount_paise",
    r."autopay_enabled",
    r."remind_days_before",
    (r."next_due_date"::date - (now() AT TIME ZONE 'utc')::date) AS "days_away",
    ((r."next_due_date"::date - (now() AT TIME ZONE 'utc')::date) <= 0) AS "is_due"
  FROM "reminders" r
  WHERE r."status" = 'active'
    AND r."next_due_date" ~ '^\d{4}-\d{2}-\d{2}$'
    AND (r."next_due_date"::date - (now() AT TIME ZONE 'utc')::date) <= r."remind_days_before"
  ORDER BY r."next_due_date" ASC
  LIMIT GREATEST(1, LEAST(COALESCE(p_limit, 100), 500));
$$;

-- Aggregated delivery counts for health/observability. No user data is exposed.
CREATE OR REPLACE FUNCTION "notification_delivery_backlog"()
RETURNS TABLE ("pending" bigint, "claimed" bigint, "failed" bigint, "sent" bigint)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT
    COUNT(*) FILTER (WHERE "status" = 'pending') AS "pending",
    COUNT(*) FILTER (WHERE "status" = 'claimed') AS "claimed",
    COUNT(*) FILTER (WHERE "status" = 'failed') AS "failed",
    COUNT(*) FILTER (WHERE "status" = 'sent') AS "sent"
  FROM "notification_deliveries";
$$;

REVOKE ALL ON FUNCTION "list_due_reminder_candidates"(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION "notification_delivery_backlog"() FROM PUBLIC;
