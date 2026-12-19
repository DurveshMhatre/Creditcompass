-- Phase 2.2: User profiles linked 1:1 to Supabase Auth user id (UUID primary key).
-- Additive migration with India-first defaults, UTC timestamps, and optimistic locking version.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "user_profiles" (
  "id" uuid PRIMARY KEY NOT NULL,
  "display_name" text NOT NULL,
  "phone" text,
  "country" text DEFAULT 'IN' NOT NULL,
  "currency" text DEFAULT 'INR' NOT NULL,
  "locale" text DEFAULT 'en-IN' NOT NULL,
  "timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
  "onboarding_completed_at" timestamptz,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "user_profiles_currency_iso3_chk" CHECK (char_length("currency") = 3)
);
