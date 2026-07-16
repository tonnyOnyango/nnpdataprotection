import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  entity: z.enum(["all", "complaints", "dsar_requests", "consent_records"]).default("all"),
  reference: z.string().trim().max(200).optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
  limit: z.number().int().min(1).max(10000).default(5000),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      console.warn("[export-audit-log] missing bearer");
      return new Response(JSON.stringify({ error: "Unauthenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authed = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
    const { data: userRes, error: userErr } = await authed.auth.getUser();
    if (userErr || !userRes.user) {
      console.warn("[export-audit-log] invalid jwt", userErr?.message);
      return new Response(JSON.stringify({ error: "Unauthenticated" }), {
        status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const admin = createClient(url, service);
    const { data: roles } = await admin
      .from("user_roles")
      .select("role")
      .eq("user_id", userRes.user.id);
    const isDpo = (roles || []).some((r: any) => r.role === "dpo");
    if (!isDpo) {
      console.error("[export-audit-log] authorization failure", {
        user_id: userRes.user.id,
        email: userRes.user.email,
        roles: (roles || []).map((r: any) => r.role),
      });
      return new Response(
        JSON.stringify({ error: "Only the Data Protection Officer can download audit exports." }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten().fieldErrors }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { entity, reference, from, to, limit } = parsed.data;

    let q = admin.from("purge_audit").select("*").order("purged_at", { ascending: false }).limit(limit);
    if (entity !== "all") q = q.eq("entity_type", entity);
    if (reference) q = q.ilike("reference", `%${reference}%`);
    if (from) q = q.gte("purged_at", from);
    if (to) q = q.lte("purged_at", to);

    const { data, error } = await q;
    if (error) throw error;

    console.log("[export-audit-log] exported rows", {
      dpo: userRes.user.email,
      count: (data || []).length,
      filters: { entity, reference, from, to },
    });

    return new Response(JSON.stringify({ rows: data || [] }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[export-audit-log] error", err);
    return new Response(JSON.stringify({ error: (err as Error).message || "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});