
-- Allow complaint owners to submit one feedback per complaint
CREATE POLICY "Owners can submit feedback for their complaint"
ON public.resolution_feedback
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id = resolution_feedback.complaint_id
      AND c.status IN ('resolved','rejected')
      AND (c.user_id = auth.uid() OR lower(c.complainant_email) = lower(public.current_user_email()))
  )
);

-- Unique index to prevent duplicate feedback
CREATE UNIQUE INDEX IF NOT EXISTS resolution_feedback_complaint_id_unique
  ON public.resolution_feedback(complaint_id);
