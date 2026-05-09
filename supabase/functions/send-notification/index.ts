import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from "npm:resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const esc = (s: unknown): string =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

interface NotificationRequest {
  type: 'complaint_submitted' | 'dsar_submitted' | 'status_updated' | 'followup_response' | 'new_urgent';
  recipientEmail: string;
  recipientName: string;
  language?: 'en' | 'sw';
  data: {
    referenceId?: string;
    category?: string;
    requestType?: string;
    status?: string;
    trackingUrl?: string;
    dpoEmail?: string;
    messagePreview?: string;
  };
}

const i18n = {
  en: {
    greeting: 'Dear',
    refLabel: 'Your reference number is:',
    category: 'Category',
    requestType: 'Request Type',
    statusUpdated: 'The status of your request',
    statusUpdatedTo: 'has been updated to:',
    complaintSubject: 'Complaint Received - Reference',
    dsarSubject: 'Data Subject Access Request Received - Reference',
    statusSubject: 'Status Update - Reference',
    followupSubject: 'New Response on Your Complaint - Reference',
    complaintHeader: 'Data Protection Complaint',
    dsarHeader: 'DSAR Confirmation',
    statusHeader: 'Status Update',
    followupHeader: 'New DPO Response',
    complaintBody: 'We have received your data protection complaint.',
    dsarBody: 'We have received your Data Subject Access Request.',
    complaintSLA: 'We will review your complaint and respond within 14 working days as required by the Kenya Data Protection Act.',
    dsarSLA: 'We will process your request within 30 days as required by the Kenya Data Protection Act.',
    trackComplaint: 'Track Your Complaint',
    trackRequest: 'Track Your Request',
    viewDetails: 'View Details',
    viewRespond: 'View & Respond',
    followupBody: 'The Data Protection Officer has sent a new response regarding your complaint',
    followupViewMsg: 'You can view the full message and respond by tracking your complaint below.',
    contactDPO: 'For questions, contact the Data Protection Officer at',
    unsubLink: 'Manage notification preferences or unsubscribe',
  },
  sw: {
    greeting: 'Mpendwa',
    refLabel: 'Nambari yako ya rejeleo ni:',
    category: 'Kategoria',
    requestType: 'Aina ya Ombi',
    statusUpdated: 'Hali ya ombi lako',
    statusUpdatedTo: 'imebadilishwa kuwa:',
    complaintSubject: 'Lalamiko Limepokelewa - Rejeleo',
    dsarSubject: 'Ombi la DSAR Limepokelewa - Rejeleo',
    statusSubject: 'Sasisho la Hali - Rejeleo',
    followupSubject: 'Jibu Jipya Kwenye Lalamiko Lako - Rejeleo',
    complaintHeader: 'Lalamiko la Ulinzi wa Data',
    dsarHeader: 'Uthibitisho wa DSAR',
    statusHeader: 'Sasisho la Hali',
    followupHeader: 'Jibu Jipya kutoka DPO',
    complaintBody: 'Tumepokea lalamiko lako la ulinzi wa data.',
    dsarBody: 'Tumepokea Ombi lako la Ufikiaji wa Mhusika wa Data.',
    complaintSLA: 'Tutakagua lalamiko lako na kujibu ndani ya siku 14 za kazi kama inavyohitajika na Sheria ya Ulinzi wa Data ya Kenya.',
    dsarSLA: 'Tutachakata ombi lako ndani ya siku 30 kama inavyohitajika na Sheria ya Ulinzi wa Data ya Kenya.',
    trackComplaint: 'Fuatilia Lalamiko Lako',
    trackRequest: 'Fuatilia Ombi Lako',
    viewDetails: 'Tazama Maelezo',
    viewRespond: 'Tazama na Jibu',
    followupBody: 'Afisa wa Ulinzi wa Data ametuma jibu jipya kuhusu lalamiko lako',
    followupViewMsg: 'Unaweza kuona ujumbe kamili na kujibu kwa kufuatilia lalamiko lako hapa chini.',
    contactDPO: 'Kwa maswali, wasiliana na Afisa wa Ulinzi wa Data kupitia',
    unsubLink: 'Simamia mapendeleo ya arifa au jiondoe',
  },
} as const;

