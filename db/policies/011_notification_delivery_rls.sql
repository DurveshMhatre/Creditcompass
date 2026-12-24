-- Phase 5.2: Least-privilege grants and RLS for device push tokens and the
-- notification delivery outbox. Run as DB owner/migration role.
--
-- The delivery worker has no end-user context, so it can only touch rows through
-- the three SECURITY DEFINER functions; direct table access stays owner-isolated.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.device_push_tokens TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_deliveries TO creditcompass_app;

ALTER TABLE public.device_push_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.device_push_tokens FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS device_push_tokens_owner_isolation ON public.device_push_tokens;
CREATE POLICY device_push_tokens_owner_isolation
  ON public.device_push_tokens
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_deliveries_owner_isolation ON public.notification_deliveries;
CREATE POLICY notification_deliveries_owner_isolation
  ON public.notification_deliveries
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

-- ---------------------------------------------------------------------------
-- Worker access for the SECURITY DEFINER functions.
--
-- `reminders` and `notification_deliveries` use FORCE ROW LEVEL SECURITY, which
-- also applies to the table owner. The delivery worker has no end-user context,
-- so the schema owner (the role that owns these SECURITY DEFINER functions and
-- is never used by the API process) needs an explicit policy. `creditcompass_app`
-- keeps its owner-isolation policy and is unaffected.
--
-- The policies are created for `current_user` because the owner role name differs
-- between environments (local owner, hosted Supabase owner).
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  owner_role text := current_user;
BEGIN
  IF owner_role = 'creditcompass_app' THEN
    RAISE EXCEPTION 'Apply policies as the schema owner, not creditcompass_app';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'reminders'
      AND policyname = 'reminders_notification_discovery'
  ) THEN
    EXECUTE format(
      'CREATE POLICY reminders_notification_discovery ON public.reminders FOR SELECT TO %I USING (true)',
      owner_role
    );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'notification_deliveries'
      AND policyname = 'notification_deliveries_worker'
  ) THEN
    EXECUTE format(
      'CREATE POLICY notification_deliveries_worker ON public.notification_deliveries FOR ALL TO %I USING (true) WITH CHECK (true)',
      owner_role
    );
  END IF;
END
$$;

-- Worker functions: executable by the app role only, never by PUBLIC.
GRANT EXECUTE ON FUNCTION public.claim_notification_deliveries(integer, text, integer) TO creditcompass_app;
GRANT EXECUTE ON FUNCTION public.complete_notification_delivery(uuid, text, text, integer) TO creditcompass_app;
GRANT EXECUTE ON FUNCTION public.fail_exhausted_notification_deliveries() TO creditcompass_app;
GRANT EXECUTE ON FUNCTION public.list_due_reminder_candidates(integer) TO creditcompass_app;
GRANT EXECUTE ON FUNCTION public.notification_delivery_backlog() TO creditcompass_app;
