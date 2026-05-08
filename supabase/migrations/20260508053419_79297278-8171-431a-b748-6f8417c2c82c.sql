
REVOKE EXECUTE ON FUNCTION public.email_owns_complaint(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.log_activity(text, uuid, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
