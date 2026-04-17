
-- 1. Storage: remove public read and duplicate insert policies on complaint-attachments bucket
DROP POLICY IF EXISTS "Anyone can view attachments" ON storage.objects;
DROP POLICY IF EXISTS "Allow uploads to complaint attachments bucket" ON storage.objects;

-- Keep "Anyone can upload attachments" policy (needed for public complaint submission)
-- but tighten it slightly with a file size hint via mime type isn't available at policy level;
-- the existing single INSERT policy is sufficient for the submission flow.
-- "Admins and DPOs can access complaint attachments" remains as the only SELECT policy.

-- 2. Harden log_activity to require authenticated user
CREATE OR REPLACE FUNCTION public.log_activity(
  _entity_type text,
  _entity_id uuid,
  _action text,
  _old_value text DEFAULT NULL::text,
  _new_value text DEFAULT NULL::text,
  _details jsonb DEFAULT NULL::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  _log_id uuid;
  _actor_email text;
BEGIN
  -- Require authenticated user to write audit log entries
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to log activity';
  END IF;

  -- Require the caller to be an admin or DPO (matches RLS INSERT policy)
  IF NOT (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role)) THEN
    RAISE EXCEPTION 'Insufficient privileges to log activity';
  END IF;

  SELECT email INTO _actor_email FROM auth.users WHERE id = auth.uid();

  INSERT INTO public.activity_log (entity_type, entity_id, action, actor_id, actor_email, old_value, new_value, details)
  VALUES (_entity_type, _entity_id, _action, auth.uid(), _actor_email, _old_value, _new_value, _details)
  RETURNING id INTO _log_id;

  RETURN _log_id;
END;
$function$;

-- Revoke EXECUTE from anon to make intent explicit
REVOKE EXECUTE ON FUNCTION public.log_activity(text, uuid, text, text, text, jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.log_activity(text, uuid, text, text, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.log_activity(text, uuid, text, text, text, jsonb) TO authenticated;

-- 3. user_roles: prevent self-escalation. Replace insert policy to also require target is not self
DROP POLICY IF EXISTS "Admins can insert roles" ON public.user_roles;

CREATE POLICY "Admins can insert roles for others"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (
  public.has_role(auth.uid(), 'admin'::app_role)
  AND user_id <> auth.uid()
);
