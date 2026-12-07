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
    is_minor: z.boolean().optional().default(false),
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
    guardian_full_name: z.string().trim().max(200).optional().default(""),
    guardian_relationship: z.string().trim().max(100).optional().default(""),
    guardian_signed: z.boolean().optional().default(false),
  })).min(1).max(2000),
});

const ManualConsentBody = z.object({
  action: z.literal("manual_record"),
  record: z.object({
    full_name: z.string().trim().min(2).max(200),
    id_number: z.string().trim().max(50).optional().nullable(),
    email: z.string().trim().email().max(255).optional().nullable(),
    phone: z.string().trim().max(30).optional().nullable(),
    subject_role: z.enum(["staff", "trainer", "attendee", "student", "visitor", "other"]),
    department: z.string().trim().max(200).optional().nullable(),
    purposes: z.array(z.string().trim().min(1).max(100)).min(1).max(20),
    event_id: z.string().uuid().optional().nullable(),
    notes: z.string().trim().max(2000).optional().nullable(),
    granted_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    signature_status: z.literal("signed"),
    initial_status: z.enum(["active", "withdrawn"]),
    withdrawal_reason: z.string().trim().max(1000).optional().nullable(),
    evidence_path: z.string().trim().min(1).max(500),
    is_minor: z.boolean().optional().default(false),
    guardian_full_name: z.string().trim().max(200).optional().default(""),
    guardian_relationship: z.string().trim().max(100).optional().default(""),
    guardian_evidence_confirmed: z.boolean().optional().default(false),
  }),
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
    if (action !== "save_pending" && action !== "finalise" && action !== "manual_record") return json({ error: "Use a supported consent recording workflow." }, 400);

    const evidenceExists = async (path: string) => {
      const slash = path.lastIndexOf("/");
      const dir = slash > 0 ? path.slice(0, slash) : "";
      const fileName = path.slice(slash + 1);
      const { data, error } = await admin.storage.from("consent-records").list(dir, { search: fileName, limit: 1 });
       return !error && !!data?.some((file: { name: string }) => file.name === fileName);
    };

    if (action === "manual_record") {
      const p = ManualConsentBody.safeParse(raw);
      if (!p.success) return json({ error: p.error.flatten() }, 400);
      const r = p.data.record;
      if (!r.evidence_path.startsWith("scanned/") || !(await evidenceExists(r.evidence_path))) {
        return json({ error: "The signed form evidence file was not found in storage." }, 400);
      }
      const granted = new Date(`${r.granted_at}T00:00:00.000Z`);
      if (Number.isNaN(granted.getTime()) || granted.getTime() > Date.now()) {
        return json({ error: "Enter a valid consent date that is not in the future." }, 400);
      }
      if (new Set(r.purposes).size !== r.purposes.length) {
        return json({ error: "Duplicate processing purposes are not allowed." }, 400);
      }
      if (granted.toISOString().slice(0, 10) !== r.granted_at) {
        return json({ error: "Enter a valid consent date." }, 400);
      }
      const { data: validPurposes, error: purposeError } = await admin.from("consent_purposes")
        .select("code").eq("is_active", true).eq("requires_consent", true).in("code", r.purposes);
      if (purposeError || (validPurposes || []).length !== r.purposes.length) {
        return json({ error: "Only active optional consent purposes can be recorded." }, 400);
      }
      if (r.is_minor && (!r.guardian_full_name.trim() || !r.guardian_relationship.trim() || !r.guardian_evidence_confirmed)) {
        return json({ error: "Under-18 records require a guardian name, relationship, and confirmation that the guardian signed the scanned form." }, 400);
      }
      if (r.event_id) {
        const { data: event } = await admin.from("training_events").select("id").eq("id", r.event_id).maybeSingle();
        if (!event) return json({ error: "Training event not found." }, 400);
      }

      const isWithdrawn = r.initial_status === "withdrawn";
      const { data: inserted, error } = await admin.from("consent_records").insert({
        full_name: r.full_name,
        id_number: r.id_number || null,
        email: r.email || null,
        phone: r.phone || null,
        subject_role: r.subject_role,
        department: r.department || null,
        purposes: r.purposes,
        legal_basis: "consent",
        consent_text_version: "manual-scan-v1",
        language: "en",
        event_id: r.event_id || null,
        capture_method: "scanned_form",
        scanned_form_path: r.evidence_path,
        evidence_path: r.evidence_path,
        status: r.initial_status,
        granted_at: granted.toISOString(),
        withdrawn_at: isWithdrawn ? new Date().toISOString() : null,
        withdrawn_by: isWithdrawn ? userRes.user.id : null,
        withdrawal_reason: isWithdrawn ? r.withdrawal_reason || null : null,
        notes: r.notes || null,
        consented: true,
        created_by: userRes.user.id,
        is_minor: r.is_minor,
        guardian_full_name: r.is_minor ? r.guardian_full_name : null,
        guardian_relationship: r.is_minor ? r.guardian_relationship : null,
        guardian_signature_path: r.is_minor ? r.evidence_path : null,
      }).select("id").single();
      if (error || !inserted) {
        console.error("[bulk-import-consent] manual consent insert failed", error?.message);
        return json({ error: "Could not save this signed consent record." }, 500);
      }
      await admin.from("activity_log").insert({
        entity_type: "consent_record",
        entity_id: inserted.id,
        action: "manual_consent_recorded",
        actor_id: userRes.user.id,
        actor_email: userRes.user.email,
        details: { capture_method: "scanned_form", is_minor: r.is_minor },
      });
      return json({ ok: true, id: inserted.id });
    }

    // ---------------------------------------------------------------- save_pending
    if (action === "save_pending") {
      const p = PendingBody.safeParse(raw);
      if (!p.success) return json({ error: p.error.flatten() }, 400);
      const { batch: b, rows: people } = p.data;
      if (b.cohort === "trainer" && people.some((person) => person.is_minor)) {
        return json({ error: "Under-18 flags are only available for trainee batches." }, 400);
      }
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
          is_minor: b.cohort === "trainee" && r.is_minor,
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
      if (b.cohort === "trainer" && (pendingRows || []).some((row: { is_minor?: boolean }) => row.is_minor)) {
        return json({ error: "Under-18 flags are only available for trainee batches." }, 400);
      }
      const choices = new Map(f.signed_rows.map((r) => [r.row_id, r]));
      if (choices.size !== f.signed_rows.length || f.signed_rows.some((r) => new Set(r.purposes).size !== r.purposes.length)) return json({ error: "Duplicate rows or purpose choices are not allowed." }, 400);
      const allowedPurposes = new Set((b.purposes || []) as string[]);
      const invalidChoice = f.signed_rows.find((r) => r.purposes.some((purpose) => !allowedPurposes.has(purpose)));
      if (invalidChoice) return json({ error: "A selected purpose is not part of this consent pack." }, 400);
      const selectedPurposes = Array.from(new Set(f.signed_rows.flatMap((row) => row.purposes)));
      const { data: activeChoices, error: activeChoiceError } = await admin.from("consent_purposes")
        .select("code").eq("is_active", true).eq("requires_consent", true).in("code", selectedPurposes);
      if (activeChoiceError || (activeChoices || []).length !== selectedPurposes.length) {
        return json({ error: "One or more selected purposes are no longer active optional consent purposes." }, 400);
      }
      const chosen = (pendingRows || []).filter((r: { id: string }) => choices.has(r.id));
      if (!chosen.length) return json({ error: "None of the selected people are still awaiting signature." }, 400);
      if (chosen.length !== f.signed_rows.length) return json({ error: "One or more selected rows do not belong to this pending batch." }, 400);
      const missingGuardian = (chosen as Array<Record<string, unknown> & { id: string; is_minor?: boolean }>).find((row) => {
        if (!row.is_minor) return false;
        const attestation = choices.get(row.id);
        return !attestation?.guardian_signed || !attestation.guardian_full_name.trim() || !attestation.guardian_relationship.trim();
      });
      if (missingGuardian) return json({ error: "Every under-18 trainee needs a guardian name, relationship, and signed annex confirmed before finalisation." }, 400);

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
          purposes: choices.get(r.id)?.purposes || [],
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
          is_minor: Boolean(r.is_minor),
          guardian_full_name: r.is_minor ? choices.get(r.id)?.guardian_full_name.trim() : null,
          guardian_relationship: r.is_minor ? choices.get(r.id)?.guardian_relationship.trim() : null,
          guardian_signature_path: r.is_minor ? f.evidence_path : null,
        }).select("id").single();

        if (insErr || !ins) {
          failed.push({ row: r.id_number, reason: insErr?.message || "Insert failed" });
          continue;
        }
        created.push({ row_id: r.id, consent_id: ins.id });
        await admin.from("consent_batch_rows").update({
          signed: true, signed_at: when.toISOString(), consent_record_id: ins.id,
          purpose_choices: choices.get(r.id)?.purposes || [],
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