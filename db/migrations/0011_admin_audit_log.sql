-- Phase 5.3: append-only audit log for privileged CMS mutations.
-- Additive migration; run with the migration/owner role only.
-- Keep this migration transaction-safe for the Supabase SQL runner. Secondary
-- indexes are deferred until audit-log query volume justifies a separate migration.

SET lock_timeout = '2s';
SET statement_timeout = '10s';

CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL,
  action text NOT NULL CHECK (action IN ('create', 'update', 'delete', 'publish', 'archive')),
  target_table text NOT NULL CHECK (target_table IN ('academy_articles', 'academy_categories')),
  target_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(metadata) = 'object'),
  request_id text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  created_at timestamptz NOT NULL DEFAULT now()
);

