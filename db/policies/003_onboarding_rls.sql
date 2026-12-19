-- Phase 2.3: Least-privilege grants and RLS policies for user_goals and onboarding_responses.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_goals TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.onboarding_responses TO creditcompass_app;

ALTER TABLE public.user_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_goals FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS user_goals_owner_isolation ON public.user_goals;
CREATE POLICY user_goals_owner_isolation
  ON public.user_goals
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.onboarding_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.onboarding_responses FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS onboarding_responses_owner_isolation ON public.onboarding_responses;
CREATE POLICY onboarding_responses_owner_isolation
  ON public.onboarding_responses
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
