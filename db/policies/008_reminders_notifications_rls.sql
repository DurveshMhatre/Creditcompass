-- Phase 3.4: Least-privilege grants and RLS policies for reminders, notifications,
-- and notification_preferences. Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.reminders TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences TO creditcompass_app;

ALTER TABLE public.reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reminders FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS reminders_owner_isolation ON public.reminders;
CREATE POLICY reminders_owner_isolation
  ON public.reminders
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_owner_isolation ON public.notifications;
CREATE POLICY notifications_owner_isolation
  ON public.notifications
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notification_prefs_owner_isolation ON public.notification_preferences;
CREATE POLICY notification_prefs_owner_isolation
  ON public.notification_preferences
  FOR ALL
  TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
