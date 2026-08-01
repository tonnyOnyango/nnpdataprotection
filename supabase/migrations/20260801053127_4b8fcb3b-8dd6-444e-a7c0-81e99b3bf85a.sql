-- Ensure no direct Data API access to notification_preferences
REVOKE ALL ON public.notification_preferences FROM anon, authenticated;
GRANT ALL ON public.notification_preferences TO service_role;

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Explicit deny policies documenting intentional design:
-- all client access must go through the manage-preferences edge function
-- (token-scoped), never directly from the browser.
DROP POLICY IF EXISTS "No direct client access to notification preferences" ON public.notification_preferences;
CREATE POLICY "No direct client access to notification preferences"
ON public.notification_preferences
AS RESTRICTIVE
FOR ALL
TO anon, authenticated
USING (false)
WITH CHECK (false);