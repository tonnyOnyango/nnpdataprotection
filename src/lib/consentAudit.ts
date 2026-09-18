import { supabase } from "@/integrations/supabase/client";
import type { Cohort } from "@/lib/consentPackContent";

export type ConsentAuditEvent =
  | "roster_imported"
  | "pack_generated"
  | "sheet_generated"
  | "batch_pending_saved"
  | "register_downloaded"
  | "signatures_recorded";

export interface ConsentAuditEntry {
  event_type: ConsentAuditEvent;
  cohort?: Cohort | string;
  scope?: string;
  reference?: string;
  batch_id?: string | null;
  event_id?: string | null;
  total_rows?: number;
  consented_rows?: number;
  skipped_rows?: number;
  details?: Record<string, unknown>;
}

/** Best-effort audit write — never blocks the user's action. */
export const logConsentAudit = async (entry: ConsentAuditEntry) => {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    const payload = {
      event_type: entry.event_type,
      cohort: entry.cohort ?? null,
      scope: entry.scope ?? null,
      reference: entry.reference ?? null,
      batch_id: entry.batch_id ?? null,
      event_id: entry.event_id ?? null,
      total_rows: entry.total_rows ?? 0,
      consented_rows: entry.consented_rows ?? 0,
      skipped_rows: entry.skipped_rows ?? 0,
      actor_id: user.id,
      actor_email: user.email ?? null,
      details: (entry.details ?? null) as never,
    };
    await supabase.from("consent_pack_audit").insert(payload);
  } catch (e) {
    console.error("consent audit write failed", e);
  }
};

export interface ConsentAuditRow {
  id: string;
  event_type: string;
  cohort: string | null;
  scope: string | null;
  reference: string | null;
  total_rows: number;
  consented_rows: number;
  skipped_rows: number;
  actor_email: string | null;
  created_at: string;
  details: Record<string, unknown> | null;
}

export const fetchConsentAudit = async (limit = 200): Promise<ConsentAuditRow[]> => {
  const { data, error } = await supabase
    .from("consent_pack_audit")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) {
    console.error("Failed to load consent activity", error);
    return [];
  }
  return (data as unknown as ConsentAuditRow[]) || [];
};

export const AUDIT_EVENT_LABELS: Record<string, string> = {
  roster_imported: "Roster imported",
  pack_generated: "Consent pack generated",
  sheet_generated: "Signing sheet generated",
  batch_pending_saved: "List saved — awaiting signatures",
  register_downloaded: "Unsigned register downloaded",
  signatures_recorded: "Signed register recorded",
  verification_viewed: "Verification page viewed",
  portal_reset: "Portal reset",
};
