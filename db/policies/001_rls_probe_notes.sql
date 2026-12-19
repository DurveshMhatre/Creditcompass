-- Phase 1.7: PostgreSQL Row-Level Security (RLS) policy on rls_probe_notes.
-- Run as DB owner/migration role.
--
-- Requirements:
--   * ENABLE + FORCE ROW LEVEL SECURITY so table owner is also subject to RLS.
--   * app.current_user_id is set per transaction via SELECT set_config('app.current_user_id', $1, true).
--   * If app.current_user_id is unset or empty, NULLIF returns NULL and zero rows match (fail-closed).

ALTER TABLE public.rls_probe_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rls_probe_notes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rls_probe_notes_user_isolation ON public.rls_probe_notes;

CREATE POLICY rls_probe_notes_user_isolation
  ON public.rls_probe_notes
  FOR ALL
  TO creditcompass_app 
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
