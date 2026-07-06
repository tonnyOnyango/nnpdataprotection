// Kenya-hosted local mirror (DPA 2019 s.48–50 optional safeguard).
//
// Deferred implementation: this function is a stub. It becomes active only
// when the KE bucket credentials (KE_MIRROR_*) are configured as secrets.
// Until then it returns { enabled: false } so the nightly sweeper can log
// "not_configured" on purge_audit and continue without failing.
//
// When credentials are provided:
//   1. Fetch the freshly-uploaded ZIP from `case-archives` (Supabase Storage)
//      using the archive_path recorded on the purge_audit row.
//   2. PUT it to the KE bucket at archives/YYYY/MM/DD/<sha256>.zip using
//      SigV4 (S3-compatible) or the provider's own upload API.
//   3. Record mirror_status = 'mirrored' | 'failed' back on purge_audit.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  const endpoint = Deno.env.get("KE_MIRROR_ENDPOINT");
  const bucket = Deno.env.get("KE_MIRROR_BUCKET");
  const accessKey = Deno.env.get("KE_MIRROR_ACCESS_KEY");
  const secretKey = Deno.env.get("KE_MIRROR_SECRET_KEY");

  const enabled = Boolean(endpoint && bucket && accessKey && secretKey);

  if (!enabled) {
    return new Response(JSON.stringify({
      enabled: false,
      message: "KE local mirror not configured. Set KE_MIRROR_ENDPOINT, KE_MIRROR_BUCKET, KE_MIRROR_ACCESS_KEY, KE_MIRROR_SECRET_KEY secrets to enable.",
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }

  // TODO: when credentials are configured, implement the SigV4 PUT here.
  return new Response(JSON.stringify({
    enabled: true,
    message: "KE mirror credentials detected but upload logic is not yet implemented. Configure and deploy the full mirror routine.",
  }), { status: 501, headers: { ...corsHeaders, "Content-Type": "application/json" } });
});