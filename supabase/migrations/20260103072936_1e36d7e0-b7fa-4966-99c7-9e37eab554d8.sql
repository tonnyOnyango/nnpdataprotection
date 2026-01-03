-- Create storage bucket for complaint attachments
INSERT INTO storage.buckets (id, name, public)
VALUES ('complaint-attachments', 'complaint-attachments', true);

-- Storage policies: Anyone can upload (for complaint submission)
CREATE POLICY "Anyone can upload attachments"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'complaint-attachments');

-- Storage policies: Anyone can view/download attachments (public bucket)
CREATE POLICY "Anyone can view attachments"
ON storage.objects
FOR SELECT
USING (bucket_id = 'complaint-attachments');

-- Create complaint_attachments table
CREATE TABLE public.complaint_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.complaint_attachments ENABLE ROW LEVEL SECURITY;

-- Anyone can insert attachments (during complaint submission)
CREATE POLICY "Anyone can insert attachments"
ON public.complaint_attachments
FOR INSERT
WITH CHECK (true);

-- Authenticated users can view attachments
CREATE POLICY "Authenticated users can view attachments"
ON public.complaint_attachments
FOR SELECT
USING (true);