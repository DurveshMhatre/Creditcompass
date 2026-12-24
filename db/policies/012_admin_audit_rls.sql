-- Phase 5.3: append-only audit log access. Run as the migration/owner role
-- only after db/migrations/0011_admin_audit_log.sql has succeeded.
-- The application role can read/insert only when its transaction user is an admin.
-- The application role is limited to reading and appending audit records.

REVOKE UPDATE, DELETE ON TABLE public.admin_audit_log FROM creditcompass_app;
GRANT SELECT, INSERT ON TABLE public.admin_audit_log TO creditcompass_app;

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_log FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_audit_log_admin_read ON public.admin_audit_log;
CREATE POLICY admin_audit_log_admin_read
  ON public.admin_audit_log
  FOR SELECT
  TO creditcompass_app
  USING (
    EXISTS (
      SELECT 1
      FROM public.user_profiles AS profile
      WHERE profile.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND profile.app_role = 'admin'
    )
  );

DROP POLICY IF EXISTS admin_audit_log_admin_insert ON public.admin_audit_log;
CREATE POLICY admin_audit_log_admin_insert
  ON public.admin_audit_log
  FOR INSERT
  TO creditcompass_app
  WITH CHECK (
    admin_user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND EXISTS (
      SELECT 1
      FROM public.user_profiles AS profile
      WHERE profile.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND profile.app_role = 'admin'
    )
  );
