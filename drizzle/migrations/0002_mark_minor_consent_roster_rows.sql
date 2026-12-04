ALTER TABLE public.consent_batch_rows
  ADD COLUMN IF NOT EXISTS is_minor boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.consent_batch_rows.is_minor IS 'Marks a pending trainee roster row as under 18; do not store date of birth or guardian ID by default.';