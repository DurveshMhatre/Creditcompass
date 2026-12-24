-- Phase 3.3: Action Tracker tables and status history audit trail.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "credit_actions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "title" text NOT NULL,
  "category" text DEFAULT 'general' NOT NULL,
  "priority" text DEFAULT 'medium' NOT NULL,
  "status" text DEFAULT 'todo' NOT NULL,
  "target_date" text,
  "recommendation_key" text,
  "note" text,
  "completed_at" timestamptz,
  "version" bigint DEFAULT 1 NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_actions_category_chk" CHECK (
    "category" IN (
      'credit_utilisation',
      'payment_habits',
      'credit_report',
      'credit_enquiries',
      'overdue_payments',
      'credit_education',
      'general'
    )
  ),
  CONSTRAINT "credit_actions_priority_chk" CHECK (
    "priority" IN ('high', 'medium', 'low')
  ),
  CONSTRAINT "credit_actions_status_chk" CHECK (
    "status" IN ('todo', 'in_progress', 'completed', 'skipped')
  )
);

CREATE INDEX IF NOT EXISTS "credit_actions_user_id_idx"
  ON "credit_actions" ("user_id");

CREATE TABLE IF NOT EXISTS "credit_action_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "action_id" uuid NOT NULL,
  "from_status" text,
  "to_status" text NOT NULL,
  "note" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "credit_action_history_to_status_chk" CHECK (
    "to_status" IN ('todo', 'in_progress', 'completed', 'skipped')
  ),
  CONSTRAINT "credit_action_history_action_fk"
    FOREIGN KEY ("action_id") REFERENCES "credit_actions" ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "credit_action_history_user_id_idx"
  ON "credit_action_history" ("user_id");
