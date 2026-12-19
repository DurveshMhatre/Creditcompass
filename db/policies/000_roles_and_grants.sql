-- Phase 1.6: Restricted application role (executed manually by founder as DB admin/owner).
-- Replace 'CHANGE_ME_LOCAL_ONLY' locally before running; NEVER commit a real password.
--
-- Requirements:
--   * No SUPERUSER
--   * No BYPASSRLS
--   * No CREATEDB / CREATEROLE
--   * Does not own application tables
--   * DML privileges only (SELECT, INSERT, UPDATE, DELETE)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'creditcompass_app') THEN
    CREATE ROLE creditcompass_app
      WITH LOGIN
      NOSUPERUSER
      NOCREATEDB
      NOCREATEROLE
      NOINHERIT
      NOBYPASSRLS
      PASSWORD 'CHANGE_ME_LOCAL_ONLY';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.rls_probe_notes TO creditcompass_app;
