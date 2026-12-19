-- Phase 2.3: Onboarding goals and credit-situation responses.
-- Additive migration; no destructive operations.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "user_goals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "goal_code" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "user_goals_user_goal_unique" UNIQUE ("user_id", "goal_code")
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "user_goals_user_id_idx"
  ON "user_goals" ("user_id");

CREATE TABLE IF NOT EXISTS "onboarding_responses" (
  "user_id" uuid PRIMARY KEY NOT NULL,
  "credit_situation" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
