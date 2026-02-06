import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

interface TrackRequest {
  email: string;
}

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

    if (req.method === 'POST' && action === 'track') {
      // Track DSAR requests by email
      const { email } = await req.json() as TrackRequest;

      if (!email || typeof email !== 'string') {
        return new Response(
          JSON.stringify({ error: 'Email is required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Basic email validation
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        return new Response(
          JSON.stringify({ error: 'Invalid email format' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Fetch DSAR requests for this email - only return non-sensitive fields
      const { data: dsarRequests, error } = await supabase
        .from('dsar_requests')
        .select('id, request_type, status, full_name, relationship_to_data, department, created_at, updated_at, deadline_at')
        .eq('email', normalizedEmail)
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching DSAR requests:', error);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch DSAR requests' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ requests: dsarRequests || [] }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (req.method === 'POST' && action === 'details') {
      // Get details for a specific DSAR request
      const { requestId, email } = await req.json() as { requestId: string; email: string };

      if (!requestId || !email) {
        return new Response(
          JSON.stringify({ error: 'Request ID and email are required' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const normalizedEmail = email.trim().toLowerCase();

      // Verify ownership and fetch request details
      const { data: request, error: requestError } = await supabase
        .from('dsar_requests')
        .select('id, request_type, status, full_name, relationship_to_data, department, description, created_at, updated_at, deadline_at')
        .eq('id', requestId)
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (requestError) {
        console.error('Error fetching DSAR request:', requestError);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch DSAR request' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      if (!request) {
        return new Response(
          JSON.stringify({ error: 'DSAR request not found or access denied' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ request }),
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
