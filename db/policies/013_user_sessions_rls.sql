-- Least-privilege grants and owner-isolation RLS for synced user sessions.
-- Run as DB owner/migration role (not creditcompass_app).

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_sessions TO creditcompass_app;

ALTER TABLE public.user_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_sessions_owner_isolation ON public.user_sessions;
CREATE POLICY user_sessions_owner_isolation
  ON public.user_sessions
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
