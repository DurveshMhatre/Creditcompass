-- Cross-device synced active sessions (Web, Android, iOS).
-- Run as DB owner/migration role. Safe to run in Supabase SQL Editor (no CONCURRENTLY).

SET lock_timeout = '5s';
SET statement_timeout = '30s';

CREATE TABLE IF NOT EXISTS public.user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  device_key text NOT NULL,
  platform text NOT NULL CHECK (platform IN ('web', 'android', 'ios')),
  device_label text NOT NULL,
  last_active_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_sessions_user_device_unique UNIQUE (user_id, device_key)
);

CREATE INDEX IF NOT EXISTS user_sessions_user_last_active_idx
  ON public.user_sessions (user_id, last_active_at DESC);
