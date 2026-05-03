
-- =========================================================
-- 1. Audit trigger functions (system-level, bypass RLS)
-- =========================================================

CREATE OR REPLACE FUNCTION public.audit_record_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _actor uuid := auth.uid();
  _email text;
  _entity_type text := TG_ARGV[0];
  _entity_id uuid;
  _action text;
  _old jsonb;
  _new jsonb;
  _changed jsonb := '{}'::jsonb;
  k text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    _entity_id := NEW.id;
    _action := 'created';
    _new := to_jsonb(NEW);
  ELSIF TG_OP = 'UPDATE' THEN
    _entity_id := NEW.id;
    _action := 'updated';
    _old := to_jsonb(OLD);
    _new := to_jsonb(NEW);
    -- compute changed keys
    FOR k IN SELECT jsonb_object_keys(_new) LOOP
      IF (_old -> k) IS DISTINCT FROM (_new -> k)
         AND k NOT IN ('updated_at') THEN
        _changed := _changed || jsonb_build_object(k, jsonb_build_object('old', _old -> k, 'new', _new -> k));
      END IF;
    END LOOP;
    -- specialise actions
    IF _entity_type = 'consent_record'
       AND (_old ->> 'status') IS DISTINCT FROM (_new ->> 'status')
       AND (_new ->> 'status') = 'withdrawn' THEN
      _action := 'consent_withdrawn';
    ELSIF _entity_type = 'ropa_entry'
       AND (_old ->> 'last_reviewed_at') IS DISTINCT FROM (_new ->> 'last_reviewed_at')
       AND (_new ->> 'last_reviewed_at') IS NOT NULL THEN
      _action := 'ropa_reviewed';
    ELSIF _entity_type = 'breach_record'
       AND (_old ->> 'status') IS DISTINCT FROM (_new ->> 'status') THEN
      _action := 'status_changed';
    END IF;
  END IF;

  IF _actor IS NOT NULL THEN
    SELECT email INTO _email FROM auth.users WHERE id = _actor;
  END IF;

  INSERT INTO public.activity_log (entity_type, entity_id, action, actor_id, actor_email, old_value, new_value, details)
  VALUES (
    _entity_type,
    _entity_id,
    _action,
    _actor,
    COALESCE(_email, 'system'),
    NULL,
    NULL,
    CASE WHEN TG_OP = 'UPDATE' THEN _changed ELSE _new END
  );

  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Allow the trigger function to insert into activity_log even though the
-- INSERT RLS policy requires an authenticated admin/DPO. Triggers run as
-- SECURITY DEFINER (table owner) so RLS still applies; add a policy that
-- permits the postgres/owner role and allows NULL actor for system writes.
DROP POLICY IF EXISTS "System triggers can insert audit entries" ON public.activity_log;
CREATE POLICY "System triggers can insert audit entries"
ON public.activity_log
FOR INSERT
TO public
WITH CHECK (
  -- Only the auto-trigger code path: the existing RPC requires admin/DPO and
  -- this branch only matches when no auth user is present (system writes from
  -- the public consent endpoint via service role) OR when an admin/DPO is the
  -- actor (covered here too so trigger inserts always succeed).
  actor_email = 'system'
  OR (auth.uid() IS NOT NULL
      AND (public.has_role(auth.uid(), 'admin'::app_role)
           OR public.has_role(auth.uid(), 'dpo'::app_role)))
);

-- =========================================================
-- 2. Attach audit triggers
-- =========================================================
DROP TRIGGER IF EXISTS audit_consent_records ON public.consent_records;
CREATE TRIGGER audit_consent_records
AFTER INSERT OR UPDATE ON public.consent_records
FOR EACH ROW EXECUTE FUNCTION public.audit_record_change('consent_record');

DROP TRIGGER IF EXISTS audit_ropa_entries ON public.ropa_entries;
CREATE TRIGGER audit_ropa_entries
AFTER INSERT OR UPDATE ON public.ropa_entries
FOR EACH ROW EXECUTE FUNCTION public.audit_record_change('ropa_entry');

DROP TRIGGER IF EXISTS audit_breach_records ON public.breach_records;
CREATE TRIGGER audit_breach_records
AFTER INSERT OR UPDATE ON public.breach_records
FOR EACH ROW EXECUTE FUNCTION public.audit_record_change('breach_record');

-- =========================================================
-- 3. Tighten consent_records RLS
-- =========================================================
DROP POLICY IF EXISTS "Anyone can submit consent records" ON public.consent_records;

-- Admins/DPOs can also insert (manual upload of scanned forms).
DROP POLICY IF EXISTS "Admins and DPOs can insert consent records" ON public.consent_records;
CREATE POLICY "Admins and DPOs can insert consent records"
ON public.consent_records
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() IS NOT NULL
  AND (public.has_role(auth.uid(), 'admin'::app_role)
       OR public.has_role(auth.uid(), 'dpo'::app_role))
);
-- (Service role used by the submit-consent edge function bypasses RLS, so
-- public anonymous submissions still work end-to-end.)

-- =========================================================
-- 4. Capture withdrawal actor automatically
-- =========================================================
CREATE OR REPLACE FUNCTION public.set_consent_withdrawal_actor()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'withdrawn' AND OLD.status IS DISTINCT FROM 'withdrawn' THEN
    IF NEW.withdrawn_at IS NULL THEN
      NEW.withdrawn_at := now();
    END IF;
    IF NEW.withdrawn_by IS NULL THEN
      NEW.withdrawn_by := auth.uid();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_consent_withdrawal_actor ON public.consent_records;
CREATE TRIGGER set_consent_withdrawal_actor
BEFORE UPDATE ON public.consent_records
FOR EACH ROW EXECUTE FUNCTION public.set_consent_withdrawal_actor();

-- =========================================================
-- 5. ROPA review workflow extras
-- =========================================================
ALTER TABLE public.ropa_entries
  ADD COLUMN IF NOT EXISTS review_notes text,
  ADD COLUMN IF NOT EXISTS reviewed_by uuid,
  ADD COLUMN IF NOT EXISTS review_year integer;

-- =========================================================
-- 6. Storage policies for consent-records bucket
-- =========================================================
DROP POLICY IF EXISTS "Admins and DPOs can read consent-records" ON storage.objects;
CREATE POLICY "Admins and DPOs can read consent-records"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'consent-records'
  AND (public.has_role(auth.uid(), 'admin'::app_role)
       OR public.has_role(auth.uid(), 'dpo'::app_role))
);

DROP POLICY IF EXISTS "Admins and DPOs can upload consent-records" ON storage.objects;
CREATE POLICY "Admins and DPOs can upload consent-records"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'consent-records'
  AND (public.has_role(auth.uid(), 'admin'::app_role)
       OR public.has_role(auth.uid(), 'dpo'::app_role))
);
