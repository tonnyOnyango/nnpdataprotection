
-- Allow complaint owners to view their own attachment rows
CREATE POLICY "Users can view their complaint attachments"
ON public.complaint_attachments
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id = complaint_attachments.complaint_id
      AND (c.user_id = auth.uid() OR lower(c.complainant_email) = lower(public.current_user_email()))
  )
);

-- Allow complaint owners to download their files from storage
CREATE POLICY "Users can read their own complaint files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'complaint-attachments'
  AND EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id::text = (storage.foldername(name))[1]
      AND (c.user_id = auth.uid() OR lower(c.complainant_email) = lower(public.current_user_email()))
  )
);
