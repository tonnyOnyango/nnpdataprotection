-- Add deadline columns as regular columns (will be set by trigger)
ALTER TABLE public.complaints 
ADD COLUMN deadline_at timestamp with time zone;

ALTER TABLE public.dsar_requests 
ADD COLUMN deadline_at timestamp with time zone;

-- Update existing records with deadlines
UPDATE public.complaints SET deadline_at = created_at + interval '14 days' WHERE deadline_at IS NULL;
UPDATE public.dsar_requests SET deadline_at = created_at + interval '30 days' WHERE deadline_at IS NULL;

-- Create trigger function for complaints deadline
CREATE OR REPLACE FUNCTION public.set_complaint_deadline()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.deadline_at IS NULL THEN
    NEW.deadline_at := NEW.created_at + interval '14 days';
  END IF;
  RETURN NEW;
END;
$$;

-- Create trigger function for DSAR deadline
CREATE OR REPLACE FUNCTION public.set_dsar_deadline()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.deadline_at IS NULL THEN
    NEW.deadline_at := NEW.created_at + interval '30 days';
  END IF;
  RETURN NEW;
END;
$$;

-- Create triggers
CREATE TRIGGER set_complaint_deadline_trigger
  BEFORE INSERT ON public.complaints
  FOR EACH ROW
  EXECUTE FUNCTION public.set_complaint_deadline();

CREATE TRIGGER set_dsar_deadline_trigger
  BEFORE INSERT ON public.dsar_requests
  FOR EACH ROW
  EXECUTE FUNCTION public.set_dsar_deadline();

-- Create activity_log table for audit trail
CREATE TABLE public.activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL,
  entity_id uuid NOT NULL,
  action text NOT NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text,
  old_value text,
  new_value text,
  details jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create index for faster queries
CREATE INDEX idx_activity_log_entity ON public.activity_log(entity_type, entity_id);
CREATE INDEX idx_activity_log_created ON public.activity_log(created_at DESC);

-- Enable RLS
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- Only admins and DPOs can view activity logs
CREATE POLICY "Admins and DPOs can view activity logs"
ON public.activity_log
FOR SELECT
USING (
  auth.uid() IS NOT NULL 
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
);

-- Only admins and DPOs can insert activity logs
CREATE POLICY "Admins and DPOs can insert activity logs"
ON public.activity_log
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL 
  AND (has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'dpo'))
);

-- Create function to log activity
CREATE OR REPLACE FUNCTION public.log_activity(
  _entity_type text,
  _entity_id uuid,
  _action text,
  _old_value text DEFAULT NULL,
  _new_value text DEFAULT NULL,
  _details jsonb DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _log_id uuid;
  _actor_email text;
BEGIN
  -- Get actor email
  SELECT email INTO _actor_email FROM auth.users WHERE id = auth.uid();
  
  INSERT INTO public.activity_log (entity_type, entity_id, action, actor_id, actor_email, old_value, new_value, details)
  VALUES (_entity_type, _entity_id, _action, auth.uid(), _actor_email, _old_value, _new_value, _details)
  RETURNING id INTO _log_id;
  
  RETURN _log_id;
END;
$$;