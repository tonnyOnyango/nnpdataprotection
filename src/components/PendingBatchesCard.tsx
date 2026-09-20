import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { ClipboardSignature, Clock, Download, Loader2, Trash2 } from "lucide-react";
import { downloadAttendanceSheetPdf } from "@/lib/attendanceSheetPdf";
import { logConsentAudit } from "@/lib/consentAudit";
import type { Cohort } from "@/lib/consentPackContent";
import {
  daysWaiting, deletePendingBatch, fetchBatchRows, fetchPendingBatches, type PendingBatch,
} from "@/lib/pendingBatches";
import { RecordSignaturesDialog } from "@/components/RecordSignaturesDialog";

type Split = "none" | "department" | "course";

/**
 * Lists consent batches saved from an uploaded roster that are still awaiting
 * paper signatures: download the unsigned register, then record the signed one.
 */
export const PendingBatchesCard = ({ refreshKey, onChanged }: { refreshKey?: number; onChanged: () => void }) => {
  const [batches, setBatches] = useState<PendingBatch[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [splits, setSplits] = useState<Record<string, Split>>({});
  const [recordBatch, setRecordBatch] = useState<PendingBatch | null>(null);
  const [deleteBatch, setDeleteBatch] = useState<PendingBatch | null>(null);

  const load = async () => {
    setLoading(true);
    const [b, p] = await Promise.all([
      fetchPendingBatches(),
      supabase.from("consent_purposes").select("code,label_en"),
    ]);
    setBatches(b);
    setLabels(Object.fromEntries(((p.data as { code: string; label_en: string }[]) || []).map((x) => [x.code, x.label_en])));
    setLoading(false);
  };

  useEffect(() => { load(); }, [refreshKey]);

  const download = async (batch: PendingBatch) => {
    setBusy(batch.id);
    try {
      const rows = await fetchBatchRows(batch.id);
      const pending = rows.filter((r) => !r.signed);
      if (!pending.length) return toast.error("Everyone in this batch has already signed");
      const splitBy = splits[batch.id] || "none";
      await downloadAttendanceSheetPdf({
        cohort: (batch.cohort as Cohort) || "trainee",
        includeSummary: true,
        reference: batch.reference || undefined,
        verifyCode: batch.id,
        department: batch.department || undefined,
        course: batch.course || undefined,
        date: batch.consent_date,
        purposes: (batch.purposes || []).map((c) => labels[c] || c),
        dpoContact: batch.dpo_contact || undefined,
        splitBy,
        rows: pending.map((r) => ({
          full_name: r.full_name,
          id_number: r.id_number,
          course: r.course || batch.course || "",
          department: r.department || batch.department || "",
        })),
      });
      logConsentAudit({
        event_type: "register_downloaded",
        cohort: batch.cohort,
        scope: [batch.department, batch.course].filter(Boolean).join(" — "),
        reference: batch.reference || batch.name,
        batch_id: batch.id,
        total_rows: pending.length,
        details: { split_by: splitBy },
      });
      toast.success("Unsigned register downloaded — print and have it signed");
    } catch (e) {
      toast.error((e as Error).message || "Could not build the register");
    } finally {
      setBusy(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteBatch) return;
    try {
      await deletePendingBatch(deleteBatch.id);
      toast.success("Pending list deleted");
      setDeleteBatch(null);
      load();
      onChanged();
    } catch (e) {
      toast.error((e as Error).message || "Could not delete this list");
    }
  };

  if (!loading && !batches.length) return null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Clock className="h-4 w-4" /> Awaiting signatures
        </CardTitle>
        <CardDescription>
          Lists saved for paper signing. Download the register (the consent explanation prints in
          front of the signature grid), have it signed, then record it here.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : batches.map((b) => (
          <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3">
            <div className="min-w-[200px]">
              <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
                {b.name}
                {b.reference && <Badge variant="outline">{b.reference}</Badge>}
                <Badge variant="secondary">{b.cohort === "trainer" ? "Trainers" : "Trainees"}</Badge>
                {b.status === "partially_signed" && (
                  <Badge>{b.consented_rows} of {b.total_rows} signed</Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground">
                {[b.department, b.course].filter(Boolean).join(" — ") || "All departments"} ·{" "}
                {b.total_rows - b.consented_rows} awaiting · saved {daysWaiting(b.created_at)} day(s) ago
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={splits[b.id] || "none"}
                onValueChange={(v) => setSplits((p) => ({ ...p, [b.id]: v as Split }))}
              >
                <SelectTrigger className="h-8 w-[185px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">One combined register</SelectItem>
                  <SelectItem value="department">Split per department</SelectItem>
                  <SelectItem value="course">Split per course</SelectItem>
                </SelectContent>
              </Select>
              <Button size="sm" variant="outline" className="gap-1" disabled={busy === b.id} onClick={() => download(b)}>
                {busy === b.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Register
              </Button>
              <Button size="sm" className="gap-1" onClick={() => setRecordBatch(b)}>
                <ClipboardSignature className="h-4 w-4" /> Record signatures
              </Button>
              {b.consented_rows === 0 && (
                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setDeleteBatch(b)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </CardContent>

      <RecordSignaturesDialog
        batch={recordBatch}
        open={!!recordBatch}
        onOpenChange={(o) => !o && setRecordBatch(null)}
        onRecorded={() => { load(); onChanged(); }}
      />

      <AlertDialog open={!!deleteBatch} onOpenChange={(o) => !o && setDeleteBatch(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this pending list?</AlertDialogTitle>
            <AlertDialogDescription>
              "{deleteBatch?.name}" and its {deleteBatch?.total_rows} saved people will be removed.
              No consent records have been created from it yet.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  );
};
