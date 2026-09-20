import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const Body = z.object({ code: z.string().uuid() });

/**
 * Public consent-pack verification.
 *
 * Returns ONLY non-personal information about a consent batch or training
 * event (cohort, department, purposes, retention, rights). No names, ID
 * numbers or contact details are ever returned — data minimisation under the
 * Data Protection Act, 2019. Each view is logged anonymously: timestamp and
 * the code viewed, with no IP address or identifier.
 */
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: "A valid verification code is required" }, 400);
  const { code } = parsed.data;

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: purposeRows } = await admin
    .from("consent_purposes")
    .select("code,label_en,description_en")
    .eq("is_active", true)
    .order("display_order");
  const purposeLabel = (c: string) =>
    purposeRows?.find((p) => p.code === c)?.label_en || c.replace(/_/g, " ");

  const { data: batch } = await admin
    .from("consent_batches")
    .select("id,name,reference,cohort,department,course,consent_date,consent_method,purposes,total_rows,consented_rows")
    .eq("id", code)
    .maybeSingle();

  let payload: Record<string, unknown> | null = null;

  if (batch) {
    payload = {
      kind: "batch",
      reference: batch.reference || batch.name,
      cohort: batch.cohort === "trainer" ? "Trainer/Staff Consent for Personal Data Processing" : "Trainee Consent for Personal Data Processing",
      department: batch.department,
      course: batch.course,
      consent_date: batch.consent_date,
      consent_method: batch.consent_method,
      purposes: (batch.purposes || []).map(purposeLabel),
      participants: batch.consented_rows ?? batch.total_rows ?? 0,
    };
  } else {
    const { data: event } = await admin
      .from("training_events")
      .select("id,name,description,event_date,location,organizer,language")
      .eq("id", code)
      .maybeSingle();
    if (event) {
      payload = {
        kind: "event",
        reference: event.name,
        cohort: "Training / event participants",
        description: event.description,
        event_date: event.event_date,
        location: event.location,
        organizer: event.organizer,
        purposes: (purposeRows || []).map((p) => p.label_en),
      };
    }
  }

  if (!payload) return json({ error: "This verification code was not found" }, 404);

  await admin.from("consent_pack_audit").insert({
    event_type: "verification_viewed",
    cohort: String(payload.cohort ?? ""),
    scope: String(payload.department ?? payload.location ?? ""),
    reference: String(payload.reference ?? ""),
    batch_id: payload.kind === "batch" ? code : null,
    event_id: payload.kind === "event" ? code : null,
    details: { page: "/verify", kind: payload.kind },
  });

  return json({ verification: payload });
});
