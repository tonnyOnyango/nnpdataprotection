-- Create complaint_followups table for follow-up messages and documents
CREATE TABLE public.complaint_followups (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  complaint_id UUID NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  sender_type TEXT NOT NULL DEFAULT 'complainant' CHECK (sender_type IN ('complainant', 'admin')),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create complaint_followup_attachments table for follow-up documents
CREATE TABLE public.complaint_followup_attachments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  followup_id UUID NOT NULL REFERENCES public.complaint_followups(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  mime_type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.complaint_followups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.complaint_followup_attachments ENABLE ROW LEVEL SECURITY;

-- RLS policies for complaint_followups
CREATE POLICY "Anyone can insert followups" ON public.complaint_followups
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can view followups" ON public.complaint_followups
  FOR SELECT USING (true);

-- RLS policies for complaint_followup_attachments
CREATE POLICY "Anyone can insert followup attachments" ON public.complaint_followup_attachments
  FOR INSERT WITH CHECK (true);

CREATE POLICY "Anyone can view followup attachments" ON public.complaint_followup_attachments
  FOR SELECT USING (true);