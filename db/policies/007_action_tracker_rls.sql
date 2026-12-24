-- Phase 3.3: Least-privilege grants and RLS policies for credit_actions and credit_action_history.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_actions TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_action_history TO creditcompass_app;

ALTER TABLE public.credit_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_actions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_actions_owner_isolation ON public.credit_actions;
CREATE POLICY credit_actions_owner_isolation
  ON public.credit_actions
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.credit_action_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_action_history FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_action_history_owner_isolation ON public.credit_action_history;
CREATE POLICY credit_action_history_owner_isolation
  ON public.credit_action_history
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (
    user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM public.credit_actions a
      WHERE a.id = action_id
        AND a.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );
