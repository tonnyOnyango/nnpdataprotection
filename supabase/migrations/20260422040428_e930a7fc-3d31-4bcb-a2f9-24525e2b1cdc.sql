-- Add user_id columns (nullable to preserve anonymous submissions)
ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

ALTER TABLE public.dsar_requests
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_complaints_user_id ON public.complaints(user_id);
CREATE INDEX IF NOT EXISTS idx_complaints_email_lower ON public.complaints(LOWER(complainant_email));
CREATE INDEX IF NOT EXISTS idx_dsar_user_id ON public.dsar_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_dsar_email_lower ON public.dsar_requests(LOWER(email));

-- Allow authenticated users to view their own complaints (by user_id OR email match)
CREATE POLICY "Users can view their own complaints"
ON public.complaints
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND (
    user_id = auth.uid()
    OR LOWER(complainant_email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
  )
);

-- Allow authenticated users to view their own DSAR requests (by user_id OR email match)
CREATE POLICY "Users can view their own DSAR requests"
ON public.dsar_requests
FOR SELECT
TO authenticated
USING (
  auth.uid() IS NOT NULL
  AND (
    user_id = auth.uid()
    OR LOWER(email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
  )
);

-- Allow authenticated users to view followups on complaints they own
CREATE POLICY "Users can view followups on their complaints"
ON public.complaint_followups
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id = complaint_followups.complaint_id
      AND (
        c.user_id = auth.uid()
        OR LOWER(c.complainant_email) = LOWER((SELECT email FROM auth.users WHERE id = auth.uid()))
      )
  )
);