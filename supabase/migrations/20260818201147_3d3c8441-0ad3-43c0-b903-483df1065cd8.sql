CREATE TABLE public.consent_pack_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('roster_imported','pack_generated','sheet_generated','verification_viewed','portal_reset')),
  cohort text,
  scope text,
  reference text,
  batch_id uuid,
  event_id uuid,
  total_rows integer NOT NULL DEFAULT 0,
  consented_rows integer NOT NULL DEFAULT 0,
  skipped_rows integer NOT NULL DEFAULT 0,
  actor_id uuid,
  actor_email text,
  details jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.consent_pack_audit TO authenticated;
GRANT ALL ON public.consent_pack_audit TO service_role;

ALTER TABLE public.consent_pack_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can view consent pack audit"
ON public.consent_pack_audit FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));

CREATE POLICY "Admins and DPOs can add consent pack audit"
ON public.consent_pack_audit FOR INSERT TO authenticated
WITH CHECK (
  (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role))
  AND actor_id = auth.uid()
  AND event_type IN ('roster_imported','pack_generated','sheet_generated')
);

CREATE INDEX idx_consent_pack_audit_created_at ON public.consent_pack_audit (created_at DESC);
CREATE INDEX idx_consent_pack_audit_event_type ON public.consent_pack_audit (event_type);