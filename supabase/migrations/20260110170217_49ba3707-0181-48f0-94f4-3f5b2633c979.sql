-- Drop the existing INSERT policy that uses incorrect role
DROP POLICY IF EXISTS "Anyone can submit complaints" ON public.complaints;

-- Create new INSERT policy that allows anonymous and authenticated users
CREATE POLICY "Anyone can submit complaints"
ON public.complaints
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Add SELECT policy for anonymous users to view complaints (for tracking and stats)
CREATE POLICY "Anyone can view complaints for tracking"
ON public.complaints
FOR SELECT
TO anon
USING (true);

-- Fix complaint_attachments INSERT policy
DROP POLICY IF EXISTS "Anyone can insert attachments" ON public.complaint_attachments;

CREATE POLICY "Anyone can insert attachments"
ON public.complaint_attachments
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Fix complaint_attachments SELECT policy
DROP POLICY IF EXISTS "Authenticated users can view attachments" ON public.complaint_attachments;

CREATE POLICY "Anyone can view attachments"
ON public.complaint_attachments
FOR SELECT
TO anon, authenticated
USING (true);

-- Fix complaint_followups INSERT policy
DROP POLICY IF EXISTS "Anyone can insert followups" ON public.complaint_followups;

CREATE POLICY "Anyone can insert followups"
ON public.complaint_followups
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Fix complaint_followups SELECT policy
DROP POLICY IF EXISTS "Anyone can view followups" ON public.complaint_followups;

CREATE POLICY "Anyone can view followups"
ON public.complaint_followups
FOR SELECT
TO anon, authenticated
USING (true);

-- Fix complaint_followup_attachments INSERT policy
DROP POLICY IF EXISTS "Anyone can insert followup attachments" ON public.complaint_followup_attachments;

CREATE POLICY "Anyone can insert followup attachments"
ON public.complaint_followup_attachments
FOR INSERT
TO anon, authenticated
WITH CHECK (true);

-- Fix complaint_followup_attachments SELECT policy
DROP POLICY IF EXISTS "Anyone can view followup attachments" ON public.complaint_followup_attachments;

CREATE POLICY "Anyone can view followup attachments"
ON public.complaint_followup_attachments
FOR SELECT
TO anon, authenticated
USING (true);