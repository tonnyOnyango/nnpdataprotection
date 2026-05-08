import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { Resend } from "npm:resend@2.0.0";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const esc = (s: unknown): string =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

interface EscalationItem {
  id: string;
  type: "complaint" | "dsar";
  reference: string;
  category: string;
  complainantName: string;
  deadline: string;
  daysRemaining: number;
  status: string;
  priority: string;
}

const getDpoEmails = async (supabase: ReturnType<typeof createClient>): Promise<string[]> => {
  // Get all users with DPO or admin roles
  const { data: roles } = await supabase
    .from("user_roles")
    .select("user_id, role")
    .in("role", ["dpo", "admin"]);

  if (!roles || roles.length === 0) return [];

  const userIds = [...new Set(roles.map((r: { user_id: string }) => r.user_id))];

  const { data: profiles } = await supabase
    .from("profiles")
    .select("user_id, full_name")
    .in("user_id", userIds);

  // Use the admin API to get emails
  const emails: string[] = [];
  for (const userId of userIds) {
    const { data: userData } = await supabase.auth.admin.getUserById(userId as string);
    if (userData?.user?.email) {
      emails.push(userData.user.email);
    }
  }

  return emails;
};

const buildAlertEmail = (
  overdue: EscalationItem[],
  approaching: EscalationItem[],
  baseUrl: string
) => {
  const overdueRows = overdue
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 10px; font-weight: bold; color: #dc2626;">${esc(item.reference)}</td>
        <td style="padding: 10px;">${item.type === "complaint" ? "Complaint" : "DSAR"}</td>
        <td style="padding: 10px;">${esc(item.category)}</td>
        <td style="padding: 10px;">${esc(item.complainantName)}</td>
        <td style="padding: 10px; color: #dc2626; font-weight: bold;">${Math.abs(item.daysRemaining)} day${Math.abs(item.daysRemaining) !== 1 ? "s" : ""} overdue</td>
        <td style="padding: 10px; text-transform: capitalize;">${esc(item.priority)}</td>
      </tr>`
    )
    .join("");

  const approachingRows = approaching
    .map(
      (item) => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 10px; font-weight: bold; color: #f59e0b;">${esc(item.reference)}</td>
        <td style="padding: 10px;">${item.type === "complaint" ? "Complaint" : "DSAR"}</td>
        <td style="padding: 10px;">${esc(item.category)}</td>
        <td style="padding: 10px;">${esc(item.complainantName)}</td>
        <td style="padding: 10px; color: #f59e0b; font-weight: bold;">${item.daysRemaining} day${item.daysRemaining !== 1 ? "s" : ""} remaining</td>
        <td style="padding: 10px; text-transform: capitalize;">${esc(item.priority)}</td>
      </tr>`
    )
    .join("");

  const tableHeader = `
    <tr style="background: #f3f4f6;">
      <th style="padding: 10px; text-align: left;">Reference</th>
      <th style="padding: 10px; text-align: left;">Type</th>
      <th style="padding: 10px; text-align: left;">Category</th>
      <th style="padding: 10px; text-align: left;">Complainant</th>
      <th style="padding: 10px; text-align: left;">Deadline</th>
      <th style="padding: 10px; text-align: left;">Priority</th>
    </tr>`;

  let overdueSection = "";
  if (overdue.length > 0) {
    overdueSection = `
      <div style="margin-bottom: 30px;">
        <h2 style="color: #dc2626; margin-bottom: 10px;">🚨 Overdue (${overdue.length})</h2>
        <p style="color: #666; margin-bottom: 15px;">These items have passed their compliance deadline and require immediate attention.</p>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #eee; border-radius: 8px;">
          ${tableHeader}
          ${overdueRows}
        </table>
      </div>`;
  }

  let approachingSection = "";
  if (approaching.length > 0) {
    approachingSection = `
      <div style="margin-bottom: 30px;">
        <h2 style="color: #f59e0b; margin-bottom: 10px;">⚠️ Approaching Deadline (${approaching.length})</h2>
        <p style="color: #666; margin-bottom: 15px;">These items have deadlines within the next 3 days.</p>
        <table style="width: 100%; border-collapse: collapse; border: 1px solid #eee; border-radius: 8px;">
          ${tableHeader}
          ${approachingRows}
        </table>
      </div>`;
  }

  return {
    subject: `⚠️ Escalation Alert: ${overdue.length} overdue, ${approaching.length} approaching deadline`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto;">
        <div style="background: linear-gradient(135deg, #dc2626 0%, #f59e0b 100%); padding: 30px; text-align: center;">
          <h1 style="color: white; margin: 0;">Auto-Escalation Alert</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0;">Data Protection Compliance</p>
        </div>
        <div style="padding: 30px; background: #f9f9f9;">
          <p>This is an automated compliance alert from the Data Protection Portal. The following items require your attention:</p>
          ${overdueSection}
          ${approachingSection}
          <p style="text-align: center; margin-top: 30px;">
            <a href="${baseUrl}/admin" style="background: #2d7a6d; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px;">
              Open Admin Dashboard
            </a>
          </p>
          <hr style="margin: 30px 0; border: none; border-top: 1px solid #ddd;">
          <p style="font-size: 12px; color: #666; text-align: center;">
            This is an automated message from the NNP Data Protection Portal.
            To manage escalation settings, contact the system administrator.
          </p>
        </div>
      </div>
    `,
  };
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const cronSecret = Deno.env.get("CRON_SECRET");

    // Authorization: accept either a matching cron secret header (for scheduled runs)
    // or a JWT belonging to an admin/DPO user.
    const providedCronSecret = req.headers.get("x-cron-secret");
    const authHeader = req.headers.get("Authorization");
    let authorized = false;

    if (cronSecret && providedCronSecret && providedCronSecret === cronSecret) {
      authorized = true;
    } else if (authHeader?.startsWith("Bearer ")) {
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const userClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const token = authHeader.replace("Bearer ", "");
      const { data: claimsData, error: claimsError } = await userClient.auth.getClaims(token);
      if (!claimsError && claimsData?.claims?.sub) {
        const uid = claimsData.claims.sub as string;
        const { data: isAdmin } = await userClient.rpc("has_role", { _user_id: uid, _role: "admin" });
        const { data: isDpo } = await userClient.rpc("has_role", { _user_id: uid, _role: "dpo" });
        if (isAdmin || isDpo) authorized = true;
      }
    }

    if (!authorized) {
      console.error("[auto-escalation] unauthorized invocation");
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    // Fetch open complaints with deadlines
    const { data: complaints, error: complaintsError } = await supabase
      .from("complaints")
      .select("id, complainant_name, category, deadline_at, status, priority, created_at")
      .in("status", ["pending", "reviewing"])
      .not("deadline_at", "is", null);

    if (complaintsError) {
      console.error("Error fetching complaints:", complaintsError);
      throw complaintsError;
    }

    // Fetch open DSAR requests with deadlines
    const { data: dsarRequests, error: dsarError } = await supabase
      .from("dsar_requests")
      .select("id, full_name, request_type, deadline_at, status, created_at")
      .in("status", ["pending", "in_progress"])
      .not("deadline_at", "is", null);

    if (dsarError) {
      console.error("Error fetching DSAR requests:", dsarError);
      throw dsarError;
    }

    const overdue: EscalationItem[] = [];
    const approaching: EscalationItem[] = [];

    // Process complaints
    for (const c of complaints || []) {
      const deadline = new Date(c.deadline_at);
      const daysRemaining = Math.ceil(
        (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      const item: EscalationItem = {
        id: c.id,
        type: "complaint",
        reference: c.id.slice(0, 8).toUpperCase(),
        category: c.category,
        complainantName: c.complainant_name,
        deadline: c.deadline_at,
        daysRemaining,
        status: c.status,
        priority: c.priority || "medium",
      };

      if (daysRemaining < 0) {
        overdue.push(item);
      } else if (daysRemaining <= 3) {
        approaching.push(item);
      }
    }

    // Process DSAR requests
    for (const d of dsarRequests || []) {
      const deadline = new Date(d.deadline_at);
      const daysRemaining = Math.ceil(
        (deadline.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
      );

      const item: EscalationItem = {
        id: d.id,
        type: "dsar",
        reference: d.id.slice(0, 8).toUpperCase(),
        category: d.request_type,
        complainantName: d.full_name,
        deadline: d.deadline_at,
        daysRemaining,
        status: d.status,
        priority: "medium",
      };

      if (daysRemaining < 0) {
        overdue.push(item);
      } else if (daysRemaining <= 3) {
        approaching.push(item);
      }
    }

    // Sort by urgency (most overdue first)
    overdue.sort((a, b) => a.daysRemaining - b.daysRemaining);
    approaching.sort((a, b) => a.daysRemaining - b.daysRemaining);

    const totalEscalations = overdue.length + approaching.length;

    if (totalEscalations === 0) {
      console.log("No escalations needed. All items within deadlines.");
      return new Response(
        JSON.stringify({
          success: true,
          message: "No escalations needed",
          overdue: 0,
          approaching: 0,
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    // Get DPO/admin emails
    const dpoEmails = await getDpoEmails(supabase);

    if (dpoEmails.length === 0) {
      console.warn("No DPO/admin emails found to send escalation alerts to.");
      return new Response(
        JSON.stringify({
          success: false,
          error: "No DPO/admin emails configured",
        }),
        { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
      );
    }

    const baseUrl = Deno.env.get("SITE_URL") || "https://nnpdataprotection.lovable.app";
    const emailContent = buildAlertEmail(overdue, approaching, baseUrl);

    // Send email to all DPO/admin users
    const emailResponse = await resend.emails.send({
      from: "Data Protection Portal <onboarding@resend.dev>",
      to: dpoEmails,
      subject: emailContent.subject,
      html: emailContent.html,
    });

    console.log(
      `Escalation alert sent to ${dpoEmails.length} recipients. Overdue: ${overdue.length}, Approaching: ${approaching.length}`
    );

    // Log escalation activity
    for (const item of overdue) {
      await supabase.rpc("log_activity", {
        _entity_type: item.type,
        _entity_id: item.id,
        _action: "auto_escalation_overdue",
        _new_value: `${Math.abs(item.daysRemaining)} days overdue`,
        _details: { daysRemaining: item.daysRemaining, alertSentTo: dpoEmails },
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        overdue: overdue.length,
        approaching: approaching.length,
        emailsSentTo: dpoEmails.length,
        emailId: emailResponse.data?.id,
      }),
      { status: 200, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    console.error("Error in auto-escalation function:", errorMessage);
    return new Response(
      JSON.stringify({ error: "Failed to process escalation check" }),
      { status: 500, headers: { "Content-Type": "application/json", ...corsHeaders } }
    );
  }
};

serve(handler);
