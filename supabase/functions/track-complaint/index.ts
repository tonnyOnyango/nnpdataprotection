import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface TrackRequest {
  email: string;
}

interface FollowupRequest {
  complaintId: string;
  email: string;
  message: string;
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const url = new URL(req.url);
    const action = url.searchParams.get('action');

    if (req.method === 'POST' && action === 'track-by-reference') {
      // Anonymous-safe lookup: only takes the complaint UUID and returns a
      // minimal, non-PII status view. Used for anonymously-submitted complaints.
      const { reference } = await req.json() as { reference: string };
      const ref = (reference || '').trim();
      const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!uuidRe.test(ref)) {
        return new Response(
          JSON.stringify({ error: 'Invalid reference number' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const { data: c, error } = await supabase
        .from('complaints')
        .select('id, status, category, data_controller, date_of_incident, created_at, updated_at, is_anonymous')
        .eq('id', ref)
        .maybeSingle();
      if (error) {
        console.error('Error fetching complaint by ref:', error);
        return new Response(
          JSON.stringify({ error: 'Lookup failed' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      // Uniform response — never disclose which check failed.
      if (!c) {
        return new Response(
          JSON.stringify({ complaint: null }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ complaint: c }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'track') {
      // Track complaints by email
      const { email } = await req.json() as TrackRequest;

      if (!email || typeof email !== 'string') {
        return new Response(
          JSON.stringify({ error: 'Email is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Fetch complaints for this email
      const { data: complaints, error } = await supabase
        .from('complaints')
        .select('id, status, category, data_controller, date_of_incident, created_at, updated_at')
        .eq('complainant_email', normalizedEmail)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching complaints:', error);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch complaints' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ complaints: complaints || [] }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'followups') {
      // Get followups for a specific complaint
      const { complaintId, email } = await req.json() as { complaintId: string; email: string };

      if (!complaintId || !email) {
        return new Response(
          JSON.stringify({ error: 'Complaint ID and email are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Verify ownership
      const { data: complaint, error: complaintError } = await supabase
        .from('complaints')
        .select('id')
        .eq('id', complaintId)
        .eq('complainant_email', normalizedEmail)
        .maybeSingle();

      if (complaintError || !complaint) {
        return new Response(
          JSON.stringify({ error: 'Complaint not found or access denied' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Fetch followups
      const { data: followups, error: followupsError } = await supabase
        .from('complaint_followups')
        .select('id, message, sender_type, created_at')
        .eq('complaint_id', complaintId)
        .order('created_at', { ascending: true });

      if (followupsError) {
        console.error('Error fetching followups:', followupsError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch followups' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ followups: followups || [] }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'submit-followup') {
      // Submit a followup message
      const { complaintId, email, message } = await req.json() as FollowupRequest;

      if (!complaintId || !email || !message) {
        return new Response(
          JSON.stringify({ error: 'Complaint ID, email, and message are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();
      const trimmedMessage = message.trim();

      if (!trimmedMessage) {
        return new Response(
          JSON.stringify({ error: 'Message cannot be empty' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (trimmedMessage.length > 5000) {
        return new Response(
          JSON.stringify({ error: 'Message too long (max 5000 characters)' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Verify ownership
      const { data: complaint, error: complaintError } = await supabase
        .from('complaints')
        .select('id')
        .eq('id', complaintId)
        .eq('complainant_email', normalizedEmail)
        .maybeSingle();

      if (complaintError || !complaint) {
        return new Response(
          JSON.stringify({ error: 'Complaint not found or access denied' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Insert followup
      const { data: followup, error: insertError } = await supabase
        .from('complaint_followups')
        .insert({
          complaint_id: complaintId,
          message: trimmedMessage,
          sender_type: 'complainant'
        })
        .select()
        .single();

      if (insertError) {
        console.error('Error inserting followup:', insertError);
        return new Response(
          JSON.stringify({ error: 'Failed to submit followup' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, followup }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'get-feedback') {
      const { complaintId, email } = await req.json() as { complaintId: string; email: string };

      if (!complaintId || !email) {
        return new Response(
          JSON.stringify({ error: 'Complaint ID and email are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Verify ownership
      const { data: complaint } = await supabase
        .from('complaints')
        .select('id')
        .eq('id', complaintId)
        .eq('complainant_email', normalizedEmail)
        .maybeSingle();

      if (!complaint) {
        return new Response(
          JSON.stringify({ error: 'Complaint not found or access denied' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { data: feedback } = await supabase
        .from('resolution_feedback')
        .select('rating, comment, created_at')
        .eq('complaint_id', complaintId)
        .maybeSingle();

      return new Response(
        JSON.stringify({ feedback }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'submit-feedback') {
      const { complaintId, email, rating, comment } = await req.json() as {
        complaintId: string; email: string; rating: string; comment?: string;
      };

      if (!complaintId || !email || !rating) {
        return new Response(
          JSON.stringify({ error: 'Complaint ID, email, and rating are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!['satisfied', 'neutral', 'unsatisfied'].includes(rating)) {
        return new Response(
          JSON.stringify({ error: 'Invalid rating value' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const trimmedComment = typeof comment === 'string' ? comment.trim() : '';
      if (trimmedComment.length > 2000) {
        return new Response(
          JSON.stringify({ error: 'Comment exceeds 2000 character limit' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Verify ownership and resolved status
      const { data: complaint } = await supabase
        .from('complaints')
        .select('id, status')
        .eq('id', complaintId)
        .eq('complainant_email', normalizedEmail)
        .maybeSingle();

      if (!complaint) {
        return new Response(
          JSON.stringify({ error: 'Complaint not found or access denied' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (complaint.status !== 'resolved' && complaint.status !== 'rejected') {
        return new Response(
          JSON.stringify({ error: 'Feedback can only be submitted for resolved or rejected complaints' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Check if feedback already exists
      const { data: existing } = await supabase
        .from('resolution_feedback')
        .select('id')
        .eq('complaint_id', complaintId)
        .maybeSingle();

      if (existing) {
        return new Response(
          JSON.stringify({ error: 'Feedback has already been submitted for this complaint' }),
          { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const { error: insertError } = await supabase
        .from('resolution_feedback')
        .insert({
          complaint_id: complaintId,
          rating,
          comment: trimmedComment ? trimmedComment : null,
        });

      if (insertError) {
        console.error('Error inserting feedback:', insertError);
        return new Response(
          JSON.stringify({ error: 'Failed to submit feedback' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ success: true }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'An unexpected error occurred' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
