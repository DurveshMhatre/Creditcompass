-- Phase 3.4: Persistent reminders, idempotent in-app notifications, and preferences.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "reminders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "title" text NOT NULL,
  "reminder_type" text DEFAULT 'payment_due' NOT NULL,
  "next_due_date" text NOT NULL,
  "recurrence" text DEFAULT 'monthly' NOT NULL,
  "remind_days_before" bigint DEFAULT 5 NOT NULL,
  "amount_paise" bigint,
  "currency" text DEFAULT 'INR' NOT NULL,
  "autopay_enabled" boolean DEFAULT false NOT NULL,
  "status" text DEFAULT 'active' NOT NULL,
  "note" text,
  "last_completed_at" timestamptz,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "reminders_type_chk" CHECK (
    "reminder_type" IN ('statement_closing', 'payment_due', 'emi_due', 'credit_check_in', 'custom')
  ),
  CONSTRAINT "reminders_recurrence_chk" CHECK (
    "recurrence" IN ('once', 'weekly', 'monthly')
  ),
  CONSTRAINT "reminders_status_chk" CHECK (
    "status" IN ('active', 'completed', 'paused')
  ),
  CONSTRAINT "reminders_days_before_chk" CHECK (
    "remind_days_before" >= 0 AND "remind_days_before" <= 30
  ),
  CONSTRAINT "reminders_amount_nonneg_chk" CHECK (
    "amount_paise" IS NULL OR "amount_paise" >= 0
  ),
  CONSTRAINT "reminders_currency_iso3_chk" CHECK (char_length("currency") = 3)
);

CREATE INDEX IF NOT EXISTS "reminders_user_id_idx"
  ON "reminders" ("user_id");

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "dedupe_key" text NOT NULL,
  "category" text NOT NULL,
  "title" text NOT NULL,
  "body" text NOT NULL,
  "link_href" text,
  "is_read" boolean DEFAULT false NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "notifications_user_dedupe_unique" UNIQUE ("user_id", "dedupe_key"),
  CONSTRAINT "notifications_category_chk" CHECK (
    "category" IN ('reminder_due', 'reminder_upcoming', 'system')
  )
);

CREATE INDEX IF NOT EXISTS "notifications_user_id_idx"
  ON "notifications" ("user_id");

CREATE TABLE IF NOT EXISTS "notification_preferences" (
  "user_id" uuid PRIMARY KEY NOT NULL,
  "in_app_enabled" boolean DEFAULT true NOT NULL,
  "email_enabled" boolean DEFAULT false NOT NULL,
  "push_enabled" boolean DEFAULT false NOT NULL,
  "default_days_before" bigint DEFAULT 5 NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "notification_prefs_days_chk" CHECK (
    "default_days_before" >= 0 AND "default_days_before" <= 30
  )
);
