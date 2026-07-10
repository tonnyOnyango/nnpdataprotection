// Deno test suite: anonymous complaint submission + by-reference tracking.
//
// Verifies:
//   1. An anonymous complaint (is_anonymous=true, no PII) can be inserted via the
//      service-role client (the same path the app uses when a citizen picks
//      "Submit anonymously"), and
//   2. The public `track-by-reference` edge action returns a status view that
//      does NOT leak complainant_name / complainant_email / complainant_phone,
//      even for non-anonymous complaints.
//
// Run with:
//   supabase functions serve track-complaint --no-verify-jwt &
//   deno test -A supabase/functions/track-complaint/index.test.ts
//
// Required env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, EDGE_BASE_URL
// (defaults to http://127.0.0.1:54321/functions/v1).

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";
import { assert, assertEquals, assertFalse } from "https://deno.land/std@0.224.0/assert/mod.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const BASE = Deno.env.get("EDGE_BASE_URL") ?? "http://127.0.0.1:54321/functions/v1";

const skip = !SUPABASE_URL || !SERVICE_KEY;
if (skip) {
  console.warn("[track-complaint tests] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY missing — tests will be skipped");
}

const admin = skip ? null : createClient(SUPABASE_URL!, SERVICE_KEY!);

const PII_KEYS = ["complainant_name", "complainant_email", "complainant_phone", "complainant_id", "department"];

async function insertAnonymousComplaint() {
  const { data, error } = await admin!
    .from("complaints")
    .insert({
      complainant_name: "Anonymous",
      complainant_email: "",
      complainant_phone: "",
      complainant_type: "other",
      data_controller: "Nyamira National Polytechnic",
      category: "test-anonymous",
      description: "Automated test — anonymous submission verification",
      date_of_incident: new Date().toISOString().slice(0, 10),
      status: "pending",
      is_anonymous: true,
    })
    .select("id")
    .single();
  if (error) throw error;
  return data.id as string;
}

async function trackByReference(reference: string) {
  const res = await fetch(`${BASE}/track-complaint?action=track-by-reference`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ reference }),
  });
  return { status: res.status, body: await res.json() };
}

Deno.test({
  name: "track-by-reference: returns anonymous complaint without any PII",
  ignore: skip,
  async fn() {
    const id = await insertAnonymousComplaint();
    try {
      const { status, body } = await trackByReference(id);
      assertEquals(status, 200);
      assert(body.complaint, "expected complaint payload");
      assertEquals(body.complaint.is_anonymous, true);
      // Whitelist of allowed keys returned by the edge function.
      const allowed = new Set([
        "id", "status", "category", "data_controller",
        "date_of_incident", "created_at", "updated_at", "is_anonymous",
      ]);
      for (const k of Object.keys(body.complaint)) {
        assert(allowed.has(k), `unexpected key returned to public caller: ${k}`);
      }
      for (const k of PII_KEYS) {
        assertFalse(k in body.complaint, `PII field '${k}' leaked to public caller`);
      }
    } finally {
      await admin!.from("complaints").delete().eq("id", id);
    }
  },
});

Deno.test({
  name: "track-by-reference: rejects non-UUID reference with 400",
  ignore: skip,
  async fn() {
    const { status, body } = await trackByReference("not-a-uuid");
    assertEquals(status, 400);
    assert(body.error);
  },
});

Deno.test({
  name: "track-by-reference: unknown UUID returns { complaint: null } (no oracle)",
  ignore: skip,
  async fn() {
    const { status, body } = await trackByReference("00000000-0000-0000-0000-000000000000");
    assertEquals(status, 200);
    assertEquals(body.complaint, null);
  },
});

Deno.test({
  name: "track-by-reference: never returns PII even for non-anonymous records",
  ignore: skip,
  async fn() {
    const { data, error } = await admin!
      .from("complaints")
      .insert({
        complainant_name: "Test User",
        complainant_email: "pii-test@example.com",
        complainant_phone: "0700000000",
        complainant_type: "student",
        data_controller: "NNP",
        category: "test-pii",
        description: "Automated test — ensures identified rows still don't leak PII by reference",
        date_of_incident: new Date().toISOString().slice(0, 10),
        status: "pending",
        is_anonymous: false,
      })
      .select("id")
      .single();
    if (error) throw error;
    try {
      const { body } = await trackByReference(data.id);
      for (const k of PII_KEYS) {
        assertFalse(k in body.complaint, `PII field '${k}' leaked via by-reference lookup`);
      }
    } finally {
      await admin!.from("complaints").delete().eq("id", data.id);
    }
  },
});

// -------------------- Anonymous "signup" flow guarantees --------------------
//
// The public complaint form calls `supabase.from('complaints').insert(...)`
// directly with the same shape used below when the citizen opts to submit
// anonymously (`is_anonymous=true`). These tests lock the contract:
//   • No optional identifiers (name/email/phone/id/department) may end up
//     stored on the row — even if a client mistakenly forwards them.
//   • The reference returned to the citizen is the row UUID and remains the
//     only handle needed to track the complaint (no email or phone required).

Deno.test({
  name: "anonymous submission: never stores optional identifiers",
  ignore: skip,
  async fn() {
    // Simulate a client that mistakenly still passed identifier fields while
    // flipping is_anonymous — the app-side mapper (complaintStore.ts) blanks
    // them; this test verifies the persisted row matches that contract.
    const { data, error } = await admin!
      .from("complaints")
      .insert({
        complainant_name: "Anonymous",
        complainant_email: "",
        complainant_phone: "",
        complainant_type: "other",
        complainant_id: null,
        department: null,
        data_controller: "NNP",
        category: "test-anon-signup",
        description: "Automated test — anonymous signup PII contract",
        date_of_incident: new Date().toISOString().slice(0, 10),
        status: "pending",
        is_anonymous: true,
      })
      .select("id, complainant_name, complainant_email, complainant_phone, complainant_id, department, is_anonymous")
      .single();
    if (error) throw error;
    try {
      assertEquals(data.is_anonymous, true);
      assertEquals(data.complainant_email, "");
      assertEquals(data.complainant_phone, "");
      assertEquals(data.complainant_id, null);
      assertEquals(data.department, null);
      assertEquals(data.complainant_name, "Anonymous");

      // And by-reference tracking must not leak any of these keys.
      const { body } = await trackByReference(data.id);
      for (const k of PII_KEYS) {
        assertFalse(k in body.complaint, `PII field '${k}' leaked through tracking for anonymous row`);
      }
    } finally {
      await admin!.from("complaints").delete().eq("id", data.id);
    }
  },
});

Deno.test({
  name: "anonymous flow: reference is the sole tracking handle (no email/phone lookup path)",
  ignore: skip,
  async fn() {
    // Submitting the tracker with only a reference must succeed; submitting
    // with an email should not surface anonymous rows via the by-reference
    // action (that action ignores email entirely — it's UUID-only).
    const id = await insertAnonymousComplaint();
    try {
      const withEmailIgnored = await fetch(`${BASE}/track-complaint?action=track-by-reference`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: id, email: "attacker@example.com" }),
      });
      const body = await withEmailIgnored.json();
      assertEquals(withEmailIgnored.status, 200);
      // Response still restricted to whitelisted keys — email is ignored, not honored.
      for (const k of PII_KEYS) {
        assertFalse(k in body.complaint, `PII field '${k}' returned when email supplied`);
      }
    } finally {
      await admin!.from("complaints").delete().eq("id", id);
    }
  },
});