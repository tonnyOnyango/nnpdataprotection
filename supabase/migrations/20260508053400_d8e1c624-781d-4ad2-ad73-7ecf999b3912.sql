
-- 1. Activity log: remove anon "system" bypass
DROP POLICY IF EXISTS "System triggers can insert audit entries" ON public.activity_log;

-- 2. Storage: remove public consent uploads
DROP POLICY IF EXISTS "Anyone can upload consent signatures" ON storage.objects;

-- 3. Storage: replace permissive complaint-attachments INSERT with path-validated one
DROP POLICY IF EXISTS "Anyone can upload attachments" ON storage.objects;
CREATE POLICY "Uploads tied to existing complaint"
ON storage.objects FOR INSERT TO anon, authenticated
WITH CHECK (
  bucket_id = 'complaint-attachments'
  AND name IS NOT NULL
  AND position('/' in name) > 0
  AND EXISTS (
    SELECT 1 FROM public.complaints c
    WHERE c.id::text = split_part(name, '/', 1)
  )
);

-- 4. Realtime: enable RLS and restrict subscriptions to admin/DPO
ALTER TABLE realtime.messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin/DPO can subscribe to realtime" ON realtime.messages;
CREATE POLICY "Admin/DPO can subscribe to realtime"
ON realtime.messages FOR SELECT TO authenticated
USING (
  public.has_role(auth.uid(), 'admin'::public.app_role)
  OR public.has_role(auth.uid(), 'dpo'::public.app_role)
);

-- 5. Restrict SECURITY DEFINER helper execution
REVOKE EXECUTE ON FUNCTION public.current_user_email() FROM PUBLIC, anon, authenticated;
-- Used inside RLS policies under SECURITY DEFINER; postgres role retains EXECUTE implicitly as owner.
