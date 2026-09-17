import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import JSZip from "https://esm.sh/jszip@3.10.1";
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

/** Operational tables wiped on reset — configuration tables are preserved. */
const WIPE_TABLES = [
  "complaint_followup_attachments",
  "complaint_followups",
  "complaint_attachments",
  "resolution_feedback",
  "complaints",
  "dsar_requests",
  "breach_attachments",
  "breach_records",
  "consent_records",
  "consent_batches",
  "training_events",
  "activity_log",
  "purge_audit",
  "consent_pack_audit",
  "rate_limits",
] as const;

/** Preserved: profiles, user_roles, ropa_entries, retention_policies, consent_purposes, notification_preferences. */
const ARCHIVE_TABLES = [...WIPE_TABLES, "ropa_entries", "retention_policies", "consent_purposes"];

const BUCKETS = ["complaint-attachments", "consent-records", "breach-attachments", "case-archives"];

const toCsv = (rows: Record<string, unknown>[]): string => {
  if (!rows.length) return "";
  const cols = Array.from(rows.reduce((s, r) => { Object.keys(r).forEach((k) => s.add(k)); return s; }, new Set<string>()));
  const esc = (v: unknown) => {
    if (v === null || v === undefined) return "";
    const s = typeof v === "string" ? v : JSON.stringify(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [cols.join(","), ...rows.map((r) => cols.map((c) => esc(r[c])).join(","))].join("\n");
};

const Body = z.object({
  action: z.enum(["archive", "reset", "provision_super_admin"]),
  confirm: z.string().optional(),
  email: z.string().email().optional(),
});

const listAll = async (admin: ReturnType<typeof createClient>, bucket: string, prefix = ""): Promise<string[]> => {
  const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000 });
  if (error || !data) return [];
  const out: string[] = [];
  for (const entry of data) {
    const path = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.id === null) out.push(...await listAll(admin, bucket, path));
    else out.push(path);
  }
  return out;
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    console.error("reset-portal: missing bearer token");
    return json({ error: "Authentication required" }, 401);
  }

  const admin = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    { auth: { persistSession: false } },
  );

  const { data: userData, error: userErr } = await admin.auth.getUser(authHeader.replace("Bearer ", ""));
  const user = userData?.user;
  if (userErr || !user) {
    console.error("reset-portal: invalid token", userErr?.message);
    return json({ error: "Authentication required" }, 401);
  }

  const { data: roles } = await admin.from("user_roles").select("role").eq("user_id", user.id);
  const allowed = (roles || []).some((r: { role: string }) => r.role === "dpo" || r.role === "admin");
  if (!allowed) {
    console.error(`reset-portal: authorization failure for user ${user.id}`);
    return json({ error: "Only the Data Protection Officer can reset the portal" }, 403);
  }

  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return json({ error: "Invalid request" }, 400);
  const { action, confirm, email } = parsed.data;

  if (action === "provision_super_admin") {
    if (!email || email.toLowerCase() !== "sysadmin@nyamirapoly.ac.ke") {
      return json({ error: "The approved system administrator email is required" }, 400);
    }

    const { data: existingUsers, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listError) return json({ error: `Could not check administrator account: ${listError.message}` }, 500);
    let target = existingUsers.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase());
    let invited = false;

    if (!target) {
      const { data: invitedUser, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
        redirectTo: "https://nnpdataprotection.lovable.app/auth",
        data: { full_name: "System Administrator" },
      });
      if (inviteError || !invitedUser.user) {
        return json({ error: `Could not invite administrator: ${inviteError?.message || "unknown error"}` }, 500);
      }
      target = invitedUser.user;
      invited = true;
    }

    const { error: roleError } = await admin.from("user_roles").upsert(
      [
        { user_id: target.id, role: "admin" },
        { user_id: target.id, role: "dpo" },
      ],
      { onConflict: "user_id,role", ignoreDuplicates: true },
    );
    if (roleError) return json({ error: `Could not assign administrator access: ${roleError.message}` }, 500);

    console.log(`reset-portal: full administrator access granted to ${email} by ${user.email}`);
    return json({ ok: true, email, roles: ["admin", "dpo"], invited });
  }

  if (action === "archive") {
    const zip = new JSZip();
    const counts: Record<string, number> = {};
    for (const table of ARCHIVE_TABLES) {
      const { data, error } = await admin.from(table).select("*");
      if (error) { console.error(`archive ${table} failed: ${error.message}`); continue; }
      counts[table] = data?.length || 0;
      zip.file(`data/${table}.csv`, toCsv((data || []) as Record<string, unknown>[]));
    }
    for (const bucket of BUCKETS) {
      const paths = await listAll(admin, bucket);
      for (const path of paths) {
        const { data } = await admin.storage.from(bucket).download(path);
        if (data) zip.file(`files/${bucket}/${path}`, new Uint8Array(await data.arrayBuffer()));
      }
      counts[`storage:${bucket}`] = paths.length;
    }
    zip.file(
      "MANIFEST.txt",
      [
        "The Nyamira National Polytechnic — Data Protection Portal",
        "Pre-deployment reset archive",
        `Generated: ${new Date().toISOString()}`,
        `By: ${user.email}`,
        "",
        ...Object.entries(counts).map(([k, v]) => `${k}: ${v}`),
      ].join("\n"),
    );
    const bytes = await zip.generateAsync({ type: "uint8array" });
    return new Response(bytes, {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="portal-archive-${new Date().toISOString().slice(0, 10)}.zip"`,
      },
    });
  }

  if (confirm !== "RESET") return json({ error: "Type RESET to confirm" }, 400);

  const deleted: Record<string, string> = {};
  for (const table of WIPE_TABLES) {
    const filter = table === "rate_limits"
      ? admin.from(table).delete().neq("key", "__never__")
      : admin.from(table).delete().neq("id", "00000000-0000-0000-0000-000000000000");
    const { error } = await filter;
    deleted[table] = error ? `error: ${error.message}` : "cleared";
    if (error) console.error(`reset ${table} failed: ${error.message}`);
  }

  for (const bucket of BUCKETS) {
    const paths = await listAll(admin, bucket);
    for (let i = 0; i < paths.length; i += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 100));
      if (error) console.error(`reset storage ${bucket} failed: ${error.message}`);
    }
    deleted[`storage:${bucket}`] = `${paths.length} file(s) removed`;
  }

  await admin.from("consent_pack_audit").insert({
    event_type: "portal_reset",
    reference: "Pre-deployment reset",
    actor_id: user.id,
    actor_email: user.email,
    details: deleted,
  });

  console.log(`reset-portal: completed by ${user.email}`);
  return json({ ok: true, deleted });
});
