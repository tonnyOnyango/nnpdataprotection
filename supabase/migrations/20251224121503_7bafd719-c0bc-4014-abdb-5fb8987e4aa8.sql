-- Add new columns for educational institution context
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS department text;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS complainant_id text;
ALTER TABLE public.complaints ADD COLUMN IF NOT EXISTS complainant_type text DEFAULT 'student';