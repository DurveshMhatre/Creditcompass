-- Phase 2.4: Least-privilege grants and RLS policies for credit_scores and report_issues.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_scores TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.report_issues TO creditcompass_app;

ALTER TABLE public.credit_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_scores FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_scores_owner_isolation ON public.credit_scores;
CREATE POLICY credit_scores_owner_isolation
  ON public.credit_scores
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.report_issues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_issues FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS report_issues_owner_isolation ON public.report_issues;
CREATE POLICY report_issues_owner_isolation
  ON public.report_issues
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
