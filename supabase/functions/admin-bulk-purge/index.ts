import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import JSZip from "https://esm.sh/jszip@3.10.1";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

type Entity = "complaints" | "dsar_requests" | "consent_records";

const Body = z.object({
  entity: z.enum(["complaints", "dsar_requests", "consent_records"]),
  ids: z.array(z.string().uuid()).optional(),
  closed_before: z.string().datetime().optional(),
  dry_run: z.boolean().default(false),
});

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return "";
  const cols = Array.from(
    rows.reduce((s, r) => {
      Object.keys(r).forEach((k) => s.add(k));
      return s;
    }, new Set<string>()),
  );
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc((r as any)[c])).join(","))].join("\n");
}

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function closedFilter(entity: Entity, q: any, beforeIso: string) {
  if (entity === "complaints") {
    return q.in("status", ["resolved", "rejected"]).lte("updated_at", beforeIso);
  }
  if (entity === "dsar_requests") {
    return q.in("status", ["completed", "rejected"]).lte("updated_at", beforeIso);
  }
  // consent_records: only withdrawn ones considered "closed"
  return q.eq("status", "withdrawn").lte("withdrawn_at", beforeIso);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const cronSecret = Deno.env.get("CRON_SECRET");
    const suppliedCron = req.headers.get("x-cron-secret");
    const isCron = Boolean(cronSecret && suppliedCron && suppliedCron === cronSecret);

    let uid: string | null = null;
    let actorEmail: string | null = null;
    const admin = createClient(url, service);

    if (isCron) {
      actorEmail = "cron@system";
    } else {
      const authHeader = req.headers.get("Authorization");
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Unauthenticated" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const authed = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
      const { data: userRes, error: userErr } = await authed.auth.getUser();
      if (userErr || !userRes.user) {
        return new Response(JSON.stringify({ error: "Unauthenticated" }), {
          status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      uid = userRes.user.id;
      actorEmail = userRes.user.email ?? null;
      const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", uid);
      const isAdmin = (roles || []).some((r: any) => r.role === "admin" || r.role === "dpo");
      if (!isAdmin) {
        return new Response(JSON.stringify({ error: "Forbidden" }), {
          status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten() }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { entity, ids, closed_before, dry_run } = parsed.data;

    // Build query
    let query = admin.from(entity).select("*");
    if (ids && ids.length > 0) {
      query = query.in("id", ids);
    } else if (closed_before) {
      query = closedFilter(entity, query, closed_before);
    } else {
      return new Response(JSON.stringify({ error: "Provide ids[] or closed_before" }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: rows, error: fetchErr } = await query;
    if (fetchErr) throw fetchErr;
    const records = (rows as any[]) || [];

    if (records.length === 0) {
      return new Response(JSON.stringify({ success: true, count: 0, message: "No matching records" }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Build ZIP archive with JSON, CSV, and a README
    const zip = new JSZip();
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    zip.file(`README.txt`,
      `Nyamira National Polytechnic — Data Guardian portal case archive\n` +
      `Entity: ${entity}\n` +
      `Records: ${records.length}\n` +
      `Exported: ${new Date().toISOString()}\n` +
      `Exported by: ${actorEmail}\n` +
      `\nThis archive is the authoritative record after the corresponding\n` +
      `database rows are purged. Store it in the DPO's local records system\n` +
      `(NNP file server, secure laptop, or KE-hosted bucket) in line with\n` +
      `Kenya DPA 2019 retention obligations.\n`);
    zip.file(`${entity}.json`, JSON.stringify(records, null, 2));
    zip.file(`${entity}.csv`, toCsv(records));

    const zipBytes = await zip.generateAsync({ type: "uint8array" });
    const sha = await sha256Hex(zipBytes);
    const archivePath = `${entity}/${stamp}-${sha.slice(0, 8)}.zip`;

    if (dry_run) {
      return new Response(JSON.stringify({ success: true, count: records.length, dry_run: true }), {
        status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { error: upErr } = await admin.storage
      .from("case-archives")
      .upload(archivePath, zipBytes, { contentType: "application/zip", upsert: false });
    if (upErr) throw upErr;

    // Purge rows
    const idList = records.map((r) => r.id);
    const { error: delErr } = await admin.from(entity).delete().in("id", idList);
    if (delErr) throw delErr;

    // Log purge audit
    const auditRows = records.map((r) => ({
      entity_type: entity,
      entity_id: r.id,
      reference: r.reference_number ?? r.id,
      archive_path: archivePath,
      archive_sha256: sha,
      purged_by: uid,
      purged_by_email: actorEmail,
      trigger: isCron ? "cron_sweeper" : (ids ? "admin_manual" : "admin_bulk_closed"),
      reason: ids ? "Manual selection" : `closed_before ${closed_before}`,
    }));
    await admin.from("purge_audit").insert(auditRows);

    const { data: signed } = await admin.storage
      .from("case-archives")
      .createSignedUrl(archivePath, 60 * 60 * 24 * 7); // 7 days

    return new Response(JSON.stringify({
      success: true,
      count: records.length,
      archive_path: archivePath,
      archive_sha256: sha,
      signed_url: signed?.signedUrl ?? null,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("admin-bulk-purge error", err);
    return new Response(JSON.stringify({ error: (err as Error).message || "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});