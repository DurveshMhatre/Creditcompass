-- Phase 4: AI Credit Coach, consent, conversations, messages, feedback, plans, and safe usage logs.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS "ai_consents" (
  "user_id" uuid PRIMARY KEY NOT NULL,
  "personalized_context_enabled" boolean DEFAULT false NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "ai_conversations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "title" text DEFAULT 'New conversation' NOT NULL,
  "mode" text DEFAULT 'educational' NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "ai_conversations_mode_chk" CHECK ("mode" IN ('educational', 'personalized'))
);

CREATE INDEX IF NOT EXISTS "ai_conversations_user_id_idx"
  ON "ai_conversations" ("user_id");

CREATE TABLE IF NOT EXISTS "ai_messages" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "conversation_id" uuid NOT NULL,
  "user_id" uuid NOT NULL,
  "role" text NOT NULL,
  "content" text NOT NULL,
  "status" text DEFAULT 'completed' NOT NULL,
  "provider" text,
  "model" text,
  "context_summary" text,
  "academy_refs" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "prompt_version" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "ai_messages_role_chk" CHECK ("role" IN ('user', 'assistant')),
  CONSTRAINT "ai_messages_status_chk" CHECK ("status" IN ('completed', 'failed', 'safety_blocked')),
  CONSTRAINT "ai_messages_conversation_fk"
    FOREIGN KEY ("conversation_id") REFERENCES "ai_conversations" ("id") ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS "ai_messages_conversation_id_idx"
  ON "ai_messages" ("conversation_id");

CREATE TABLE IF NOT EXISTS "ai_message_feedback" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "message_id" uuid NOT NULL,
  "rating" text NOT NULL,
  "comment" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "ai_feedback_rating_chk" CHECK ("rating" IN ('helpful', 'not_helpful')),
  CONSTRAINT "ai_feedback_user_msg_unique" UNIQUE ("user_id", "message_id"),
  CONSTRAINT "ai_feedback_message_fk"
    FOREIGN KEY ("message_id") REFERENCES "ai_messages" ("id") ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS "ai_plans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "title" text NOT NULL,
  "goal" text NOT NULL,
  "summary" text NOT NULL,
  "observations" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "proposed_actions" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "status" text DEFAULT 'draft' NOT NULL,
  "provider" text,
  "model" text,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL,
  CONSTRAINT "ai_plans_status_chk" CHECK ("status" IN ('draft', 'active', 'paused', 'completed'))
);

CREATE INDEX IF NOT EXISTS "ai_plans_user_id_idx"
  ON "ai_plans" ("user_id");

CREATE TABLE IF NOT EXISTS "ai_usage_logs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL,
  "feature" text NOT NULL,
  "provider" text NOT NULL,
  "model" text NOT NULL,
  "status" text NOT NULL,
  "error_category" text,
  "fallback_used" boolean DEFAULT false NOT NULL,
  "latency_ms" bigint DEFAULT 0 NOT NULL,
  "prompt_tokens" bigint,
  "completion_tokens" bigint,
  "prompt_version" text NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS "ai_usage_logs_user_id_idx"
  ON "ai_usage_logs" ("user_id");
