import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { Resend } from "npm:resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface NotificationRequest {
  type: 'complaint_submitted' | 'dsar_submitted' | 'status_updated' | 'followup_response' | 'new_urgent';
  recipientEmail: string;
  recipientName: string;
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

const getEmailContent = (type: string, name: string, data: NotificationRequest['data']) => {
  const baseUrl = Deno.env.get("SITE_URL") || "https://nnpdataprotection.lovable.app";
  
  switch (type) {
    case 'complaint_submitted':
      return {
        subject: `Complaint Received - Reference ${data.referenceId}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Data Protection Complaint</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${name},</p>
              <p>We have received your data protection complaint. Your reference number is:</p>
              <p style="font-size: 24px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 20px; background: white; border-radius: 8px;">
                ${data.referenceId}
              </p>
              <p><strong>Category:</strong> ${data.category}</p>
              <p>We will review your complaint and respond within 14 working days as required by the Kenya Data Protection Act.</p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${baseUrl}/track-complaint" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  Track Your Complaint
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${data.dpoEmail || 'dpo@nyamirapoly.ac.ke'}
              </p>
            </div>
          </div>
        `,
      };

    case 'dsar_submitted':
      return {
        subject: `Data Subject Access Request Received - Reference ${data.referenceId}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">DSAR Confirmation</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${name},</p>
              <p>We have received your Data Subject Access Request. Your reference number is:</p>
              <p style="font-size: 24px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 20px; background: white; border-radius: 8px;">
                ${data.referenceId}
              </p>
              <p><strong>Request Type:</strong> ${data.requestType}</p>
              <p>We will process your request within 30 days as required by the Kenya Data Protection Act.</p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${baseUrl}/track-dsar" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  Track Your Request
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${data.dpoEmail || 'dpo@nyamirapoly.ac.ke'}
              </p>
            </div>
          </div>
        `,
      };

    case 'status_updated':
      return {
        subject: `Status Update - Reference ${data.referenceId}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">Status Update</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${name},</p>
              <p>The status of your request (Reference: <strong>${data.referenceId}</strong>) has been updated to:</p>
              <p style="font-size: 20px; font-weight: bold; color: #2d7a6d; text-align: center; padding: 15px; background: white; border-radius: 8px; text-transform: capitalize;">
                ${data.status}
              </p>
              <p style="text-align: center; margin-top: 30px;">
                <a href="${data.trackingUrl || baseUrl}" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
                  View Details
                </a>
              </p>
              <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
              <p style="font-size: 12px; color: #666;">
                For questions, contact the Data Protection Officer at ${data.dpoEmail || 'dpo@nyamirapoly.ac.ke'}
              </p>
            </div>
          </div>
        `,
      };

    case 'followup_response':
      return {
        subject: `New Response on Your Complaint - Reference ${data.referenceId}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
            <div style="background: linear-gradient(135deg, #2d7a6d 0%, #3d9a8a 100%); padding: 30px; text-align: center;">
              <h1 style="color: white; margin: 0;">New DPO Response</h1>
            </div>
            <div style="padding: 30px; background: #f9f9f9;">
              <p>Dear ${name},</p>
              <p>The Data Protection Officer has sent a new response regarding your complaint (Reference: <strong>${data.referenceId}</strong>).</p>
              ${data.messagePreview ? `
              <div style="background: white; border-left: 4px solid #2d7a6d; padding: 15px; border-radius: 0 8px 8px 0; margin: 20px 0;">
                <p style="margin: 0; color: #333; font-style: italic;">"${data.messagePreview}"</p>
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
                For questions, contact the Data Protection Officer at ${data.dpoEmail || 'dpo@nyamirapoly.ac.ke'}
              </p>
            </div>
          </div>
        `,
      };

    default:
      return {
        subject: 'Notification from Data Protection Portal',
        html: `<p>Dear ${name}, you have a new notification.</p>`,
      };
  }
};

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Authenticate the request - require DPO or admin role
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - authentication required' }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    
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
    const { data: hasDpoRole } = await supabase.rpc('has_role', {
      _user_id: userId,
      _role: 'dpo'
    });

    const { data: hasAdminRole } = await supabase.rpc('has_role', {
      _user_id: userId,
      _role: 'admin'
    });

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

    const emailContent = getEmailContent(type, recipientName, data);

    const emailResponse = await resend.emails.send({
      from: "Data Protection Portal <onboarding@resend.dev>",
      to: [recipientEmail],
      subject: emailContent.subject,
      html: emailContent.html,
    });

    console.log("Email sent successfully:", emailResponse);

    return new Response(
      JSON.stringify({ success: true, id: emailResponse.data?.id }),
      {
        status: 200,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error("Error in send-notification function:", errorMessage);
    return new Response(
      JSON.stringify({ error: 'Failed to send notification' }),
      {
        status: 500,
        headers: { "Content-Type": "application/json", ...corsHeaders },
      }
    );
  }
};

serve(handler);
