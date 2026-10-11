CREATE OR REPLACE FUNCTION public.set_dsar_deadline()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.deadline_at IS NULL THEN
    NEW.deadline_at := COALESCE(NEW.created_at, now()) + CASE NEW.request_type
      WHEN 'access' THEN interval '7 days'
      WHEN 'portability' THEN interval '30 days'
      ELSE interval '14 days'
    END;
  END IF;
  RETURN NEW;
END;
$function$;

UPDATE public.dsar_requests SET deadline_at = created_at + CASE request_type
  WHEN 'access' THEN interval '7 days' WHEN 'portability' THEN interval '30 days' ELSE interval '14 days' END
WHERE status IN ('pending','in_progress');

CREATE OR REPLACE FUNCTION public.expire_unsigned_roster_rows()
 RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE _n integer;
BEGIN
  DELETE FROM public.consent_batch_rows r
   USING public.consent_batches b
   WHERE r.batch_id = b.id AND r.signed = false
     AND b.created_at < now() - interval '90 days';
  GET DIAGNOSTICS _n = ROW_COUNT;
  IF _n > 0 THEN
    INSERT INTO public.activity_log (entity_type, entity_id, action, actor_email, details)
    VALUES ('consent_batch', gen_random_uuid(), 'unsigned_rows_expired', 'system', jsonb_build_object('rows_deleted', _n, 'rule', '90 days'));
  END IF;
  RETURN _n;
END;
$function$;
REVOKE ALL ON FUNCTION public.expire_unsigned_roster_rows() FROM PUBLIC, anon, authenticated;

SELECT cron.schedule('nnp-expire-unsigned-roster-nightly', '30 23 * * *', 'SELECT public.expire_unsigned_roster_rows()');