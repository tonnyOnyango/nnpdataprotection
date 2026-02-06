import { supabase } from '@/integrations/supabase/client';

interface DSARResult {
  id: string;
  request_type: string;
  status: string;
  full_name: string;
  relationship_to_data: string;
  department: string | null;
  created_at: string;
  updated_at: string;
  deadline_at: string | null;
}

interface DSARDetails extends DSARResult {
  description: string;
}

/**
 * Track DSAR requests by email using the secure edge function
 */
export const trackDSARByEmail = async (email: string): Promise<DSARResult[]> => {
  const { data, error } = await supabase.functions.invoke('track-dsar?action=track', {
    body: { email },
  });

  if (error) {
    console.error('Error tracking DSAR requests:', error);
    throw new Error('Failed to track DSAR requests');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.requests || [];
};

/**
 * Get details for a specific DSAR request by verifying email ownership
 */
export const getDSARDetails = async (requestId: string, email: string): Promise<DSARDetails> => {
  const { data, error } = await supabase.functions.invoke('track-dsar?action=details', {
    body: { requestId, email },
  });

  if (error) {
    console.error('Error fetching DSAR details:', error);
    throw new Error('Failed to fetch DSAR details');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.request;
};
