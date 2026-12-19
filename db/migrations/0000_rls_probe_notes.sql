-- Phase 1.6: Minimal fixture table for Drizzle + Phase 1.7 RLS verification.
-- Money stored as integer paise (BIGINT) with explicit ISO-4217 currency (default 'INR').
-- Timestamps stored in UTC (TIMESTAMPTZ).

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "rls_probe_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "label" text NOT NULL,
  "amount_paise" bigint DEFAULT 0 NOT NULL,
  "currency" text DEFAULT 'INR' NOT NULL,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "rls_probe_notes_currency_iso3_chk" CHECK (char_length("currency") = 3)
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "rls_probe_notes_user_id_idx"
  ON "rls_probe_notes" ("user_id");
