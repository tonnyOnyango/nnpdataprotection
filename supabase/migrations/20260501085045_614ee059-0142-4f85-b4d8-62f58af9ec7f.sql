
-- =========================================================
-- ENUMS
-- =========================================================
CREATE TYPE public.consent_status AS ENUM ('active', 'withdrawn', 'expired');
CREATE TYPE public.consent_capture_method AS ENUM ('digital_signature', 'scanned_form', 'both');
CREATE TYPE public.data_subject_role AS ENUM ('staff', 'trainer', 'attendee', 'student', 'visitor', 'other');
CREATE TYPE public.legal_basis AS ENUM ('consent', 'contract', 'legal_obligation', 'vital_interests', 'public_task', 'legitimate_interests');
CREATE TYPE public.breach_severity AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE public.breach_status AS ENUM ('open', 'investigating', 'contained', 'closed');
CREATE TYPE public.breach_type AS ENUM ('confidentiality', 'integrity', 'availability');
CREATE TYPE public.ropa_review_status AS ENUM ('current', 'due_soon', 'overdue');

-- =========================================================
-- TRAINING EVENTS
-- =========================================================
CREATE TABLE public.training_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  event_date date NOT NULL,
  location text,
  organizer text,
  language text NOT NULL DEFAULT 'en',
  is_open boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.training_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can manage training events"
  ON public.training_events FOR ALL
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')))
  WITH CHECK (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

CREATE POLICY "Public can view open training events"
  ON public.training_events FOR SELECT
  USING (is_open = true);

CREATE TRIGGER update_training_events_updated_at
  BEFORE UPDATE ON public.training_events
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- CONSENT PURPOSES (lookup)
-- =========================================================
CREATE TABLE public.consent_purposes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  label_en text NOT NULL,
  label_sw text NOT NULL,
  description_en text,
  description_sw text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.consent_purposes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active consent purposes"
  ON public.consent_purposes FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins and DPOs can manage consent purposes"
  ON public.consent_purposes FOR ALL
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')))
  WITH CHECK (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

-- =========================================================
-- CONSENT RECORDS
-- =========================================================
CREATE TABLE public.consent_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  id_number text,
  email text,
  phone text,
  subject_role public.data_subject_role NOT NULL DEFAULT 'attendee',
  department text,
  purposes text[] NOT NULL DEFAULT '{}',
  legal_basis public.legal_basis NOT NULL DEFAULT 'consent',
  consent_text_version text NOT NULL DEFAULT 'v1.0',
  language text NOT NULL DEFAULT 'en',
  event_id uuid REFERENCES public.training_events(id) ON DELETE SET NULL,
  capture_method public.consent_capture_method NOT NULL DEFAULT 'digital_signature',
  signature_path text,
  scanned_form_path text,
  status public.consent_status NOT NULL DEFAULT 'active',
  granted_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  withdrawn_at timestamptz,
  withdrawal_reason text,
  withdrawn_by uuid,
  ip_address text,
  user_agent text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_consent_records_event ON public.consent_records(event_id);
CREATE INDEX idx_consent_records_status ON public.consent_records(status);
CREATE INDEX idx_consent_records_email ON public.consent_records(lower(email));

ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can submit consent records"
  ON public.consent_records FOR INSERT
  WITH CHECK (true);

CREATE POLICY "Admins and DPOs can view consent records"
  ON public.consent_records FOR SELECT
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

CREATE POLICY "Admins and DPOs can update consent records"
  ON public.consent_records FOR UPDATE
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

CREATE TRIGGER update_consent_records_updated_at
  BEFORE UPDATE ON public.consent_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- ROPA ENTRIES
-- =========================================================
CREATE TABLE public.ropa_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_name text NOT NULL,
  description text NOT NULL,
  department text,
  data_subject_categories text[] NOT NULL DEFAULT '{}',
  data_categories text[] NOT NULL DEFAULT '{}',
  special_categories text[] NOT NULL DEFAULT '{}',
  purpose text NOT NULL,
  legal_basis public.legal_basis NOT NULL,
  legal_basis_notes text,
  recipients text[] NOT NULL DEFAULT '{}',
  cross_border_transfer boolean NOT NULL DEFAULT false,
  transfer_safeguards text,
  retention_period text NOT NULL,
  security_measures text NOT NULL,
  dpia_required boolean NOT NULL DEFAULT false,
  dpia_notes text,
  owner text,
  last_reviewed_at timestamptz,
  next_review_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.ropa_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can manage ROPA entries"
  ON public.ropa_entries FOR ALL
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')))
  WITH CHECK (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

CREATE TRIGGER update_ropa_entries_updated_at
  BEFORE UPDATE ON public.ropa_entries
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- =========================================================
-- BREACH RECORDS
-- =========================================================
CREATE SEQUENCE public.breach_reference_seq START 1;

CREATE TABLE public.breach_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_number text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  breach_type public.breach_type NOT NULL,
  severity public.breach_severity NOT NULL DEFAULT 'medium',
  status public.breach_status NOT NULL DEFAULT 'open',
  occurred_at timestamptz,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  contained_at timestamptz,
  reported_to_odpc_at timestamptz,
  notified_subjects_at timestamptz,
  closed_at timestamptz,
  affected_subjects_count integer NOT NULL DEFAULT 0,
  data_categories_affected text[] NOT NULL DEFAULT '{}',
  root_cause text,
  remediation_actions text,
  lessons_learned text,
  reportable_to_odpc boolean NOT NULL DEFAULT false,
  reportable_to_subjects boolean NOT NULL DEFAULT false,
  reporting_justification text,
  assigned_to uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reported_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_breach_records_status ON public.breach_records(status);
CREATE INDEX idx_breach_records_severity ON public.breach_records(severity);

ALTER TABLE public.breach_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can manage breach records"
  ON public.breach_records FOR ALL
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')))
  WITH CHECK (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

CREATE TRIGGER update_breach_records_updated_at
  BEFORE UPDATE ON public.breach_records
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Auto-generate reference number BR-YYYY-NNNN
CREATE OR REPLACE FUNCTION public.set_breach_reference()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.reference_number IS NULL OR NEW.reference_number = '' THEN
    NEW.reference_number := 'BR-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.breach_reference_seq')::text, 4, '0');
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER set_breach_reference_trigger
  BEFORE INSERT ON public.breach_records
  FOR EACH ROW EXECUTE FUNCTION public.set_breach_reference();

-- =========================================================
-- BREACH ATTACHMENTS
-- =========================================================
CREATE TABLE public.breach_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  breach_id uuid NOT NULL REFERENCES public.breach_records(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  file_path text NOT NULL,
  file_size integer NOT NULL,
  mime_type text NOT NULL,
  uploaded_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.breach_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can manage breach attachments"
  ON public.breach_attachments FOR ALL
  USING (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')))
  WITH CHECK (auth.uid() IS NOT NULL AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo')));

-- =========================================================
-- STORAGE BUCKETS
-- =========================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('consent-records', 'consent-records', false)
ON CONFLICT (id) DO NOTHING;

INSERT INTO storage.buckets (id, name, public)
VALUES ('breach-attachments', 'breach-attachments', false)
ON CONFLICT (id) DO NOTHING;

-- consent-records bucket policies
CREATE POLICY "Anyone can upload consent signatures"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'consent-records');

CREATE POLICY "Admins and DPOs can read consent records files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'consent-records'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

CREATE POLICY "Admins and DPOs can update consent records files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'consent-records'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

CREATE POLICY "Admins and DPOs can delete consent records files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'consent-records'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

-- breach-attachments bucket policies
CREATE POLICY "Admins and DPOs can read breach attachments files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'breach-attachments'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

CREATE POLICY "Admins and DPOs can upload breach attachments files"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'breach-attachments'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

CREATE POLICY "Admins and DPOs can update breach attachments files"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'breach-attachments'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

CREATE POLICY "Admins and DPOs can delete breach attachments files"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'breach-attachments'
    AND auth.uid() IS NOT NULL
    AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
  );

-- =========================================================
-- SEED CONSENT PURPOSES
-- =========================================================
INSERT INTO public.consent_purposes (code, label_en, label_sw, description_en, description_sw, display_order) VALUES
  ('training_attendance', 'Training Attendance Records', 'Rekodi za Mahudhurio ya Mafunzo', 'Recording of attendance, name, and contact details for training participation', 'Kurekodi mahudhurio, jina na mawasiliano kwa ushiriki wa mafunzo', 10),
  ('photography', 'Photography & Video Recording', 'Picha na Video', 'Capture and use of photos/videos taken during the training session', 'Kunasa na kutumia picha/video zilizopigwa wakati wa mafunzo', 20),
  ('marketing', 'Promotional & Marketing Use', 'Matumizi ya Matangazo', 'Use of name, image, or testimonial in polytechnic promotional materials', 'Matumizi ya jina, picha au ushuhuda katika nyenzo za matangazo', 30),
  ('certification', 'Certification & Accreditation', 'Vyeti na Uthibitishaji', 'Issuance of training certificates and submission to accreditation bodies', 'Utoaji wa vyeti vya mafunzo na uwasilishaji kwa mashirika ya uthibitishaji', 40),
  ('third_party_sharing', 'Sharing with Third Parties', 'Kushiriki na Wahusika Wengine', 'Sharing of details with sponsors, partners, or government agencies', 'Kushiriki maelezo na wafadhili, washirika au mashirika ya serikali', 50),
  ('communications', 'Future Communications', 'Mawasiliano ya Baadaye', 'Receipt of future communications about courses, events, and updates', 'Kupokea mawasiliano ya baadaye kuhusu kozi, hafla na masasisho', 60),
  ('research', 'Research & Statistical Analysis', 'Utafiti na Uchanganuzi', 'Use of anonymized data for research and statistical reporting', 'Matumizi ya data isiyo na utambulisho kwa utafiti na ripoti za takwimu', 70)
ON CONFLICT (code) DO NOTHING;

-- =========================================================
-- SEED ROPA ENTRIES
-- =========================================================
INSERT INTO public.ropa_entries (activity_name, description, department, data_subject_categories, data_categories, purpose, legal_basis, recipients, retention_period, security_measures, dpia_required, owner, last_reviewed_at, next_review_at) VALUES
  ('Complaints Handling', 'Receipt, processing, investigation, and resolution of data protection complaints from students, staff, and the public', 'Data Protection Office', ARRAY['students','staff','members of public'], ARRAY['identifiers','contact details','complaint description','attachments'], 'Investigate and resolve data protection complaints in accordance with Kenya DPA 2019', 'legal_obligation', ARRAY['internal investigators','assigned DPO','ODPC (where applicable)'], '7 years from resolution', 'Encrypted database with row-level security, role-based access, audit logs, private storage with signed URLs', false, 'Data Protection Officer', now(), now() + interval '1 year'),
  ('Data Subject Access Requests', 'Receipt and fulfilment of DSAR requests (access, rectification, erasure, restriction, portability, objection)', 'Data Protection Office', ARRAY['students','staff','alumni','members of public'], ARRAY['identifiers','contact details','request details','identification documents'], 'Comply with data subject rights under Kenya DPA 2019', 'legal_obligation', ARRAY['assigned DPO','department holding the data'], '6 years from completion', 'Encrypted database, RLS, role-based access, deadline tracking, audit logs', false, 'Data Protection Officer', now(), now() + interval '1 year'),
  ('Student Records Management', 'Maintenance of academic records, enrolment, attendance, grades, and disciplinary records', 'Registrar', ARRAY['students','prospective students'], ARRAY['identifiers','contact details','academic records','disciplinary records'], 'Provision of education services and maintenance of academic records', 'contract', ARRAY['academic staff','government regulators','accreditation bodies'], 'Permanent (academic transcripts); 7 years (other records)', 'Access control, encrypted storage, regular backups', true, 'Registrar', NULL, now() + interval '6 months'),
  ('Staff Payroll & HR', 'Processing of staff salaries, benefits, statutory deductions, and personnel records', 'Human Resources', ARRAY['staff','contractors'], ARRAY['identifiers','contact details','financial details','tax information','national ID','next of kin'], 'Payment of staff and compliance with labour and tax law', 'legal_obligation', ARRAY['KRA','NSSF','NHIF','bank','approved auditors'], '7 years after end of employment', 'Restricted HR system access, encrypted backups, two-factor authentication', false, 'HR Director', NULL, now() + interval '6 months'),
  ('CCTV Surveillance', 'Operation of CCTV cameras across campus for security and safety', 'Security Department', ARRAY['students','staff','visitors'], ARRAY['video footage','timestamps','location data'], 'Protection of property and persons on campus premises', 'legitimate_interests', ARRAY['security personnel','law enforcement (on lawful request)'], '30 days (overwritten thereafter)', 'Restricted control room, access logs, encrypted storage', true, 'Security Manager', NULL, now() + interval '6 months'),
  ('Training Attendance & Consent', 'Recording of attendance and consent at training sessions for staff, trainers, and external attendees', 'Training Department', ARRAY['staff','trainers','external attendees'], ARRAY['identifiers','contact details','signature','photos (with consent)'], 'Maintain training records and capture lawful consent for related processing', 'consent', ARRAY['training organizers','accreditation bodies (where applicable)'], '7 years from training date', 'Encrypted database, signed URLs for signature images, role-based access', false, 'Training Coordinator', now(), now() + interval '1 year')
ON CONFLICT DO NOTHING;
