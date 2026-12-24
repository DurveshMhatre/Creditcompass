-- Phase 3.1: Least-privilege grants and RLS policies for credit_accounts and balance snapshots.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_accounts TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.credit_account_balance_snapshots TO creditcompass_app;

ALTER TABLE public.credit_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_accounts FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_accounts_owner_isolation ON public.credit_accounts;
CREATE POLICY credit_accounts_owner_isolation
  ON public.credit_accounts
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.credit_account_balance_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credit_account_balance_snapshots FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS credit_account_snapshots_owner_isolation ON public.credit_account_balance_snapshots;
CREATE POLICY credit_account_snapshots_owner_isolation
  ON public.credit_account_balance_snapshots
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (
    user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM public.credit_accounts a
      WHERE a.id = credit_account_id
        AND a.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );
