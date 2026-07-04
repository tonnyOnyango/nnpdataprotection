
CREATE TABLE public.retention_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL UNIQUE,
  live_retention_days integer NOT NULL,
  after_close_days integer NOT NULL,
  action text NOT NULL DEFAULT 'export_and_purge',
  notes text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.retention_policies TO authenticated;
GRANT ALL ON public.retention_policies TO service_role;
ALTER TABLE public.retention_policies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin/DPO can view retention policies" ON public.retention_policies FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));
CREATE POLICY "Admin can update retention policies" ON public.retention_policies FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role));

INSERT INTO public.retention_policies (entity_type, live_retention_days, after_close_days, notes) VALUES
  ('complaints', 365, 30, 'Export to PDF then purge 30 days after case closed'),
  ('dsar_requests', 365, 30, 'Export to PDF then purge 30 days after fulfilment'),
  ('consent_records', 3650, 365, 'Duration of consent + 12 months after withdrawal'),
  ('breach_records', 1825, 0, 'Keep 5 years (ODPC statutory minimum); redact reporter PII after 1 year'),
  ('activity_log', 730, 0, 'Rolling 2-year window');

CREATE TABLE public.purge_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  reference text,
  archive_path text,
  archive_sha256 text,
  purged_at timestamptz NOT NULL DEFAULT now(),
  purged_by uuid,
  purged_by_email text,
  trigger text NOT NULL DEFAULT 'admin_manual',
  reason text
);
GRANT SELECT, INSERT ON public.purge_audit TO authenticated;
GRANT ALL ON public.purge_audit TO service_role;
ALTER TABLE public.purge_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin/DPO can view purge audit" ON public.purge_audit FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));
CREATE INDEX idx_purge_audit_purged_at ON public.purge_audit (purged_at DESC);
CREATE INDEX idx_purge_audit_entity ON public.purge_audit (entity_type, entity_id);
