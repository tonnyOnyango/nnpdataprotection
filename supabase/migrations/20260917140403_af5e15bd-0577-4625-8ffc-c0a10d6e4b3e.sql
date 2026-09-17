ALTER TABLE public.consent_batches
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS cohort text NOT NULL DEFAULT 'trainee',
  ADD COLUMN IF NOT EXISTS reference text;

CREATE SEQUENCE IF NOT EXISTS public.consent_batch_reference_seq;

CREATE OR REPLACE FUNCTION public.set_consent_batch_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.reference IS NULL OR NEW.reference = '' THEN
    NEW.reference := 'CB-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.consent_batch_reference_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS set_consent_batch_reference_trigger ON public.consent_batches;
CREATE TRIGGER set_consent_batch_reference_trigger
BEFORE INSERT ON public.consent_batches
FOR EACH ROW EXECUTE FUNCTION public.set_consent_batch_reference();

CREATE TABLE IF NOT EXISTS public.consent_batch_rows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id uuid NOT NULL REFERENCES public.consent_batches(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  id_number text NOT NULL,
  course text,
  department text,
  signed boolean NOT NULL DEFAULT false,
  signed_at timestamp with time zone,
  consent_record_id uuid REFERENCES public.consent_records(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consent_batch_rows TO authenticated;
GRANT ALL ON public.consent_batch_rows TO service_role;

ALTER TABLE public.consent_batch_rows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPO manage pending batch rows"
ON public.consent_batch_rows
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role))
WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));

CREATE INDEX IF NOT EXISTS consent_batch_rows_batch_idx ON public.consent_batch_rows(batch_id);

CREATE TRIGGER update_consent_batch_rows_updated_at
BEFORE UPDATE ON public.consent_batch_rows
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();