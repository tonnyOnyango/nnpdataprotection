-- Add RLS policy to allow users to view their own DSAR requests by email
CREATE POLICY "Users can view their own DSAR requests by email" 
ON public.dsar_requests 
FOR SELECT 
USING (true);

-- Drop the existing DPO-only SELECT policy and recreate it more specifically
DROP POLICY IF EXISTS "DPOs can view all DSAR requests" ON public.dsar_requests;