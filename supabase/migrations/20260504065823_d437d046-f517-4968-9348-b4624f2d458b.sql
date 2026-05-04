
-- 1) Tighten always-true INSERT policies with meaningful WITH CHECK constraints

DROP POLICY IF EXISTS "Anyone can submit complaints" ON public.complaints;
CREATE POLICY "Anyone can submit complaints"
ON public.complaints
FOR INSERT
TO anon, authenticated
WITH CHECK (
  complainant_name IS NOT NULL AND length(btrim(complainant_name)) BETWEEN 2 AND 200
  AND complainant_email IS NOT NULL AND complainant_email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND complainant_phone IS NOT NULL AND length(btrim(complainant_phone)) BETWEEN 7 AND 20
  AND description IS NOT NULL AND length(btrim(description)) BETWEEN 10 AND 5000
  AND category IS NOT NULL AND length(btrim(category)) > 0
  AND data_controller IS NOT NULL AND length(btrim(data_controller)) > 0
  AND date_of_incident IS NOT NULL AND date_of_incident <= CURRENT_DATE
  AND status = 'pending'
  AND admin_notes IS NULL
  AND assigned_to IS NULL
);

DROP POLICY IF EXISTS "Anyone can submit DSAR requests" ON public.dsar_requests;
CREATE POLICY "Anyone can submit DSAR requests"
ON public.dsar_requests
FOR INSERT
TO anon, authenticated
WITH CHECK (
  full_name IS NOT NULL AND length(btrim(full_name)) BETWEEN 2 AND 200
  AND email IS NOT NULL AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND description IS NOT NULL AND length(btrim(description)) BETWEEN 10 AND 5000
  AND relationship_to_data IS NOT NULL AND length(btrim(relationship_to_data)) > 0
  AND status = 'pending'
  AND admin_notes IS NULL
  AND processed_by IS NULL
  AND processed_at IS NULL
);

DROP POLICY IF EXISTS "Anyone can insert attachments" ON public.complaint_attachments;
CREATE POLICY "Anyone can insert attachments"
ON public.complaint_attachments
FOR INSERT
TO anon, authenticated
WITH CHECK (
  complaint_id IS NOT NULL
  AND file_name IS NOT NULL AND length(btrim(file_name)) BETWEEN 1 AND 255
  AND file_path IS NOT NULL AND length(btrim(file_path)) > 0
  AND mime_type IS NOT NULL AND length(btrim(mime_type)) > 0
  AND file_size IS NOT NULL AND file_size > 0 AND file_size <= 10485760
  AND EXISTS (SELECT 1 FROM public.complaints c WHERE c.id = complaint_id)
);

-- 2) Restrict EXECUTE on SECURITY DEFINER functions

-- Revoke broad execute first
REVOKE ALL ON FUNCTION public.email_owns_complaint(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_breach_reference() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_user_email() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_complaint_deadline() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_dsar_deadline() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_activity(text, uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_consent_withdrawal_actor() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.audit_record_change() FROM PUBLIC, anon, authenticated;

-- Re-grant ONLY where required by RLS policies (must be callable from policy expressions).
-- These two are referenced inside RLS USING/WITH CHECK clauses.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.current_user_email() TO authenticated;
