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

const Row = z.object({
  full_name: z.string().trim().min(2).max(200),
  id_number: z.string().trim().min(1).max(50),
  course: z.string().trim().max(200).optional().default(""),
  department: z.string().trim().max(200).optional().default(""),
  consented: z.boolean(),
  consent_date: z.string().min(1),
  consent_method: z.enum(["signed_register", "online_form", "scanned_form", "digital_signature"]),
});

const Body = z.object({
  action: z.literal("import").optional(),
  batch: z.object({
    name: z.string().trim().min(2).max(200),
    cohort: z.enum(["trainee", "trainer"]).optional().default("trainee"),
    department: z.string().trim().max(200).optional().default(""),
    course: z.string().trim().max(200).optional().default(""),
    consent_date: z.string().min(1),
    consent_method: z.enum(["signed_register", "online_form", "scanned_form", "digital_signature"]),
    evidence_path: z.string().trim().min(1, "Signed register evidence is required").max(500),
    purposes: z.array(z.string().min(1)).min(1).max(20),
    notes: z.string().trim().max(2000).optional().default(""),
  }),
  rows: z.array(Row).min(1).max(2000),
});

/** Step 1 — save the uploaded list as a batch that is still awaiting signatures. */
const PendingBody = z.object({
  action: z.literal("save_pending"),
  batch: z.object({
    name: z.string().trim().min(2).max(200),
    cohort: z.enum(["trainee", "trainer"]).optional().default("trainee"),
    department: z.string().trim().max(200).optional().default(""),
    course: z.string().trim().max(200).optional().default(""),
    consent_date: z.string().min(1),
    consent_method: z.enum(["signed_register", "online_form", "scanned_form", "digital_signature"]),
    purposes: z.array(z.string().min(1)).min(1).max(20),
    notes: z.string().trim().max(2000).optional().default(""),
  }),
  rows: z.array(z.object({
    full_name: z.string().trim().min(2).max(200),
    id_number: z.string().trim().min(1).max(50),
    course: z.string().trim().max(200).optional().default(""),
    department: z.string().trim().max(200).optional().default(""),
  })).min(1).max(2000),
});

