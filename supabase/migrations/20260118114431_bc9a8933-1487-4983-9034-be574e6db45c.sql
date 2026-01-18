-- Add priority column to complaints table
ALTER TABLE public.complaints 
ADD COLUMN priority text DEFAULT 'medium';

-- Enable realtime for DSAR requests
ALTER PUBLICATION supabase_realtime ADD TABLE public.dsar_requests;