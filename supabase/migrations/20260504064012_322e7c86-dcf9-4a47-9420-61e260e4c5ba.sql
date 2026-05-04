
-- Helper to safely get the current user's email without granting access to auth.users
CREATE OR REPLACE FUNCTION public.current_user_email()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT email::text FROM auth.users WHERE id = auth.uid()
$$;

GRANT EXECUTE ON FUNCTION public.current_user_email() TO authenticated, anon;

-- complaints: replace policy that queries auth.users
DROP POLICY IF EXISTS "Users can view their own complaints" ON public.complaints;
CREATE POLICY "Users can view their own complaints"
ON public.complaints
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND (user_id = auth.uid() OR lower(complainant_email) = lower(public.current_user_email()))
);

-- dsar_requests
DROP POLICY IF EXISTS "Users can view their own DSAR requests" ON public.dsar_requests;
CREATE POLICY "Users can view their own DSAR requests"
ON public.dsar_requests
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND (user_id = auth.uid() OR lower(email) = lower(public.current_user_email()))
);

-- complaint_followups
DROP POLICY IF EXISTS "Users can view followups on their complaints" ON public.complaint_followups;
CREATE POLICY "Users can view followups on their complaints"
ON public.complaint_followups
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id = complaint_followups.complaint_id
      AND (c.user_id = auth.uid() OR lower(c.complainant_email) = lower(public.current_user_email()))
  )
);
