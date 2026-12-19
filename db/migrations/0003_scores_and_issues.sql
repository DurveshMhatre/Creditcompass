-- Phase 2.4: Credit score history (300-900 CHECK) and internal report issue tracker.
-- Additive migration; no destructive operations.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "credit_scores" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "score" bigint NOT NULL,
  "provider" text NOT NULL,
  "score_source" text DEFAULT 'user_provided' NOT NULL,
  "recorded_at" timestamptz NOT NULL,
  "note" text,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_scores_range_chk" CHECK ("score" >= 300 AND "score" <= 900)
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "credit_scores_user_recorded_idx"
  ON "credit_scores" ("user_id", "recorded_at" DESC);

CREATE TABLE IF NOT EXISTS "report_issues" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "category" text NOT NULL,
  "title" text NOT NULL,
  "description" text NOT NULL,
  "evidence_ref" text,
  "status" text DEFAULT 'open' NOT NULL,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX CONCURRENTLY IF NOT EXISTS "report_issues_user_id_idx"
  ON "report_issues" ("user_id");
