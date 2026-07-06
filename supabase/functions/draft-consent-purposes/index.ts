import { createLovableAiGatewayProvider } from "../_shared/ai-gateway.ts";
import { generateText } from "npm:ai";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const Body = z.object({
  event_name: z.string().trim().min(2).max(300),
  event_date: z.string().trim().min(4).max(40),
  location: z.string().trim().max(200).nullish(),
  organizer: z.string().trim().max(200).nullish(),
  description: z.string().trim().max(3000).nullish(),
  language: z.enum(["en", "sw"]).default("en"),
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const key = Deno.env.get("LOVABLE_API_KEY");
    if (!key) {
      return new Response(JSON.stringify({ error: "LOVABLE_API_KEY not configured" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const parsed = Body.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten() }), {
        status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const d = parsed.data;

    const gateway = createLovableAiGatewayProvider(key);
    const langName = d.language === "sw" ? "Kiswahili" : "English";

    const prompt = `You are drafting an event-specific data-processing consent form for The Nyamira National Polytechnic (Kenya), for the following training/event:

- Name: ${d.event_name}
- Date: ${d.event_date}
- Location: ${d.location || "not specified"}
- Organizer: ${d.organizer || "The Nyamira National Polytechnic"}
- Description: ${d.description || "(none provided)"}

Write the content in ${langName}. Output STRICT JSON only (no code fences), matching this shape:

{
  "intro": "2-3 sentence introduction explaining what data will be captured/processed for THIS event and citing Kenya Data Protection Act, 2019.",
  "purposes": ["3-6 specific, event-scoped purposes, each a single short sentence — no institutional generic purposes"],
  "duration_note": "One sentence describing how long the data is kept; default to '5 years from the event date' unless the description implies shorter."
}

Do not include markdown, code fences, or commentary. Just the JSON object.`;

    const { text } = await generateText({
      model: gateway("google/gemini-3-flash-preview"),
      prompt,
    });

    // Attempt to parse JSON; tolerate accidental code fences
    let jsonText = text.trim();
    const fence = jsonText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
    if (fence) jsonText = fence[1];
    let parsedJson: any;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      return new Response(JSON.stringify({ error: "AI returned non-JSON", raw: text }), {
        status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({
      intro: String(parsedJson.intro || "").slice(0, 2000),
      purposes: Array.isArray(parsedJson.purposes)
        ? parsedJson.purposes.map((p: unknown) => String(p)).filter(Boolean).slice(0, 10)
        : [],
      duration_note: String(parsedJson.duration_note || "").slice(0, 500),
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("draft-consent-purposes error", err);
    return new Response(JSON.stringify({ error: (err as Error).message || "Internal error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});