-- Create enum for DSAR request types
CREATE TYPE public.dsar_request_type AS ENUM (
  'access',
  'rectification', 
  'erasure',
  'restriction',
  'portability',
  'objection'
);

-- Create enum for DSAR status
CREATE TYPE public.dsar_status AS ENUM (
  'pending',
  'in_progress',
  'completed',
  'rejected'
);

-- Create DSAR requests table
CREATE TABLE public.dsar_requests (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  request_type dsar_request_type NOT NULL,
  status dsar_status NOT NULL DEFAULT 'pending',
  
  -- Requester details
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  id_number TEXT,
  
  -- Request details
  description TEXT NOT NULL,
  
  -- For verification
  relationship_to_data TEXT NOT NULL, -- student, staff, alumni, external
  department TEXT,
  
  -- Admin fields
  admin_notes TEXT,
  processed_by UUID REFERENCES auth.users(id),
  processed_at TIMESTAMP WITH TIME ZONE,
  
  -- Timestamps
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.dsar_requests ENABLE ROW LEVEL SECURITY;

-- RLS Policies
-- Anyone can submit a DSAR request
CREATE POLICY "Anyone can submit DSAR requests"
ON public.dsar_requests
FOR INSERT
WITH CHECK (true);

-- DPOs and Admins can view all DSAR requests
CREATE POLICY "DPOs can view all DSAR requests"
ON public.dsar_requests
FOR SELECT
USING (
  has_role(auth.uid(), 'dpo'::app_role) OR 
  has_role(auth.uid(), 'admin'::app_role)
);

-- DPOs and Admins can update DSAR requests
CREATE POLICY "DPOs can update DSAR requests"
ON public.dsar_requests
FOR UPDATE
USING (
  has_role(auth.uid(), 'dpo'::app_role) OR 
  has_role(auth.uid(), 'admin'::app_role)
);

-- Trigger for updated_at
CREATE TRIGGER update_dsar_requests_updated_at
BEFORE UPDATE ON public.dsar_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();