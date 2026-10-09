ALTER TABLE public.consent_purposes
  ADD COLUMN IF NOT EXISTS requires_consent boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS lawful_basis_note text;

UPDATE public.consent_purposes SET requires_consent = false,
  lawful_basis_note = 'Necessary to admit, teach, assess and certify you (contract / public task).'
  WHERE code = 'academic_records';
UPDATE public.consent_purposes SET requires_consent = false,
  lawful_basis_note = 'Required by law for returns to TVETA, KNEC, the Ministry and other authorities (legal obligation).'
  WHERE code = 'government_reporting';
UPDATE public.consent_purposes SET requires_consent = false,
  lawful_basis_note = 'Necessary to employ and pay staff and meet tax and pension duties (contract / legal obligation).'
  WHERE code = 'payroll_hr';

REVOKE EXECUTE ON FUNCTION public.email_owns_complaint(uuid, text) FROM PUBLIC, anon, authenticated;