// Map notification types to preference keys
const typeToPreferenceKey: Record<string, string> = {
  status_updated: 'status_updates',
  followup_response: 'followup_responses',
};

const getUnsubscribeFooter = (token: string | null, baseUrl: string) => {
  if (!token) return '';
  return `
    <div style="text-align: center; margin-top: 20px; padding-top: 15px; border-top: 1px solid #eee;">
      <a href="${baseUrl}/unsubscribe?token=${token}" style="color: #999; font-size: 11px; text-decoration: underline;">
        Manage notification preferences or unsubscribe
      </a>
    </div>
  `;
};

const getEmailContent = (type: string, name: string, data: NotificationRequest['data'], unsubscribeToken: string | null) => {
  const baseUrl = Deno.env.get("SITE_URL") || "https://nnpdataprotection.lovable.app";
  const unsubFooter = getUnsubscribeFooter(unsubscribeToken, baseUrl);
  const safeName = esc(name);
  const safeRef = esc(data.referenceId);
  const safeCategory = esc(data.category);
  const safeRequestType = esc(data.requestType);
  const safeStatus = esc(data.status);
  const safeDpoEmail = esc(data.dpoEmail || 'dpo@nyamirapoly.ac.ke');
  const safeMessagePreview = data.messagePreview ? esc(data.messagePreview) : '';

  // Only allow trackingUrl that points to our own SITE_URL; otherwise fall back.
  const safeTrackingUrl = (() => {
    const candidate = (data.trackingUrl || '').trim();
    if (!candidate) return baseUrl;
    try {
      const u = new URL(candidate);
      const b = new URL(baseUrl);
      if (u.origin === b.origin && (u.protocol === 'https:' || u.protocol === 'http:')) {
        return esc(u.toString());
      }
    } catch (_) {
      // fall through
    }
    return baseUrl;
  })();

  switch (type) {
    case 'complaint_submitted':
      return {
        subject: `Complaint Received - Reference ${data.referenceId ?? ''}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Data Protection Complaint</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${safeName},</p>
              <p>We have received your data protection complaint. Your reference number is:</p>
              <p style="font-size: 24px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 20px; background: white; border-radius: 8px;">
                ${safeRef}
              </p>
              <p><strong>Category:</strong> ${safeCategory}</p>
              <p>We will review your complaint and respond within 14 working days as required by the Kenya Data Protection Act.</p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${baseUrl}/track-complaint" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  Track Your Complaint
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${safeDpoEmail}
              </p>
              ${unsubFooter}
            </div>
          </div>
        `,
      };

    case 'dsar_submitted':
      return {
        subject: `Data Subject Access Request Received - Reference ${data.referenceId ?? ''}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">DSAR Confirmation</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${safeName},</p>
              <p>We have received your Data Subject Access Request. Your reference number is:</p>
              <p style="font-size: 24px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 20px; background: white; border-radius: 8px;">
                ${safeRef}
              </p>
              <p><strong>Request Type:</strong> ${safeRequestType}</p>
              <p>We will process your request within 30 days as required by the Kenya Data Protection Act.</p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${baseUrl}/track-dsar" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  Track Your Request
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${safeDpoEmail}
              </p>
              ${unsubFooter}
            </div>
          </div>
        `,
      };

    case 'status_updated':
      return {
        subject: `Status Update - Reference ${data.referenceId ?? ''}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Status Update</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${safeName},</p>
              <p>The status of your request (Reference: <strong>${safeRef}</strong>) has been updated to:</p>
              <p style="font-size: 20px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 15px; background: white; border-radius: 8px; text-transform: capitalize;">
                ${safeStatus}
              </p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${safeTrackingUrl}" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  View Details
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${safeDpoEmail}
              </p>
              ${unsubFooter}
            </div>
          </div>
        `,
      };

    case 'followup_response':
      return {
        subject: `New Response on Your Complaint - Reference ${data.referenceId ?? ''}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">New DPO Response</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${safeName},</p>
              <p>The Data Protection Officer has sent a new response regarding your complaint (Reference: <strong>${safeRef}</strong>).</p>
              ${safeMessagePreview ? `
              <div style="background: white; border-left: 4px solid #2d7a6d; padding: 15px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                <p style="margin: 0; color: #333; font-style: italic;">"${safeMessagePreview}"</p>
              </div>
              ` : ''}
              <p>You can view the full message and respond by tracking your complaint below.</p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${baseUrl}/track-complaint" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  View &amp; Respond
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${safeDpoEmail}
              </p>
              ${unsubFooter}
            </div>
          </div>
        `,
      };

    default:
      return {
        subject: 'Notification from Data Protection Portal',
        html: `<p>Dear ${safeName}, you have a new notification.</p>${unsubFooter}`,
      };
  }
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - authentication required' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify the JWT and get user claims
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication token' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const userId = claimsData.claims.sub;

    // Check if user has DPO or admin role
    const { data: hasDpoRole } = await supabase.rpc('has_role', { _user_id: userId, _role: 'dpo' });
    const { data: hasAdminRole } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });

    if (!hasDpoRole && !hasAdminRole) {
      return new Response(
        JSON.stringify({ error: 'Insufficient permissions - DPO or admin role required' }),
        { status: 403, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const { type, recipientEmail, recipientName, data }: NotificationRequest = await req.json();

    if (!recipientEmail || !type) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { status: 400, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Use service role client to check notification preferences
    const serviceClient = createClient(supabaseUrl, serviceRoleKey);
    const normalizedEmail = recipientEmail.trim().toLowerCase();

    // Check preferences - get or create record
    let unsubscribeToken: string | null = null;
    const preferenceKey = typeToPreferenceKey[type];

    const { data: prefData } = await serviceClient
      .from('notification_preferences')
      .select('*')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (prefData) {
      unsubscribeToken = prefData.unsubscribe_token;

      // Check if this notification type is opted out
      if (preferenceKey && prefData[preferenceKey] === false) {
        console.log(`Notification skipped - ${type} opted out by ${normalizedEmail}`);
        await serviceClient.from('activity_log').insert({
          entity_type: 'notification',
          entity_id: crypto.randomUUID(),
          action: 'notification_skipped',
          actor_email: normalizedEmail,
          new_value: type,
          details: { reason: 'opted_out', preference_key: preferenceKey },
        });
        return new Response(
          JSON.stringify({ success: true, skipped: true, reason: 'opted_out' }),
          { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
        );
      }
    } else {
      // Create a preference record for the unsubscribe link
      const { data: newPref } = await serviceClient
        .from('notification_preferences')
        .insert({ email: normalizedEmail })
        .select('unsubscribe_token')
        .single();

      unsubscribeToken = newPref?.unsubscribe_token || null;
    }

    const emailContent = getEmailContent(type, recipientName, data, unsubscribeToken);

    const emailResponse = await resend.emails.send({
      from: "Data Protection Portal <onboarding@resend.dev>",
      to: [recipientEmail],
      subject: emailContent.subject,
      html: emailContent.html,
    });

    console.log("Email sent successfully:", emailResponse);

    await serviceClient.from('activity_log').insert({
      entity_type: 'notification',
      entity_id: crypto.randomUUID(),
      action: emailResponse.error ? 'notification_failed' : 'notification_sent',
      actor_email: normalizedEmail,
      new_value: type,
      details: { resend_id: emailResponse.data?.id, error: emailResponse.error?.message },
    });

    return new Response(
      JSON.stringify({ success: true, id: emailResponse.data?.id }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error in send-notification function:", errorMessage);
    return new Response(
      JSON.stringify({ error: 'Failed to send notification' }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
