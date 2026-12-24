-- Phase 3.2: Least-privilege grants and RLS policies for credit_health_assessments
-- and recommendation_states. Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_health_assessments TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.recommendation_states TO creditcompass_app;

ALTER TABLE public.credit_health_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_health_assessments FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_health_assessments_owner_isolation ON public.credit_health_assessments;
CREATE POLICY credit_health_assessments_owner_isolation
  ON public.credit_health_assessments
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.recommendation_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recommendation_states FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS recommendation_states_owner_isolation ON public.recommendation_states;
CREATE POLICY recommendation_states_owner_isolation
  ON public.recommendation_states
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
