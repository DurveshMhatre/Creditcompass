-- Phase 3.2: Mode 2 credit health self-assessments and deterministic recommendation states.
-- Never stores sensitive financial credentials, card numbers, CVVs, or fake bureau scores.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "credit_health_assessments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "uses_credit_cards" boolean NOT NULL,
  "has_active_loans" boolean NOT NULL,
  "pays_emis_on_time" text NOT NULL,
  "pays_card_in_full" text NOT NULL,
  "approx_utilisation_band" text NOT NULL,
  "has_overdue_payments" text NOT NULL,
  "recent_credit_applications" text NOT NULL,
  "primary_goal" text NOT NULL,
  "rules_version" text NOT NULL,
  "overall_band" text NOT NULL,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_health_assessments_user_unique" UNIQUE ("user_id"),
  CONSTRAINT "credit_health_assessments_emis_chk" CHECK (
    "pays_emis_on_time" IN ('always', 'mostly', 'sometimes', 'missed_recently', 'not_applicable')
  ),
  CONSTRAINT "credit_health_assessments_card_chk" CHECK (
    "pays_card_in_full" IN ('always', 'mostly', 'minimum_only', 'not_applicable')
  ),
  CONSTRAINT "credit_health_assessments_util_chk" CHECK (
    "approx_utilisation_band" IN ('under_10', '10_to_30', '30_to_50', 'over_50', 'unknown', 'not_applicable')
  ),
  CONSTRAINT "credit_health_assessments_overdue_chk" CHECK (
    "has_overdue_payments" IN ('no', 'past_resolved', 'yes_currently', 'unsure')
  ),
  CONSTRAINT "credit_health_assessments_apps_chk" CHECK (
    "recent_credit_applications" IN ('none', 'one_to_two', 'three_plus', 'unsure')
  ),
  CONSTRAINT "credit_health_assessments_band_chk" CHECK (
    "overall_band" IN ('strong_habits', 'steady_progress', 'needs_attention', 'insufficient_data')
  )
);

CREATE TABLE IF NOT EXISTS "recommendation_states" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "recommendation_key" text NOT NULL,
  "status" text DEFAULT 'active' NOT NULL,
  "completed_steps" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "recommendation_states_user_key_unique" UNIQUE ("user_id", "recommendation_key"),
  CONSTRAINT "recommendation_states_status_chk" CHECK (
    "status" IN ('active', 'completed', 'dismissed')
  )
);

CREATE INDEX IF NOT EXISTS "recommendation_states_user_id_idx"
  ON "recommendation_states" ("user_id");
