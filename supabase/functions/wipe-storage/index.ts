import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

Deno.serve(async () => {
  const sb = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );
  const buckets = ["complaint-attachments", "consent-records", "breach-attachments"];
  const results: Record<string, unknown> = {};
  async function listAll(b: string, prefix = ""): Promise<string[]> {
    const out: string[] = [];
    const { data, error } = await sb.storage.from(b).list(prefix, { limit: 1000 });
    if (error) return out;
    for (const it of data ?? []) {
      const p = prefix ? `${prefix}/${it.name}` : it.name;
      if (it.id === null) out.push(...await listAll(b, p));
      else out.push(p);
    }
    return out;
  }
  for (const b of buckets) {
    const paths = await listAll(b);
    if (paths.length) {
      const { error } = await sb.storage.from(b).remove(paths);
      results[b] = { removed: paths.length, error: error?.message };
    } else results[b] = { removed: 0 };
  }
  return new Response(JSON.stringify(results), { headers: { "content-type": "application/json" } });
});
