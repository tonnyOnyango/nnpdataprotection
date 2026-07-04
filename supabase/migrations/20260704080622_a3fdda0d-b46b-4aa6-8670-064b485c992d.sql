
CREATE POLICY "Admin/DPO can read case archives" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'case-archives' AND (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role)));
CREATE POLICY "Admin can delete case archives" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'case-archives' AND public.has_role(auth.uid(), 'admin'::app_role));
