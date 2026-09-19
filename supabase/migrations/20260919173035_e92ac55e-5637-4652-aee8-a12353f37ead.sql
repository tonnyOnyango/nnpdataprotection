ALTER TABLE public.consent_batch_rows
  ADD COLUMN purpose_choices text[] NOT NULL DEFAULT '{}'::text[];

ALTER TABLE public.consent_batches
  ADD COLUMN dpo_contact jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE public.consent_pack_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_key text NOT NULL UNIQUE DEFAULT 'default',
  dpo_name text NOT NULL DEFAULT '',
  dpo_email text NOT NULL DEFAULT '',
  dpo_phone text NOT NULL DEFAULT '',
  dpo_office text NOT NULL DEFAULT '',
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT consent_pack_settings_singleton CHECK (setting_key = 'default')
);

GRANT SELECT, INSERT, UPDATE ON public.consent_pack_settings TO authenticated;
GRANT ALL ON public.consent_pack_settings TO service_role;

ALTER TABLE public.consent_pack_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins and DPOs can view consent pack settings"
ON public.consent_pack_settings FOR SELECT TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dpo'::public.app_role));

CREATE POLICY "Admins and DPOs can create consent pack settings"
ON public.consent_pack_settings FOR INSERT TO authenticated
WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dpo'::public.app_role)) AND updated_by = auth.uid());

CREATE POLICY "Admins and DPOs can update consent pack settings"
ON public.consent_pack_settings FOR UPDATE TO authenticated
USING (public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dpo'::public.app_role))
WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'dpo'::public.app_role)) AND updated_by = auth.uid());

CREATE TRIGGER update_consent_pack_settings_updated_at
BEFORE UPDATE ON public.consent_pack_settings
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER audit_consent_pack_settings
AFTER INSERT OR UPDATE ON public.consent_pack_settings
FOR EACH ROW EXECUTE FUNCTION public.audit_record_change('consent_pack_setting');