import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  dataController: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(100),
  description: z.string().trim().min(10).max(5000),
  dateOfIncident: z.string().min(1),
});

// Sliding-window rate limit: max N submissions per window per IP
const WINDOW_SECONDS = 60 * 60; // 1 hour
const MAX_PER_WINDOW = 5;

function clientIp(req: Request): string {
  const xff = req.headers.get("x-forwarded-for") || "";
  const first = xff.split(",")[0]?.trim();
  return first || req.headers.get("x-real-ip") || "unknown";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(url, service);

    const ip = clientIp(req);
    const key = `anon-complaint:${ip}`;
    const now = new Date();

    // Fetch existing bucket
    const { data: existing } = await admin
      .from("rate_limits")
      .select("key,window_start,count")
      .eq("key", key)
      .maybeSingle();

    let count = 1;
    let windowStart = now.toISOString();
    if (existing) {
      const ageMs = now.getTime() - new Date(existing.window_start).getTime();
      if (ageMs < WINDOW_SECONDS * 1000) {
        if (existing.count >= MAX_PER_WINDOW) {
          const retryAfter = Math.ceil((WINDOW_SECONDS * 1000 - ageMs) / 1000);
          console.warn("[submit-anonymous-complaint] rate limited", { ip, count: existing.count });
          return new Response(
            JSON.stringify({ error: "Too many submissions. Please try again later.", retry_after_seconds: retryAfter }),
            {
              status: 429,
              headers: {
                ...corsHeaders,
                "Content-Type": "application/json",
                "Retry-After": String(retryAfter),
              },
            },
          );
        }
        count = existing.count + 1;
        windowStart = existing.window_start;
      }
    }

    await admin
      .from("rate_limits")
      .upsert({ key, window_start: windowStart, count, updated_at: now.toISOString() });

    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten().fieldErrors }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { dataController, category, description, dateOfIncident } = parsed.data;

    const { data: inserted, error } = await admin
      .from("complaints")
      .insert({
        complainant_name: "Anonymous",
        complainant_email: "",
        complainant_phone: "",
        complainant_type: "other",
        complainant_id: null,
        department: null,
        data_controller: dataController,
        category,
        description,
        date_of_incident: dateOfIncident,
        status: "pending",
        user_id: null,
        is_anonymous: true,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      console.error("[submit-anonymous-complaint] insert failed", error);
      return new Response(JSON.stringify({ error: "Failed to submit complaint" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ id: inserted.id }), {
      status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("[submit-anonymous-complaint] error", err);
    return new Response(JSON.stringify({ error: (err as Error).message || "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});