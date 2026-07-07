import { supabase } from '@/integrations/supabase/client';

interface ComplaintResult {
  id: string;
  status: string;
  category: string;
  data_controller: string;
  date_of_incident: string;
  created_at: string;
  updated_at: string;
}

interface Followup {
  id: string;
  message: string;
  sender_type: string;
  created_at: string;
}

/**
 * Track complaints by email using the secure edge function
 */
export const trackComplaintsByEmail = async (email: string): Promise<ComplaintResult[]> => {
  const { data, error } = await supabase.functions.invoke('track-complaint?action=track', {
    body: { email },
  });

  if (error) {
    console.error('Error tracking complaints:', error);
    throw new Error('Failed to track complaints');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.complaints || [];
};

/**
 * Track a single complaint by its reference number (UUID). Used by anonymous
 * submitters who did not provide an email at intake.
 */
export const trackComplaintByReference = async (
  reference: string,
): Promise<ComplaintResult | null> => {
  const { data, error } = await supabase.functions.invoke(
    'track-complaint?action=track-by-reference',
    { body: { reference } },
  );
  if (error) {
    console.error('Error tracking by reference:', error);
    throw new Error('Failed to look up complaint');
  }
  if (data?.error) throw new Error(data.error);
  return data?.complaint || null;
};

/**
 * Get followups for a complaint by verifying email ownership
 */
export const getComplaintFollowups = async (complaintId: string, email: string): Promise<Followup[]> => {
  const { data, error } = await supabase.functions.invoke('track-complaint?action=followups', {
    body: { complaintId, email },
  });

  if (error) {
    console.error('Error fetching followups:', error);
    throw new Error('Failed to fetch followups');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.followups || [];
};

/**
 * Submit a followup message as a complainant
 */
export const submitComplainantFollowup = async (
  complaintId: string,
  email: string,
  message: string
): Promise<Followup> => {
  const { data, error } = await supabase.functions.invoke('track-complaint?action=submit-followup', {
    body: { complaintId, email, message },
  });

  if (error) {
    console.error('Error submitting followup:', error);
    throw new Error('Failed to submit followup');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.followup;
};

/**
 * Get existing resolution feedback for a complaint
 */
export const getResolutionFeedback = async (
  complaintId: string,
  email: string
): Promise<{ rating: string; comment: string | null; created_at: string } | null> => {
  const { data, error } = await supabase.functions.invoke('track-complaint?action=get-feedback', {
    body: { complaintId, email },
  });

  if (error) {
    throw new Error('Failed to fetch feedback');
  }

  if (data?.error) {
    throw new Error(data.error);
  }

  return data?.feedback || null;
};

/**
 * Submit resolution feedback for a resolved complaint
 */
export const submitResolutionFeedback = async (
  complaintId: string,
  email: string,
  rating: string,
  comment?: string
): Promise<void> => {
  const { data, error } = await supabase.functions.invoke('track-complaint?action=submit-feedback', {
    body: { complaintId, email, rating, comment },
  });

  if (error) {
    throw new Error('Failed to submit feedback');
  }

  if (data?.error) {
    throw new Error(data.error);
  }
};
