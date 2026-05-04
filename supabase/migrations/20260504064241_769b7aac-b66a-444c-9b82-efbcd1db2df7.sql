
-- Lock down current_user_email: only signed-in users may call it
REVOKE ALL ON FUNCTION public.current_user_email() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_email() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_user_email() TO authenticated;

-- Defensive: short-circuit if called with no auth context
CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT email::text
  FROM auth.users
  WHERE auth.uid() IS NOT NULL
    AND id = auth.uid()
$$;
