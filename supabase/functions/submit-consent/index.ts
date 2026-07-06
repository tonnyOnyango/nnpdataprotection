import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const ConsentSchema = z.object({
  full_name: z.string().trim().min(2).max(200),
  id_number: z.string().trim().max(50).optional().nullable(),
  email: z.string().trim().email().max(255).optional().nullable(),
  phone: z.string().trim().max(30).optional().nullable(),
  subject_role: z.enum(["staff", "trainer", "attendee", "student", "visitor", "other"]),
  department: z.string().trim().max(200).optional().nullable(),
  purposes: z.array(z.string().min(1).max(100)).min(1).max(20),
  language: z.enum(["en", "sw"]).default("en"),
  consent_text_version: z.string().max(20).default("v1.1"),
  event_id: z.string().uuid().optional().nullable(),
  signature_data_url: z.string().regex(/^data:image\/(png|jpeg);base64,/).max(2_000_000),
  is_minor: z.boolean().optional().default(false),
  date_of_birth: z.string().trim().max(20).optional().nullable(),
  guardian_full_name: z.string().trim().max(200).optional().nullable(),
  guardian_id_number: z.string().trim().max(50).optional().nullable(),
  guardian_relationship: z.string().trim().max(100).optional().nullable(),
  guardian_signature_data_url: z.string().regex(/^data:image\/(png|jpeg);base64,/).max(2_000_000).optional().nullable(),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const body = await req.json();
    const parsed = ConsentSchema.safeParse(body);
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const data = parsed.data;

    // Validate event if provided
    if (data.event_id) {
      const { data: ev, error: evErr } = await supabase
        .from("training_events")
        .select("id,is_open")
        .eq("id", data.event_id)
        .maybeSingle();
      if (evErr || !ev || !ev.is_open) {
        return new Response(
          JSON.stringify({ error: "Training event not found or closed" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    // Decode and upload signature
    const match = data.signature_data_url.match(/^data:image\/(png|jpeg);base64,(.+)$/);
    if (!match) {
      return new Response(
        JSON.stringify({ error: "Invalid signature image" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }
    const ext = match[1];
    const bytes = Uint8Array.from(atob(match[2]), (c) => c.charCodeAt(0));
    const fileName = `${crypto.randomUUID()}.${ext}`;
    const filePath = `signatures/${new Date().getFullYear()}/${fileName}`;

    const { error: upErr } = await supabase.storage
      .from("consent-records")
      .upload(filePath, bytes, { contentType: `image/${ext}`, upsert: false });
    if (upErr) {
      console.error("Signature upload failed", upErr);
      return new Response(
        JSON.stringify({ error: "Failed to store signature" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // If minor, validate guardian block and store guardian signature
    let guardianPath: string | null = null;
    if (data.is_minor) {
      if (!data.guardian_full_name || !data.guardian_relationship || !data.guardian_signature_data_url) {
        return new Response(
          JSON.stringify({ error: "Guardian details and signature are required for minors" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const gMatch = data.guardian_signature_data_url.match(/^data:image\/(png|jpeg);base64,(.+)$/);
      if (gMatch) {
        const gExt = gMatch[1];
        const gBytes = Uint8Array.from(atob(gMatch[2]), (c) => c.charCodeAt(0));
        const gPath = `signatures/${new Date().getFullYear()}/guardian-${crypto.randomUUID()}.${gExt}`;
        const { error: gErr } = await supabase.storage
          .from("consent-records")
          .upload(gPath, gBytes, { contentType: `image/${gExt}`, upsert: false });
        if (!gErr) guardianPath = gPath;
      }
    }

    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("cf-connecting-ip") ||
      null;
    const ua = req.headers.get("user-agent") || null;

    const { data: inserted, error: insErr } = await supabase
      .from("consent_records")
      .insert({
        full_name: data.full_name,
        id_number: data.id_number || null,
        email: data.email || null,
        phone: data.phone || null,
        subject_role: data.subject_role,
        department: data.department || null,
        purposes: data.purposes,
        legal_basis: "consent",
        consent_text_version: data.consent_text_version,
        language: data.language,
        event_id: data.event_id || null,
        capture_method: "digital_signature",
        signature_path: filePath,
        status: "active",
        ip_address: ip,
        user_agent: ua,
        is_minor: data.is_minor || false,
        date_of_birth: data.date_of_birth || null,
        guardian_full_name: data.guardian_full_name || null,
        guardian_id_number: data.guardian_id_number || null,
        guardian_relationship: data.guardian_relationship || null,
        guardian_signature_path: guardianPath,
      })
      .select("id")
      .single();

    if (insErr) {
      console.error("Insert failed", insErr);
      return new Response(
        JSON.stringify({ error: "Failed to save consent" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(
      JSON.stringify({ success: true, id: inserted.id }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    console.error("submit-consent error", err);
    return new Response(
      JSON.stringify({ error: "Internal error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});