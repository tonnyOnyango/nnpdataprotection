import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface CheckResult {
  name: string;
  ok: boolean;
  count?: number;
  error?: { code?: string; message?: string; details?: string; hint?: string };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const startedAt = new Date().toISOString();
  console.info("[odpc-diag] invoked", { startedAt, method: req.method });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      console.warn("[odpc-diag] missing bearer token");
      return new Response(
        JSON.stringify({ ok: false, error: "Unauthorized: missing bearer token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    // Caller-scoped client — evaluates RLS as the signed-in user.
    const userClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let claims: any = null;
    let claimsErr: unknown = null;
    try {
      const res = await userClient.auth.getClaims(token);
      claims = res.data;
      claimsErr = res.error;
    } catch (e) {
      claimsErr = e;
    }
    if (claimsErr || !claims?.claims) {
      console.warn("[odpc-diag] invalid jwt", claimsErr);
      return new Response(
        JSON.stringify({ ok: false, error: "Unauthorized: invalid token" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const userId = claims.claims.sub as string;
    const email = (claims.claims.email as string | undefined) ?? null;

    // Service-role client for role lookup (bypasses RLS).
    const adminClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { data: roleRows, error: roleErr } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);

    if (roleErr) {
      console.error("[odpc-diag] role lookup failed", roleErr);
    }
    const roles = (roleRows ?? []).map((r) => r.role);
    const isAdminOrDpo = roles.includes("admin") || roles.includes("dpo");

    if (!isAdminOrDpo) {
      console.error("[odpc-diag] authorization failure", { userId, email, roles });
      return new Response(
        JSON.stringify({
          ok: false,
          error: "Forbidden: admin or DPO role required",
        }),
        {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    let body: { startISO?: string; endISO?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }
    const startISO = body.startISO ?? new Date(Date.now() - 90 * 86400_000).toISOString();
    const endISO = body.endISO ?? new Date().toISOString();

    console.info("[odpc-diag] context", { userId, email, roles, startISO, endISO });

    const checks: CheckResult[] = [];

    const probe = async (name: string, table: string) => {
      const { error, count } = await userClient
        .from(table)
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .select("id", { count: "exact", head: true } as any)
        .gte("created_at", startISO)
        .lte("created_at", endISO);

      if (error) {
        console.error(`[odpc-diag] ${name} failed`, error);
        checks.push({
          name,
          ok: false,
          error: {
            code: (error as { code?: string }).code,
            message: error.message,
            details: (error as { details?: string }).details,
            hint: (error as { hint?: string }).hint,
          },
        });
      } else {
        console.info(`[odpc-diag] ${name} ok`, { count });
        checks.push({ name, ok: true, count: count ?? 0 });
      }
    };

    await probe("complaints", "complaints");
    await probe("dsar_requests", "dsar_requests");
    await probe("complaint_followups", "complaint_followups");

    const ok = checks.every((c) => c.ok);

    const result = {
      ok,
      startedAt,
      finishedAt: new Date().toISOString(),
      user: { id: userId, email, roles, isAdminOrDpo: true },
      range: { startISO, endISO },
      checks,
    };

    console.info("[odpc-diag] result", result);

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error("[odpc-diag] unhandled error", e);
    return new Response(JSON.stringify({ ok: false, error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});