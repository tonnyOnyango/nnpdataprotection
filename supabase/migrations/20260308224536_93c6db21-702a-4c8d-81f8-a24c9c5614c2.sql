
CREATE TABLE public.notification_preferences (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  unsubscribe_token uuid NOT NULL DEFAULT gen_random_uuid(),
  status_updates boolean NOT NULL DEFAULT true,
  followup_responses boolean NOT NULL DEFAULT true,
  resolution_feedback boolean NOT NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE(email),
  UNIQUE(unsubscribe_token)
);

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

-- Allow the edge function (via service role) to manage preferences
-- No direct client access needed - all access goes through edge functions
CREATE POLICY "Service role can manage preferences"
  ON public.notification_preferences
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);
