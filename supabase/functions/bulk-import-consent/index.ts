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

const DpoContact = z.object({
  name: z.string().trim().max(200).optional().default(""),
  email: z.string().trim().email().or(z.literal("")).optional().default(""),
  phone: z.string().trim().max(50).optional().default(""),
  office: z.string().trim().max(300).optional().default(""),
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
     consent_method: z.literal("signed_register"),
    purposes: z.array(z.string().min(1)).min(1).max(20),
    dpo_contact: DpoContact.optional().default({}),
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
   consent_method: z.literal("signed_register").optional().default("signed_register"),
  signed_rows: z.array(z.object({
    row_id: z.string().uuid(),
    purposes: z.array(z.string().min(1)).min(1).max(20),
  })).min(1).max(2000),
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

    const raw = await req.json().catch(() => ({}));
    const action = (raw as { action?: string })?.action || "import";
    if (action !== "save_pending" && action !== "finalise") return json({ error: "Save the roster first, then record individual purpose choices from the signed register." }, 400);

    const evidenceExists = async (path: string) => {
      const slash = path.lastIndexOf("/");
      const dir = slash > 0 ? path.slice(0, slash) : "";
      const fileName = path.slice(slash + 1);
      const { data, error } = await admin.storage.from("consent-records").list(dir, { search: fileName, limit: 1 });
       return !error && !!data?.some((file: { name: string }) => file.name === fileName);
    };

    // ---------------------------------------------------------------- save_pending
    if (action === "save_pending") {
      const p = PendingBody.safeParse(raw);
      if (!p.success) return json({ error: p.error.flatten() }, 400);
      const { batch: b, rows: people } = p.data;
       if (Number.isNaN(new Date(b.consent_date).getTime())) return json({ error: "Enter a valid register date." }, 400);
       if (new Set(b.purposes).size !== b.purposes.length) return json({ error: "Duplicate processing purposes are not allowed." }, 400);
      const { data: validPurposes } = await admin.from("consent_purposes").select("code").eq("is_active", true).eq("requires_consent", true).in("code", b.purposes);
      if ((validPurposes || []).length !== new Set(b.purposes).size) return json({ error: "Only optional, consent-based purposes can be offered as tick boxes. Essential processing is explained in the privacy notice." }, 400);

      const { data: batchRow, error: bErr } = await admin
        .from("consent_batches")
        .insert({
          name: b.name,
          cohort: b.cohort,
          status: "awaiting_signatures",
          department: b.department || null,
          course: b.course || null,
          consent_date: b.consent_date,
          consent_method: b.consent_method,
          purposes: b.purposes,
          dpo_contact: b.dpo_contact,
          notes: b.notes || null,
          total_rows: people.length,
          consented_rows: 0,
          skipped_rows: 0,
          imported_by: userRes.user.id,
          imported_by_email: userRes.user.email,
        })
        .select("id, reference")
        .single();
      if (bErr || !batchRow) {
        console.error("[bulk-import-consent] pending batch insert failed", bErr?.message);
        return json({ error: bErr?.message || "Could not save this list." }, 500);
      }

      const { error: rErr } = await admin.from("consent_batch_rows").insert(
        people.map((r) => ({
          batch_id: batchRow.id,
          full_name: r.full_name,
          id_number: r.id_number,
          course: r.course || b.course || null,
          department: r.department || b.department || null,
        })),
      );
      if (rErr) {
        console.error("[bulk-import-consent] pending rows insert failed", rErr.message);
        await admin.from("consent_batches").delete().eq("id", batchRow.id);
        return json({ error: rErr.message }, 500);
      }

      await admin.from("activity_log").insert({
        entity_type: "consent_batch",
        entity_id: batchRow.id,
        action: "pending_saved",
        actor_id: userRes.user.id,
        actor_email: userRes.user.email,
        details: { batch_name: b.name, reference: batchRow.reference, people: people.length, purposes: b.purposes },
      });

      console.log("[bulk-import-consent] pending batch saved", { batch_id: batchRow.id, rows: people.length });
      return json({ ok: true, batch_id: batchRow.id, reference: batchRow.reference, saved: people.length });
    }

    // ------------------------------------------------------------------- finalise
    if (action === "finalise") {
      const p = FinaliseBody.safeParse(raw);
      if (!p.success) return json({ error: p.error.flatten() }, 400);
      const f = p.data;

       if (!f.evidence_path.startsWith("registers/") || !(await evidenceExists(f.evidence_path))) {
        return json({ error: "Signed register evidence file was not found in storage." }, 400);
      }

      const { data: b, error: bErr } = await admin
        .from("consent_batches").select("*").eq("id", f.batch_id).single();
       if (bErr || !b) return json({ error: "Batch not found." }, 404);
       if (b.status !== "awaiting_signatures" && b.status !== "partially_signed") return json({ error: "This batch is no longer awaiting signatures." }, 400);

      const { data: pendingRows } = await admin
        .from("consent_batch_rows").select("*").eq("batch_id", f.batch_id).eq("signed", false);
      const choices = new Map(f.signed_rows.map((r) => [r.row_id, r.purposes]));
      if (choices.size !== f.signed_rows.length || f.signed_rows.some((r) => new Set(r.purposes).size !== r.purposes.length)) return json({ error: "Duplicate rows or purpose choices are not allowed." }, 400);
      const allowedPurposes = new Set((b.purposes || []) as string[]);
      const invalidChoice = f.signed_rows.find((r) => r.purposes.some((purpose) => !allowedPurposes.has(purpose)));
      if (invalidChoice) return json({ error: "A selected purpose is not part of this consent pack." }, 400);
      const chosen = (pendingRows || []).filter((r: { id: string }) => choices.has(r.id));
      if (!chosen.length) return json({ error: "None of the selected people are still awaiting signature." }, 400);
      if (chosen.length !== f.signed_rows.length) return json({ error: "One or more selected rows do not belong to this pending batch." }, 400);

      const when = new Date(f.consent_date);
       if (isNaN(when.getTime()) || when.getTime() > Date.now()) {
        return json({ error: "Invalid or future consent date." }, 400);
      }

      const subjectRole = b.cohort === "trainer" ? "trainer" : "student";
      const created: { row_id: string; consent_id: string }[] = [];
      const failed: { row: string; reason: string }[] = [];

      for (const r of chosen as Record<string, string>[]) {
        const { data: ins, error: insErr } = await admin.from("consent_records").insert({
          full_name: r.full_name,
          id_number: r.id_number,
          subject_role: subjectRole,
          department: r.department || b.department || null,
          course: r.course || b.course || null,
          purposes: choices.get(r.id) || [],
          withdrawn_purposes: [],
          legal_basis: "consent",
          consent_text_version: "signed-register-v1",
          language: "en",
          capture_method: f.consent_method,
          consent_method: f.consent_method,
          consented: true,
          evidence_path: f.evidence_path,
          scanned_form_path: f.evidence_path,
          status: "active",
          granted_at: when.toISOString(),
          notes: `Signed register — batch "${b.name}" (${b.reference || ""})`,
          batch_id: b.id,
          created_by: userRes.user.id,
        }).select("id").single();

        if (insErr || !ins) {
          failed.push({ row: r.id_number, reason: insErr?.message || "Insert failed" });
          continue;
        }
        created.push({ row_id: r.id, consent_id: ins.id });
        await admin.from("consent_batch_rows").update({
          signed: true, signed_at: when.toISOString(), consent_record_id: ins.id,
          purpose_choices: choices.get(r.id) || [],
        }).eq("id", r.id);
      }

      const { count: stillPending } = await admin
        .from("consent_batch_rows")
        .select("id", { count: "exact", head: true })
        .eq("batch_id", b.id)
        .eq("signed", false);

      await admin.from("consent_batches").update({
        evidence_path: f.evidence_path,
        consented_rows: (b.consented_rows || 0) + created.length,
        status: (stillPending || 0) === 0 ? "completed" : "partially_signed",
      }).eq("id", b.id);

      await admin.from("activity_log").insert({
        entity_type: "consent_batch",
        entity_id: b.id,
        action: "signatures_recorded",
        actor_id: userRes.user.id,
        actor_email: userRes.user.email,
        details: {
          batch_name: b.name, reference: b.reference, evidence_path: f.evidence_path,
           recorded: created.length, failed: failed.length, still_pending: stillPending || 0,
           purpose_specific: true,
        },
      });

      console.log("[bulk-import-consent] signatures recorded", {
        batch_id: b.id, created: created.length, failed: failed.length, pending: stillPending || 0,
      });

      return json({
        ok: true,
        batch_id: b.id,
        recorded: created.length,
        failed,
        still_pending: stillPending || 0,
        status: (stillPending || 0) === 0 ? "completed" : "partially_signed",
      });
    }

  } catch (e) {
    console.error("[bulk-import-consent] unexpected error", (e as Error).message);
    return json({ error: (e as Error).message || "Unexpected error" }, 500);
  }
});