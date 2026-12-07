import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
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
  event_id: z.string().uuid().optional().nullable(),
  signature_data_url: z.string().regex(/^data:image\/(png|jpeg);base64,/).max(2_000_000),
  is_minor: z.boolean().optional().default(false),
  guardian_full_name: z.string().trim().max(200).optional().nullable(),
  guardian_relationship: z.string().trim().max(100).optional().nullable(),
  guardian_signature_data_url: z.string().regex(/^data:image\/(png|jpeg);base64,/).max(2_000_000).optional().nullable(),
}).superRefine((data, ctx) => {
  if (!data.is_minor) return;
  if (!data.guardian_full_name?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["guardian_full_name"], message: "Guardian name is required for under-18 consent" });
  }
  if (!data.guardian_relationship?.trim()) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["guardian_relationship"], message: "Guardian relationship is required for under-18 consent" });
  }
  if (!data.guardian_signature_data_url) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["guardian_signature_data_url"], message: "Guardian signature is required for under-18 consent" });
  }
});

const response = (body: unknown, status: number) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  let uploadedPaths: string[] = [];
  try {
    const url = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!url || !serviceKey) return response({ error: "Service configuration is missing" }, 500);
    const supabase = createClient(url, serviceKey);

    const parsed = ConsentSchema.safeParse(await req.json());
    if (!parsed.success) return response({ error: "Invalid input", details: parsed.error.flatten().fieldErrors }, 400);
    const data = parsed.data;

    if (new Set(data.purposes).size !== data.purposes.length) {
      return response({ error: "Duplicate purposes are not allowed" }, 400);
    }
    const { data: activePurposes, error: purposeError } = await supabase
      .from("consent_purposes")
      .select("code")
      .eq("is_active", true)
      .eq("requires_consent", true)
      .in("code", data.purposes);
    if (purposeError || (activePurposes || []).length !== data.purposes.length) {
      return response({ error: "Select only active optional consent purposes" }, 400);
    }

    if (data.event_id) {
      const { data: event, error: eventError } = await supabase
        .from("training_events")
        .select("id,is_open")
        .eq("id", data.event_id)
        .maybeSingle();
      if (eventError || !event || !event.is_open) return response({ error: "Training event not found or closed" }, 400);
    }

    const subjectMatch = data.signature_data_url.match(/^data:image\/(png|jpeg);base64,(.+)$/);
    if (!subjectMatch) return response({ error: "Invalid signature image" }, 400);
    const guardianMatch = data.is_minor
      ? data.guardian_signature_data_url?.match(/^data:image\/(png|jpeg);base64,(.+)$/)
      : null;
    if (data.is_minor && (!guardianMatch || !data.guardian_full_name?.trim() || !data.guardian_relationship?.trim())) {
      return response({ error: "Guardian name, relationship, and signature are required for under-18 consent" }, 400);
    }

    const subjectBytes = Uint8Array.from(atob(subjectMatch[2]), (character) => character.charCodeAt(0));
    if (!subjectBytes.length) return response({ error: "Signature image is empty" }, 400);
    const subjectPath = `signatures/${new Date().getFullYear()}/${crypto.randomUUID()}.${subjectMatch[1]}`;
    const { error: subjectUploadError } = await supabase.storage
      .from("consent-records")
      .upload(subjectPath, subjectBytes, { contentType: `image/${subjectMatch[1]}`, upsert: false });
    if (subjectUploadError) {
      console.error("Subject signature upload failed", subjectUploadError.message);
      return response({ error: "Failed to store signature" }, 500);
    }
    uploadedPaths = [subjectPath];

    let guardianPath: string | null = null;
    if (data.is_minor && guardianMatch) {
      const guardianBytes = Uint8Array.from(atob(guardianMatch[2]), (character) => character.charCodeAt(0));
      if (!guardianBytes.length) {
        await supabase.storage.from("consent-records").remove(uploadedPaths);
        return response({ error: "Guardian signature image is empty" }, 400);
      }
      const path = `signatures/${new Date().getFullYear()}/guardian-${crypto.randomUUID()}.${guardianMatch[1]}`;
      const { error: guardianUploadError } = await supabase.storage
        .from("consent-records")
        .upload(path, guardianBytes, { contentType: `image/${guardianMatch[1]}`, upsert: false });
      if (guardianUploadError) {
        await supabase.storage.from("consent-records").remove(uploadedPaths);
        console.error("Guardian signature upload failed", guardianUploadError.message);
        return response({ error: "Failed to store guardian signature" }, 500);
      }
      guardianPath = path;
      uploadedPaths.push(path);
    }

    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("cf-connecting-ip") || null;
    const userAgent = req.headers.get("user-agent") || null;
    const { data: inserted, error: insertError } = await supabase.from("consent_records").insert({
      full_name: data.full_name,
      id_number: data.id_number || null,
      email: data.email || null,
      phone: data.phone || null,
      subject_role: data.subject_role,
      department: data.department || null,
      purposes: data.purposes,
      legal_basis: "consent",
      consent_text_version: "v1.2",
      language: data.language,
      event_id: data.event_id || null,
      capture_method: "digital_signature",
      signature_path: subjectPath,
      consented: true,
      status: "active",
      ip_address: ip,
      user_agent: userAgent,
      is_minor: data.is_minor,
      guardian_full_name: data.is_minor ? data.guardian_full_name : null,
      guardian_relationship: data.is_minor ? data.guardian_relationship : null,
      guardian_signature_path: guardianPath,
    }).select("id").single();

    if (insertError || !inserted) {
      console.error("Consent record insert failed", insertError?.message);
      await supabase.storage.from("consent-records").remove(uploadedPaths);
      uploadedPaths = [];
      return response({ error: "Failed to save consent" }, 500);
    }

    uploadedPaths = [];
    return response({ success: true, id: inserted.id }, 200);
  } catch (err) {
    if (uploadedPaths.length > 0) {
      const url = Deno.env.get("SUPABASE_URL");
      const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
      if (url && serviceKey) {
        const supabase = createClient(url, serviceKey);
        await supabase.storage.from("consent-records").remove(uploadedPaths);
      }
    }
    console.error("submit-consent error", err instanceof Error ? err.message : "Unknown error");
    return response({ error: "Internal error" }, 500);
  }
});