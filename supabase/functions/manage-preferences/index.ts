import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const supabase = createClient(supabaseUrl, serviceRoleKey);

  try {
    const { action, email, token, preferences } = await req.json();

    // GET preferences by email (used on tracking page)
    if (action === 'get' && email) {
      const normalizedEmail = email.trim().toLowerCase();

      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (error) throw error;

      // Return defaults if no record exists
      const prefs = data || {
        email: normalizedEmail,
        status_updates: true,
        followup_responses: true,
        resolution_feedback: true,
        unsubscribe_token: null,
      };

      return new Response(
        JSON.stringify({ success: true, preferences: prefs }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // GET preferences by unsubscribe token (used on unsubscribe page)
    if (action === 'get_by_token' && token) {
      const { data, error } = await supabase
        .from('notification_preferences')
        .select('*')
        .eq('unsubscribe_token', token)
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid unsubscribe token' }),
          { status: 404, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }

      return new Response(
        JSON.stringify({ success: true, preferences: data }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // UPDATE preferences by email
    if (action === 'update' && email && preferences) {
      const normalizedEmail = email.trim().toLowerCase();

      const { data: existing } = await supabase
        .from('notification_preferences')
        .select('id')
        .eq('email', normalizedEmail)
        .maybeSingle();

      if (existing) {
        const { error } = await supabase
          .from('notification_preferences')
          .update({
            status_updates: preferences.status_updates ?? true,
            followup_responses: preferences.followup_responses ?? true,
            resolution_feedback: preferences.resolution_feedback ?? true,
            updated_at: new Date().toISOString(),
          })
          .eq('email', normalizedEmail);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('notification_preferences')
          .insert({
            email: normalizedEmail,
            status_updates: preferences.status_updates ?? true,
            followup_responses: preferences.followup_responses ?? true,
            resolution_feedback: preferences.resolution_feedback ?? true,
          });

        if (error) throw error;
      }

      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // UPDATE preferences by unsubscribe token
    if (action === 'update_by_token' && token && preferences) {
      const { error } = await supabase
        .from('notification_preferences')
        .update({
          status_updates: preferences.status_updates ?? true,
          followup_responses: preferences.followup_responses ?? true,
          resolution_feedback: preferences.resolution_feedback ?? true,
          updated_at: new Date().toISOString(),
        })
        .eq('unsubscribe_token', token);

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // UNSUBSCRIBE ALL by token
    if (action === 'unsubscribe_all' && token) {
      const { error } = await supabase
        .from('notification_preferences')
        .update({
          status_updates: false,
          followup_responses: false,
          resolution_feedback: false,
          updated_at: new Date().toISOString(),
        })
        .eq('unsubscribe_token', token);

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    return new Response(
      JSON.stringify({ error: 'Invalid action' }),
      { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.error('manage-preferences error:', msg);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
});
