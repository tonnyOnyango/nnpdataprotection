
-- Grants for consent_purposes (public read of active rows is required by the signing form)
GRANT SELECT ON public.consent_purposes TO anon, authenticated;
GRANT ALL ON public.consent_purposes TO service_role;

-- Replace the FOR ALL admin/DPO policy with per-command policies so it does
-- not evaluate has_role() for anonymous SELECTs (which was raising 42501).
DROP POLICY IF EXISTS "Admins and DPOs can manage consent purposes" ON public.consent_purposes;

CREATE POLICY "Admins and DPOs can insert consent purposes"
  ON public.consent_purposes FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));

CREATE POLICY "Admins and DPOs can update consent purposes"
  ON public.consent_purposes FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));

CREATE POLICY "Admins and DPOs can delete consent purposes"
  ON public.consent_purposes FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'dpo'::app_role));

-- Allow the has_role helper to be executed by anon (safe: it only reads user_roles via SECURITY DEFINER).
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO anon;
