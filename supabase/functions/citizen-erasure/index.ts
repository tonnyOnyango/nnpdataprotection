import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  entity: z.enum(["complaint", "dsar"]),
  reference: z.string().min(4).max(100),
  email: z.string().trim().email().max(255),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten() }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { entity, reference, email } = parsed.data;
    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Normalize reference (strip "DSAR-" or leading "#")
    const refId = reference.replace(/^DSAR-/i, "").replace(/^#/, "").trim().toLowerCase();
    const table = entity === "complaint" ? "complaints" : "dsar_requests";
    const emailCol = entity === "complaint" ? "complainant_email" : "email";

    const { data: row, error: fetchErr } = await admin
      .from(table)
      .select("*")
      .eq("id", refId)
      .maybeSingle();
    if (fetchErr || !row) {
      // Do not disclose which check failed
      return new Response(JSON.stringify({ error: "No matching record" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const storedEmail = String((row as any)[emailCol] || "").toLowerCase();
    if (storedEmail !== email.toLowerCase()) {
      return new Response(JSON.stringify({ error: "No matching record" }), {
        status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Delete related attachments where present
    if (entity === "complaint") {
      await admin.from("complaint_attachments").delete().eq("complaint_id", refId);
      await admin.from("complaint_followups").delete().eq("complaint_id", refId);
      await admin.from("resolution_feedback").delete().eq("complaint_id", refId);
    }

    const { error: delErr } = await admin.from(table).delete().eq("id", refId);
    if (delErr) throw delErr;

    await admin.from("purge_audit").insert({
      entity_type: table,
      entity_id: refId,
      reference: (row as any).reference_number ?? refId,
      trigger: "citizen_erasure",
      reason: "Right-to-erasure request via public tracking page",
    });

    return new Response(JSON.stringify({ success: true }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("citizen-erasure error", err);
    return new Response(JSON.stringify({ error: (err as Error).message || "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});