import "https://deno.land/std@0.224.0/dotenv/load.ts";
import {
  assert,
  assertEquals,
} from "https://deno.land/std@0.224.0/assert/mod.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("VITE_SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("VITE_SUPABASE_PUBLISHABLE_KEY")!;

const FN_URL = `${SUPABASE_URL}/functions/v1/odpc-report-diagnostics`;

// Optional credentials for end-to-end role checks. Tests that need them are
// skipped (with a clear log) when the corresponding env vars are missing so
// the suite stays runnable in any environment.
const ADMIN_EMAIL = Deno.env.get("TEST_ADMIN_EMAIL");
const ADMIN_PASSWORD = Deno.env.get("TEST_ADMIN_PASSWORD");
const DPO_EMAIL = Deno.env.get("TEST_DPO_EMAIL");
const DPO_PASSWORD = Deno.env.get("TEST_DPO_PASSWORD");
const USER_EMAIL = Deno.env.get("TEST_USER_EMAIL");
const USER_PASSWORD = Deno.env.get("TEST_USER_PASSWORD");

async function getAccessToken(email: string, password: string): Promise<string> {
  const client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session?.access_token) {
    throw new Error(`Sign-in failed for ${email}: ${error?.message ?? "no session"}`);
  }
  return data.session.access_token;
}

async function callDiag(token: string | null) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    apikey: SUPABASE_ANON_KEY,
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(FN_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({}),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, body: json as Record<string, unknown> };
}

Deno.test("rejects requests with no Authorization header (401)", async () => {
  const { status, body } = await callDiag(null);
  assertEquals(status, 401);
  assertEquals(body.ok, false);
  assert(typeof body.error === "string" && body.error.toLowerCase().includes("unauthorized"));
});

Deno.test("rejects requests with an invalid JWT (401)", async () => {
  const { status, body } = await callDiag("not-a-real-token");
  assertEquals(status, 401);
  assertEquals(body.ok, false);
});

Deno.test("rejects authenticated non-privileged user with 403", async () => {
  if (!USER_EMAIL || !USER_PASSWORD) {
    console.warn("[skip] TEST_USER_EMAIL/TEST_USER_PASSWORD not set");
    return;
  }
  const token = await getAccessToken(USER_EMAIL, USER_PASSWORD);
  const { status, body } = await callDiag(token);
  assertEquals(status, 403);
  assertEquals(body.ok, false);
  assert(
    typeof body.error === "string" && body.error.toLowerCase().includes("forbidden"),
    `expected forbidden error, got: ${JSON.stringify(body)}`,
  );
});

Deno.test("admin JWT can invoke and gets 200 with checks", async () => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    console.warn("[skip] TEST_ADMIN_EMAIL/TEST_ADMIN_PASSWORD not set");
    return;
  }
  const token = await getAccessToken(ADMIN_EMAIL, ADMIN_PASSWORD);
  const { status, body } = await callDiag(token);
  assertEquals(status, 200);
  const user = body.user as { roles?: string[]; isAdminOrDpo?: boolean } | undefined;
  assert(user?.roles?.includes("admin"), `expected admin role, got ${JSON.stringify(user)}`);
  assertEquals(user?.isAdminOrDpo, true);
  assert(Array.isArray(body.checks));
});

Deno.test("DPO JWT can invoke and gets 200 with checks", async () => {
  if (!DPO_EMAIL || !DPO_PASSWORD) {
    console.warn("[skip] TEST_DPO_EMAIL/TEST_DPO_PASSWORD not set");
    return;
  }
  const token = await getAccessToken(DPO_EMAIL, DPO_PASSWORD);
  const { status, body } = await callDiag(token);
  assertEquals(status, 200);
  const user = body.user as { roles?: string[]; isAdminOrDpo?: boolean } | undefined;
  assert(user?.roles?.includes("dpo"), `expected dpo role, got ${JSON.stringify(user)}`);
  assertEquals(user?.isAdminOrDpo, true);
});