-- ================================================
-- Security Migration: Fix RLS policies for complaints, followups, and storage
-- ================================================

-- 1. Create a helper function to check if email matches complaint owner
-- This allows anonymous users to access their own complaints by email lookup
CREATE OR REPLACE FUNCTION public.email_owns_complaint(complaint_id uuid, check_email text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.complaints
    WHERE id = complaint_id
      AND LOWER(complainant_email) = LOWER(check_email)
  )
$$;

-- 2. Fix COMPLAINTS table policies
-- Drop existing overly permissive policies
DROP POLICY IF EXISTS "Anyone can view complaints for tracking" ON public.complaints;
DROP POLICY IF EXISTS "Authenticated users can view complaints" ON public.complaints;
DROP POLICY IF EXISTS "Authenticated users can update complaints" ON public.complaints;

-- Allow admins/DPOs to view all complaints
CREATE POLICY "Admins and DPOs can view all complaints"
ON public.complaints
FOR SELECT
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- Allow only admins/DPOs to update complaints
CREATE POLICY "Admins and DPOs can update complaints"
ON public.complaints
FOR UPDATE
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- 3. Fix COMPLAINT_FOLLOWUPS table policies
DROP POLICY IF EXISTS "Anyone can view followups" ON public.complaint_followups;
DROP POLICY IF EXISTS "Anyone can insert followups" ON public.complaint_followups;

-- Admins/DPOs can view all followups
CREATE POLICY "Admins and DPOs can view all followups"
ON public.complaint_followups
FOR SELECT
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- Admins/DPOs can insert followups with sender_type = 'admin'
CREATE POLICY "Admins and DPOs can insert admin followups"
ON public.complaint_followups
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  ) AND sender_type = 'admin'
);

-- 4. Fix COMPLAINT_FOLLOWUP_ATTACHMENTS table policies
DROP POLICY IF EXISTS "Anyone can view followup attachments" ON public.complaint_followup_attachments;
DROP POLICY IF EXISTS "Anyone can insert followup attachments" ON public.complaint_followup_attachments;

-- Admins/DPOs can view all followup attachments
CREATE POLICY "Admins and DPOs can view all followup attachments"
ON public.complaint_followup_attachments
FOR SELECT
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- Admins/DPOs can insert followup attachments
CREATE POLICY "Admins and DPOs can insert followup attachments"
ON public.complaint_followup_attachments
FOR INSERT
WITH CHECK (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- 5. Fix COMPLAINT_ATTACHMENTS table policies
DROP POLICY IF EXISTS "Anyone can view attachments" ON public.complaint_attachments;

-- Admins/DPOs can view all attachments
CREATE POLICY "Admins and DPOs can view attachments"
ON public.complaint_attachments
FOR SELECT
USING (
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);

-- 6. Fix STORAGE bucket - make it private
UPDATE storage.buckets
SET public = false
WHERE id = 'complaint-attachments';

-- 7. Fix storage.objects RLS policies
-- Drop any existing permissive policies for this bucket
DROP POLICY IF EXISTS "Anyone can view complaint attachments" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload complaint attachments" ON storage.objects;
DROP POLICY IF EXISTS "Public access to complaint attachments" ON storage.objects;

-- Allow anonymous and authenticated users to upload to the bucket (for complaint submission)
CREATE POLICY "Allow uploads to complaint attachments bucket"
ON storage.objects
FOR INSERT
TO anon, authenticated
WITH CHECK (bucket_id = 'complaint-attachments');

-- Only admins/DPOs can download files
CREATE POLICY "Admins and DPOs can access complaint attachments"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'complaint-attachments' AND
  auth.uid() IS NOT NULL AND (
    has_role(auth.uid(), 'admin'::app_role) OR
    has_role(auth.uid(), 'dpo'::app_role)
  )
);