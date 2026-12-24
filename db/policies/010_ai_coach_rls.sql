-- Phase 4: Least-privilege grants and strict RLS policies for AI Credit Coach tables.
-- Run as DB owner/migration role.

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_consents TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_conversations TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_messages TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_message_feedback TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_plans TO creditcompass_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ai_usage_logs TO creditcompass_app;

ALTER TABLE public.ai_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_consents FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_consents_owner_isolation ON public.ai_consents;
CREATE POLICY ai_consents_owner_isolation
  ON public.ai_consents FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_conversations_owner_isolation ON public.ai_conversations;
CREATE POLICY ai_conversations_owner_isolation
  ON public.ai_conversations FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_messages_owner_isolation ON public.ai_messages;
CREATE POLICY ai_messages_owner_isolation
  ON public.ai_messages FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (
    user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = conversation_id
        AND c.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );

ALTER TABLE public.ai_message_feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_message_feedback FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_feedback_owner_isolation ON public.ai_message_feedback;
CREATE POLICY ai_feedback_owner_isolation
  ON public.ai_message_feedback FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (
    user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    AND EXISTS (
      SELECT 1 FROM public.ai_messages m
      WHERE m.id = message_id
        AND m.user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid
    )
  );

ALTER TABLE public.ai_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_plans FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_plans_owner_isolation ON public.ai_plans;
CREATE POLICY ai_plans_owner_isolation
  ON public.ai_plans FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);

ALTER TABLE public.ai_usage_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage_logs FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS ai_usage_logs_owner_isolation ON public.ai_usage_logs;
CREATE POLICY ai_usage_logs_owner_isolation
  ON public.ai_usage_logs FOR ALL TO creditcompass_app
  USING (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid)
  WITH CHECK (user_id = NULLIF(current_setting('app.current_user_id', true), '')::uuid);
