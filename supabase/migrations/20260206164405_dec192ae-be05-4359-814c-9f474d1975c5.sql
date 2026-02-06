-- Fix DSAR requests public exposure - remove overly permissive SELECT policy
-- and replace with proper access control (only DPOs/admins can view, anonymous access via edge function)
DROP POLICY IF EXISTS "Users can view their own DSAR requests by email" ON public.dsar_requests;

-- Create proper restrictive policy for DSAR requests - only authenticated DPOs/admins can view
CREATE POLICY "DPOs and admins can view all DSAR requests"
ON public.dsar_requests
FOR SELECT
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'dpo'::app_role) OR
    has_role(auth.uid(), 'admin'::app_role)
  )
);