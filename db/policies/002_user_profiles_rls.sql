-- Phase 2.2: RLS policy and least-privilege DML grants for user_profiles.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_profiles TO creditcompass_app;

ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_profiles_owner_isolation ON public.user_profiles;

CREATE POLICY user_profiles_owner_isolation
  ON public.user_profiles
  FOR ALL
  TO creditcompass_app
  USING (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
