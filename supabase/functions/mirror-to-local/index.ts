// Kenya-hosted local mirror (DPA 2019 s.48–50 safeguard).
//
// Duplicates purge archives (and, if needed, live records) from Lovable Cloud
// storage to a KE-hosted S3-compatible bucket so a copy of every Kenyan
// citizen's record lives inside the country.
//
// Trigger modes:
//  - POST { archive_path }        → mirror a single archive_path
//  - POST { audit_ids: [...] }    → mirror the listed purge_audit rows
//  - POST { sweep: true, limit? } → find unmirrored purge_audit rows and mirror them (default limit 25)
//
// Enabled only when all four KE_MIRROR_* secrets are present. Every attempt
// (success or failure) is recorded on purge_audit.mirror_status / mirror_key /
// mirror_error so the DPO can audit compliance.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface MirrorTarget {
  id: string;
  archive_path: string;
  archive_sha256: string | null;
  entity_type: string;
  purged_at: string;
}

function keyFor(target: MirrorTarget): string {
  const d = new Date(target.purged_at);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const suffix = target.archive_sha256 ? target.archive_sha256.slice(0, 16) : target.id;
  return `archives/${y}/${m}/${day}/${target.entity_type}-${suffix}.zip`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const endpoint = Deno.env.get("KE_MIRROR_ENDPOINT");
  const bucket = Deno.env.get("KE_MIRROR_BUCKET");
  const accessKey = Deno.env.get("KE_MIRROR_ACCESS_KEY");
  const secretKey = Deno.env.get("KE_MIRROR_SECRET_KEY");
  const region = Deno.env.get("KE_MIRROR_REGION") || "af-south-1";

  const enabled = Boolean(endpoint && bucket && accessKey && secretKey);
  if (!enabled) {
    return new Response(
      JSON.stringify({
        enabled: false,
        message:
          "KE local mirror not configured. Set KE_MIRROR_ENDPOINT, KE_MIRROR_BUCKET, KE_MIRROR_ACCESS_KEY and KE_MIRROR_SECRET_KEY (optional KE_MIRROR_REGION) to enable.",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const cronSecret = Deno.env.get("CRON_SECRET");
  const suppliedCron = req.headers.get("x-cron-secret");
  const isCron = Boolean(cronSecret && suppliedCron && suppliedCron === cronSecret);

  const admin = createClient(supabaseUrl, service);

  // AuthZ: allow cron secret OR admin/dpo caller.
  if (!isCron) {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const authed = createClient(supabaseUrl, anon, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userRes } = await authed.auth.getUser();
    if (!userRes.user) {
      return new Response(JSON.stringify({ error: "Unauthenticated" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userRes.user.id);
    const ok = (roles || []).some((r) => r.role === "admin" || r.role === "dpo");
    if (!ok) {
      return new Response(JSON.stringify({ error: "Forbidden" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
  }

  let body: {
    archive_path?: string;
    audit_ids?: string[];
    sweep?: boolean;
    limit?: number;
  } = {};
  try {
    body = await req.json();
  } catch { /* body optional */ }

  // Resolve target purge_audit rows.
  let targets: MirrorTarget[] = [];
  const base = "id,archive_path,archive_sha256,entity_type,purged_at";
  if (body.archive_path) {
    const { data } = await admin
      .from("purge_audit")
      .select(base)
      .eq("archive_path", body.archive_path)
      .limit(1);
    targets = (data || []) as MirrorTarget[];
  } else if (body.audit_ids && body.audit_ids.length > 0) {
    const { data } = await admin
      .from("purge_audit")
      .select(base)
      .in("id", body.audit_ids);
    targets = (data || []) as MirrorTarget[];
  } else {
    const limit = Math.min(Math.max(body.limit ?? 25, 1), 100);
    const { data } = await admin
      .from("purge_audit")
      .select(base)
      .not("archive_path", "is", null)
      .or("mirror_status.is.null,mirror_status.eq.pending,mirror_status.eq.failed")
      .order("purged_at", { ascending: true })
      .limit(limit);
    targets = (data || []) as MirrorTarget[];
  }

  if (targets.length === 0) {
    return new Response(
      JSON.stringify({ enabled: true, mirrored: 0, failed: 0, message: "Nothing to mirror" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }

  const aws = new AwsClient({
    accessKeyId: accessKey!,
    secretAccessKey: secretKey!,
    region,
    service: "s3",
  });
  // Normalise: no trailing slash.
  const ep = endpoint!.replace(/\/+$/, "");

  let mirrored = 0;
  let failed = 0;
  const results: Array<{ id: string; key?: string; error?: string }> = [];

  for (const t of targets) {
    if (!t.archive_path) continue;
    try {
      // 1. Download the archive from Supabase Storage.
      const { data: blob, error: dlErr } = await admin.storage
        .from("case-archives")
        .download(t.archive_path);
      if (dlErr || !blob) throw new Error(`download failed: ${dlErr?.message || "no data"}`);
      const bytes = new Uint8Array(await blob.arrayBuffer());

      // 2. PUT to KE bucket via SigV4.
      const key = keyFor(t);
      const putUrl = `${ep}/${bucket}/${key}`;
      const res = await aws.fetch(putUrl, {
        method: "PUT",
        body: bytes,
        headers: {
          "Content-Type": "application/zip",
          "x-amz-meta-entity-type": t.entity_type,
          "x-amz-meta-source-path": t.archive_path,
          ...(t.archive_sha256 ? { "x-amz-meta-sha256": t.archive_sha256 } : {}),
        },
      });
      if (!res.ok) {
        const text = await res.text().catch(() => "");
        throw new Error(`PUT ${res.status}: ${text.slice(0, 200)}`);
      }

      await admin
        .from("purge_audit")
        .update({
          mirror_status: "mirrored",
          mirror_key: `${bucket}/${key}`,
          mirror_error: null,
        })
        .eq("id", t.id);

      mirrored++;
      results.push({ id: t.id, key });
    } catch (e: any) {
      const msg = (e?.message || String(e)).slice(0, 500);
      await admin
        .from("purge_audit")
        .update({ mirror_status: "failed", mirror_error: msg })
        .eq("id", t.id);
      failed++;
      results.push({ id: t.id, error: msg });
    }
  }

  return new Response(
    JSON.stringify({ enabled: true, mirrored, failed, results }),
    { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
  );
});