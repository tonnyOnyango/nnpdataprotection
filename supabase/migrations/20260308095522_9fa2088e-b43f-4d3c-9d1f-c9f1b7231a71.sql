
CREATE TABLE public.resolution_feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  rating text NOT NULL CHECK (rating IN ('satisfied', 'neutral', 'unsatisfied')),
  comment text,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (complaint_id)
);

ALTER TABLE public.resolution_feedback ENABLE ROW LEVEL SECURITY;

-- Admins/DPOs can view all feedback
CREATE POLICY "Admins and DPOs can view feedback"
  ON public.resolution_feedback FOR SELECT
  TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'dpo'::app_role));
