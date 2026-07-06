
-- 1. Seed default consent purposes if table is empty
INSERT INTO public.consent_purposes (code, label_en, label_sw, description_en, description_sw, is_active, display_order)
SELECT * FROM (VALUES
  ('photos_videos', 'Photos & videos', 'Picha na video', 'Capture and use of your photos and videos in institutional activities.', 'Kupiga na kutumia picha na video zako katika shughuli za taasisi.', true, 10),
  ('marketing', 'Marketing & publications', 'Masoko na machapisho', 'Publication on Polytechnic website, social media, brochures and newsletters.', 'Kuchapisha kwenye tovuti ya Polytechnic, mitandao ya kijamii, vipeperushi na majarida.', true, 20),
  ('academic_records', 'Academic records', 'Kumbukumbu za kitaaluma', 'Processing of your academic data for enrolment, assessment and certification.', 'Uchakataji wa data yako ya kitaaluma kwa uandikishaji, tathmini na uthibitishaji.', true, 30),
  ('government_reporting', 'Government reporting', 'Ripoti za serikali', 'Submission to Ministry of Education, HELB, KUCCPS, KNEC, CDACC and TVET MIS as required by law.', 'Kuwasilisha kwa Wizara ya Elimu, HELB, KUCCPS, KNEC, CDACC na TVET MIS kama sheria inavyoelekeza.', true, 40),
  ('payroll_hr', 'Payroll & HR administration', 'Mishahara na usimamizi wa HR', 'Payroll, pensions, benefits and HR reporting (staff only).', 'Mishahara, pensheni, marupurupu na ripoti za HR (wafanyakazi tu).', true, 50),
  ('event_communication', 'Event communication', 'Mawasiliano ya hafla', 'Contacting you about the training/event you attended, related follow-ups and certificates.', 'Kuwasiliana nawe kuhusu mafunzo/hafla uliyohudhuria, ufuatiliaji husika na vyeti.', true, 60)
) AS v(code, label_en, label_sw, description_en, description_sw, is_active, display_order)
WHERE NOT EXISTS (SELECT 1 FROM public.consent_purposes);

-- 2. Minors / guardian fields on consent_records
ALTER TABLE public.consent_records
  ADD COLUMN IF NOT EXISTS is_minor boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS date_of_birth date,
  ADD COLUMN IF NOT EXISTS guardian_full_name text,
  ADD COLUMN IF NOT EXISTS guardian_id_number text,
  ADD COLUMN IF NOT EXISTS guardian_relationship text,
  ADD COLUMN IF NOT EXISTS guardian_signature_path text;

-- 3. DSAR two-stage verification status
ALTER TABLE public.dsar_requests
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending','verification_sent','id_uploaded','verified','rejected'));

-- 4. Anonymous complaints flag
ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS is_anonymous boolean NOT NULL DEFAULT false;

-- 5. Mirror status on purge_audit
ALTER TABLE public.purge_audit
  ADD COLUMN IF NOT EXISTS mirror_status text NOT NULL DEFAULT 'not_configured'
    CHECK (mirror_status IN ('not_configured','pending','mirrored','failed','skipped')),
  ADD COLUMN IF NOT EXISTS mirror_key text,
  ADD COLUMN IF NOT EXISTS mirror_error text;
