-- Phase 3.1: Credit accounts and dated balance snapshots.
-- All monetary amounts stored as integer paise (BIGINT); no card numbers or credentials.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "credit_accounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "account_type" text NOT NULL,
  "provider_name" text,
  "display_name" text NOT NULL,
  "credit_limit_paise" bigint,
  "outstanding_balance_paise" bigint DEFAULT 0 NOT NULL,
  "minimum_due_paise" bigint,
  "emi_amount_paise" bigint,
  "currency" text DEFAULT 'INR' NOT NULL,
  "due_day" bigint,
  "account_status" text DEFAULT 'active' NOT NULL,
  "is_sample" boolean DEFAULT false NOT NULL,
  "note" text,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_accounts_balance_nonneg_chk" CHECK ("outstanding_balance_paise" >= 0),
  CONSTRAINT "credit_accounts_limit_nonneg_chk" CHECK ("credit_limit_paise" IS NULL OR "credit_limit_paise" >= 0),
  CONSTRAINT "credit_accounts_min_due_nonneg_chk" CHECK ("minimum_due_paise" IS NULL OR "minimum_due_paise" >= 0),
  CONSTRAINT "credit_accounts_emi_nonneg_chk" CHECK ("emi_amount_paise" IS NULL OR "emi_amount_paise" >= 0),
  CONSTRAINT "credit_accounts_due_day_chk" CHECK ("due_day" IS NULL OR ("due_day" >= 1 AND "due_day" <= 31)),
  CONSTRAINT "credit_accounts_currency_iso3_chk" CHECK (char_length("currency") = 3)
);

CREATE INDEX IF NOT EXISTS "credit_accounts_user_id_idx"
  ON "credit_accounts" ("user_id");

CREATE TABLE IF NOT EXISTS "credit_account_balance_snapshots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "credit_account_id" uuid NOT NULL,
  "balance_paise" bigint NOT NULL,
  "effective_date" text NOT NULL,
  "source" text DEFAULT 'user_provided' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_account_snapshots_balance_nonneg_chk" CHECK ("balance_paise" >= 0),
  CONSTRAINT "credit_account_snapshots_unique_day" UNIQUE ("credit_account_id", "effective_date"),
  CONSTRAINT "credit_account_snapshots_account_fk"
    FOREIGN KEY ("credit_account_id") REFERENCES "credit_accounts" ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "credit_account_snapshots_user_id_idx"
  ON "credit_account_balance_snapshots" ("user_id");
