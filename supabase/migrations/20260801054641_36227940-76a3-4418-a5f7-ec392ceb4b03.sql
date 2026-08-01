
ALTER TYPE public.consent_capture_method ADD VALUE IF NOT EXISTS 'signed_register';
ALTER TYPE public.consent_capture_method ADD VALUE IF NOT EXISTS 'online_form';

CREATE TABLE IF NOT EXISTS public.consent_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  department text,
  course text,
  consent_date date NOT NULL DEFAULT CURRENT_DATE,
  consent_method text NOT NULL DEFAULT 'signed_register',
  evidence_path text,
  purposes text[] NOT NULL DEFAULT '{}',
  total_rows integer NOT NULL DEFAULT 0,
  consented_rows integer NOT NULL DEFAULT 0,
  skipped_rows integer NOT NULL DEFAULT 0,
  notes text,
  imported_by uuid,
  imported_by_email text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.consent_batches TO authenticated;
GRANT ALL ON public.consent_batches TO service_role;

ALTER TABLE public.consent_batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can view consent batches"
ON public.consent_batches FOR SELECT TO authenticated
USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'dpo'::app_role)));

CREATE POLICY "Admins and DPOs can insert consent batches"
ON public.consent_batches FOR INSERT TO authenticated
WITH CHECK (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'dpo'::app_role)));

CREATE POLICY "Admins and DPOs can update consent batches"
ON public.consent_batches FOR UPDATE TO authenticated
USING (auth.uid() IS NOT NULL AND (public.has_role(auth.uid(),'admin'::app_role) OR public.has_role(auth.uid(),'dpo'::app_role)));

CREATE TRIGGER update_consent_batches_updated_at
BEFORE UPDATE ON public.consent_batches
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

ALTER TABLE public.consent_records
  ADD COLUMN IF NOT EXISTS batch_id uuid REFERENCES public.consent_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS course text,
  ADD COLUMN IF NOT EXISTS consent_method text,
  ADD COLUMN IF NOT EXISTS evidence_path text,
  ADD COLUMN IF NOT EXISTS consented boolean NOT NULL DEFAULT true;

CREATE INDEX IF NOT EXISTS idx_consent_records_batch ON public.consent_records(batch_id);
CREATE INDEX IF NOT EXISTS idx_consent_records_department ON public.consent_records(department);
