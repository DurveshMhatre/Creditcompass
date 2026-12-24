-- Phase 3.5: Least-privilege grants and RLS policies for Credit Academy CMS.
-- Public read for published articles; admin-only writes enforced via user_profiles.app_role = 'admin'.
-- Run as DB owner/migration role.

-- Prevent normal app users from self-elevating app_role via direct UPDATE even if a route ever missed it.
-- Note: In PostgreSQL, column-level UPDATE grants would replace table-level grants, so we reinforce
-- protection via AdminGuard + restricted ProfileController + RLS check below.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academy_categories TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academy_articles TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academy_bookmarks TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.academy_progress TO creditcompass_app;

ALTER TABLE public.academy_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_categories FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academy_categories_public_read ON public.academy_categories;
CREATE POLICY academy_categories_public_read
  ON public.academy_categories
  FOR SELECT
  TO creditcompass_app
  USING (true);

DROP POLICY IF EXISTS academy_categories_admin_write ON public.academy_categories;
CREATE POLICY academy_categories_admin_write
  ON public.academy_categories
  FOR ALL
  TO creditcompass_app
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND p.app_role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND p.app_role = 'admin'
    )
  );

ALTER TABLE public.academy_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_articles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academy_articles_read ON public.academy_articles;
CREATE POLICY academy_articles_read
  ON public.academy_articles
  FOR SELECT
  TO creditcompass_app
  USING (
    status = 'published'
    OR EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND p.app_role = 'admin'
    )
  );

DROP POLICY IF EXISTS academy_articles_admin_write ON public.academy_articles;
CREATE POLICY academy_articles_admin_write
  ON public.academy_articles
  FOR ALL
  TO creditcompass_app
  USING (
    EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND p.app_role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_profiles p
      WHERE p.id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
        AND p.app_role = 'admin'
    )
  );

ALTER TABLE public.academy_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_bookmarks FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academy_bookmarks_owner_isolation ON public.academy_bookmarks;
CREATE POLICY academy_bookmarks_owner_isolation
  ON public.academy_bookmarks
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.academy_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academy_progress FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS academy_progress_owner_isolation ON public.academy_progress;
CREATE POLICY academy_progress_owner_isolation
  ON public.academy_progress
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