/** Step 2 — the signed register comes back; convert the signed people into consent records. */
const FinaliseBody = z.object({
  action: z.literal("finalise"),
  batch_id: z.string().uuid(),
  evidence_path: z.string().trim().min(1).max(500),
  consent_date: z.string().min(1),
  consent_method: z.enum(["signed_register", "online_form", "scanned_form", "digital_signature"])
    .optional().default("signed_register"),
  signed_row_ids: z.array(z.string().uuid()).min(1).max(2000),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      console.warn("[bulk-import-consent] missing bearer token");
      return json({ error: "Unauthenticated" }, 401);
    }

    const authed = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userRes, error: userErr } = await authed.auth.getUser();
    if (userErr || !userRes.user) {
      console.warn("[bulk-import-consent] invalid jwt", userErr?.message);
      return json({ error: "Unauthenticated" }, 401);
    }

    const admin = createClient(url, service);
    const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", userRes.user.id);
    const allowed = (roles || []).some((r: { role: string }) => r.role === "admin" || r.role === "dpo");
    if (!allowed) {
      console.error("[bulk-import-consent] authorization failure", {
        user_id: userRes.user.id,
        roles: (roles || []).map((r: { role: string }) => r.role),
      });
      return json({ error: "Only administrators or the Data Protection Officer can import consent batches." }, 403);
    }

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return json({ error: parsed.error.flatten() }, 400);
    }
    const { batch, rows } = parsed.data;
    const subjectRole = batch.cohort === "trainer" ? "trainer" : "student";

    // Evidence must exist in the private consent-records bucket before we accept the batch.
    const slash = batch.evidence_path.lastIndexOf("/");
    const dir = slash > 0 ? batch.evidence_path.slice(0, slash) : "";
    const fileName = batch.evidence_path.slice(slash + 1);
    const { data: listed, error: listErr } = await admin.storage
      .from("consent-records")
      .list(dir, { search: fileName, limit: 1 });
    if (listErr || !listed?.length) {
      console.error("[bulk-import-consent] evidence missing", batch.evidence_path, listErr?.message);
      return json({ error: "Signed register evidence file was not found in storage." }, 400);
    }

    const tomorrow = Date.now() + 86400000;
    const ids = rows.map((r) => r.id_number);
    const { data: existing } = await admin
      .from("consent_records")
      .select("id_number")
      .in("id_number", ids)
      .eq("status", "active");
    const existingIds = new Set((existing || []).map((e: { id_number: string | null }) => (e.id_number || "").toLowerCase()));

    const { data: batchRow, error: batchErr } = await admin
      .from("consent_batches")
      .insert({
        name: batch.name,
        department: batch.department || null,
        course: batch.course || null,
        consent_date: batch.consent_date,
        consent_method: batch.consent_method,
        evidence_path: batch.evidence_path,
        purposes: batch.purposes,
        notes: batch.notes || null,
        imported_by: userRes.user.id,
        imported_by_email: userRes.user.email,
      })
      .select("id")
      .single();
    if (batchErr || !batchRow) {
      console.error("[bulk-import-consent] batch insert failed", batchErr?.message);
      return json({ error: batchErr?.message || "Could not create the import batch." }, 500);
    }

    const skipped: { row: typeof rows[number]; reason: string }[] = [];
    const toInsert: Record<string, unknown>[] = [];

    for (const r of rows) {
      if (existingIds.has(r.id_number.toLowerCase())) {
        skipped.push({ row: r, reason: "Already has an active consent record" });
        continue;
      }
      const when = new Date(r.consent_date);
      if (isNaN(when.getTime()) || when.getTime() > tomorrow) {
        skipped.push({ row: r, reason: "Invalid or future consent date" });
        continue;
      }
      toInsert.push({
        full_name: r.full_name,
        id_number: r.id_number,
        subject_role: subjectRole,
        department: r.department || batch.department || null,
        course: r.course || batch.course || null,
        purposes: r.consented ? batch.purposes : [],
        withdrawn_purposes: [],
        legal_basis: "consent",
        consent_text_version: "trainee-bulk-v1",
        language: "en",
        capture_method: r.consent_method,
        consent_method: r.consent_method,
        consented: r.consented,
        evidence_path: r.consented ? batch.evidence_path : null,
        scanned_form_path: r.consented ? batch.evidence_path : null,
        status: r.consented ? "active" : "withdrawn",
        granted_at: when.toISOString(),
        withdrawal_reason: r.consented ? null : "Trainee did not consent on the signed register",
        withdrawn_at: r.consented ? null : new Date().toISOString(),
        notes: `Bulk roster import — batch "${batch.name}"`,
        batch_id: batchRow.id,
        created_by: userRes.user.id,
      });
    }

    let inserted = 0;
    const failed: { row: string; reason: string }[] = [];
    for (let i = 0; i < toInsert.length; i += 200) {
      const chunk = toInsert.slice(i, i + 200);
      const { error: insErr, data: insData } = await admin
        .from("consent_records")
        .insert(chunk)
        .select("id");
      if (insErr) {
        console.error("[bulk-import-consent] insert chunk failed", insErr.message);
        chunk.forEach((c) => failed.push({ row: String(c.id_number), reason: insErr.message }));
      } else {
        inserted += insData?.length || 0;
      }
    }

    await admin.from("consent_batches").update({
      total_rows: rows.length,
      consented_rows: rows.filter((r) => r.consented).length,
      skipped_rows: skipped.length + failed.length,
    }).eq("id", batchRow.id);

    await admin.from("activity_log").insert({
      entity_type: "consent_batch",
      entity_id: batchRow.id,
      action: "bulk_imported",
      actor_id: userRes.user.id,
      actor_email: userRes.user.email,
      details: {
        batch_name: batch.name,
        department: batch.department,
        course: batch.course,
        evidence_path: batch.evidence_path,
        purposes: batch.purposes,
        imported: inserted,
        skipped: skipped.length,
        failed: failed.length,
      },
    });

    console.log("[bulk-import-consent] done", {
      batch_id: batchRow.id, inserted, skipped: skipped.length, failed: failed.length,
    });

    return json({
      ok: true,
      batch_id: batchRow.id,
      imported: inserted,
      skipped: skipped.map((s) => ({ ...s.row, error: s.reason })),
      failed,
    });
  } catch (e) {
    console.error("[bulk-import-consent] unexpected error", (e as Error).message);
    return json({ error: (e as Error).message || "Unexpected error" }, 500);
  }
});