import { supabase } from "@/integrations/supabase/client";

export interface PendingBatch {
  id: string;
  name: string;
  reference: string | null;
  cohort: string;
  status: string;
  department: string | null;
  course: string | null;
  consent_date: string;
  consent_method: string;
  purposes: string[];
  notes: string | null;
  total_rows: number;
  consented_rows: number;
  created_at: string;
  dpo_contact: DpoContact;
}

export interface DpoContact {
  name: string;
  email: string;
  phone: string;
  office: string;
}

export interface BatchRow {
  id: string;
  batch_id: string;
  full_name: string;
  id_number: string;
  course: string | null;
  department: string | null;
  signed: boolean;
  signed_at: string | null;
  purpose_choices: string[];
  is_minor: boolean;
}

/** Batches saved from an uploaded list that are still waiting for signatures. */
export const fetchPendingBatches = async (): Promise<PendingBatch[]> => {
  const { data, error } = await supabase
    .from("consent_batches")
    .select("*")
    .in("status", ["awaiting_signatures", "partially_signed"])
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Failed to load pending consent batches", error);
    return [];
  }
  return (data as unknown as PendingBatch[]) || [];
};

export const fetchBatchRows = async (batchId: string): Promise<BatchRow[]> => {
  const { data, error } = await supabase
    .from("consent_batch_rows")
    .select("*")
    .eq("batch_id", batchId)
    .order("full_name");
  if (error) {
    console.error("Failed to load batch people", error);
    return [];
  }
  return (data as unknown as BatchRow[]) || [];
};

export const deletePendingBatch = async (batchId: string) => {
  const { error } = await supabase.from("consent_batches").delete().eq("id", batchId);
  if (error) throw new Error(error.message);
};

export const daysWaiting = (iso: string) =>
  Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86400000));
