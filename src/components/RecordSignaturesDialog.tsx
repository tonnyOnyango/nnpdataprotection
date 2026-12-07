import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { CheckCircle2, Loader2 } from "lucide-react";
import { logConsentAudit } from "@/lib/consentAudit";
import type { PendingBatch } from "@/lib/pendingBatches";
import { fetchBatchRows, type BatchRow } from "@/lib/pendingBatches";
import { hasGuardianEvidence } from "@/lib/minorConsent";

const MAX_EVIDENCE_BYTES = 15 * 1024 * 1024;
const ALLOWED_EVIDENCE = ["application/pdf", "image/png", "image/jpeg", "image/jpg", "image/webp"];

/**
 * Step 2 of the paper workflow: the signed register comes back from the class.
 * Tick who actually signed, attach the scan, and the portal turns those people
 * into consent records. Anyone not ticked stays pending for a later sheet.
 */
export const RecordSignaturesDialog = ({
  batch, open, onOpenChange, onRecorded,
}: {
  batch: PendingBatch | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onRecorded: () => void;
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [rows, setRows] = useState<BatchRow[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [purposeChoices, setPurposeChoices] = useState<Record<string, string[]>>({});
  const [purposeLabels, setPurposeLabels] = useState<Record<string, string>>({});
  const [guardianDetails, setGuardianDetails] = useState<Record<string, {
    guardian_full_name: string;
    guardian_relationship: string;
    guardian_signed: boolean;
  }>>({});
  const [evidence, setEvidence] = useState<File | null>(null);
  const [consentDate, setConsentDate] = useState(today);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !batch) return;
    setLoading(true);
    setSelected(new Set());
    setPurposeChoices({});
    setGuardianDetails({});
    setEvidence(null);
    setConsentDate(batch.consent_date || today);
    Promise.all([
      fetchBatchRows(batch.id),
      supabase.from("consent_purposes").select("code,label_en").in("code", batch.purposes || []),
    ])
      .then(([r, p]) => {
        const pending = r.filter((x) => !x.signed);
        setRows(pending);
        setPurposeChoices(Object.fromEntries(pending.map((x) => [x.id, x.purpose_choices || []])));
        setGuardianDetails(Object.fromEntries(pending.map((x) => [x.id, {
          guardian_full_name: "",
          guardian_relationship: "",
          guardian_signed: false,
        }])));
        setPurposeLabels(Object.fromEntries(((p.data as { code: string; label_en: string }[]) || []).map((x) => [x.code, x.label_en])));
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, batch?.id]);

  const toggle = (id: string, on: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (on) next.add(id); else next.delete(id);
      return next;
    });
  };

  const allSelected = useMemo(() => rows.length > 0 && selected.size === rows.length, [rows, selected]);
  const setAll = (on: boolean) => {
    setSelected(on ? new Set(rows.map((r) => r.id)) : new Set());
  };
  const togglePurpose = (rowId: string, code: string, on: boolean) => {
    setPurposeChoices((prev) => {
      const current = prev[rowId] || [];
      return { ...prev, [rowId]: on ? Array.from(new Set([...current, code])) : current.filter((p) => p !== code) };
    });
  };

  const submit = async () => {
    if (!batch) return;
    if (!selected.size) return toast.error("Tick the people who signed the register");
    const missing = Array.from(selected).filter((id) => !(purposeChoices[id]?.length));
    if (missing.length) return toast.error("Choose at least one consent purpose for every person marked as signed");
    const missingGuardians = rows.filter((row) => row.is_minor && selected.has(row.id))
      .filter((row) => {
        const details = guardianDetails[row.id];
        return !hasGuardianEvidence({
          guardianName: details?.guardian_full_name,
          guardianRelationship: details?.guardian_relationship,
          guardianSigned: details?.guardian_signed,
        });
      });
    if (missingGuardians.length) return toast.error("For each under-18 trainee, enter the guardian name and relationship and confirm their signature is on the scanned annex");
    if (!consentDate || Number.isNaN(new Date(consentDate).getTime()) || consentDate > today) return toast.error("Enter the date the register was signed, not a future date");
    if (!evidence) return toast.error("Attach the scanned signed register — consent needs evidence");
    if (evidence.size > MAX_EVIDENCE_BYTES) return toast.error("Evidence file must be under 15 MB");
    if (!ALLOWED_EVIDENCE.includes(evidence.type)) return toast.error("Evidence must be a PDF or image");

    setSaving(true);
    try {
      const ext = evidence.type === "application/pdf"
        ? "pdf"
        : evidence.type === "image/png" ? "png"
        : evidence.type === "image/webp" ? "webp" : "jpg";
      const path = `registers/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("consent-records")
        .upload(path, evidence, { contentType: evidence.type, upsert: false });
      if (upErr) throw new Error(`Evidence upload failed: ${upErr.message}`);

      const { data, error } = await supabase.functions.invoke("bulk-import-consent", {
        body: {
          action: "finalise",
          batch_id: batch.id,
          evidence_path: path,
          consent_date: consentDate,
          consent_method: batch.consent_method || "signed_register",
          signed_rows: Array.from(selected).map((row_id) => ({
            row_id,
            purposes: purposeChoices[row_id] || [],
            ...(guardianDetails[row_id] || {}),
          })),
        },
      });
      if (error) throw new Error(error.message);
      const res = data as { error?: unknown; recorded: number; still_pending: number };
      if (res?.error) throw new Error(JSON.stringify(res.error));

      logConsentAudit({
        event_type: "signatures_recorded",
        cohort: batch.cohort,
        scope: [batch.department, batch.course].filter(Boolean).join(" — "),
        reference: batch.reference || batch.name,
        batch_id: batch.id,
        total_rows: rows.length,
        consented_rows: res.recorded,
        skipped_rows: res.still_pending,
        details: { evidence_path: path, consent_date: consentDate },
      });

      toast.success(
        `${res.recorded} consent record(s) created${res.still_pending ? ` · ${res.still_pending} still awaiting signature` : " · batch complete"}`,
      );
      onRecorded();
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message || "Could not record the signed register");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Record signed register</DialogTitle>
          <DialogDescription>
            {batch?.name}{batch?.reference ? ` · ${batch.reference}` : ""} — tick everyone who signed the
            printed register, select only the purposes they ticked, then attach the scan. People left unticked stay on the pending list.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Date signed</Label>
            <Input type="date" max={today} value={consentDate} onChange={(e) => setConsentDate(e.target.value)} />
          </div>
          <div>
            <Label>Scanned signed register *</Label>
            <Input type="file" accept=".pdf,image/*" onChange={(e) => setEvidence(e.target.files?.[0] || null)} />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">
            Awaiting signature{" "}
            <Badge variant="secondary" className="ml-1 gap-1">
              <CheckCircle2 className="h-3 w-3" /> {selected.size} of {rows.length} ticked
            </Badge>
          </div>
          {allSelected && <Button size="sm" variant="ghost" onClick={() => setAll(false)}>Clear all</Button>}
        </div>

        <div className="max-h-80 overflow-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">Signed</TableHead>
                <TableHead>Full name</TableHead>
                <TableHead>ID / Admission no.</TableHead>
                <TableHead>Course / Department</TableHead>
                {(batch?.purposes || []).map((p, index) => <TableHead key={p} className="w-14 text-center">P{index + 1}</TableHead>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={4 + (batch?.purposes.length || 0)} className="text-center text-sm text-muted-foreground">Loading…</TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={4 + (batch?.purposes.length || 0)} className="text-center text-sm text-muted-foreground">Everyone in this batch has already signed.</TableCell></TableRow>
              ) : rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Checkbox checked={selected.has(r.id)} onCheckedChange={(v) => toggle(r.id, v === true)} />
                  </TableCell>
                  <TableCell className="space-x-2">
                    <span>{r.full_name}</span>
                    {r.is_minor && <Badge variant="outline">Under 18</Badge>}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.id_number}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">{r.course || r.department || "—"}</TableCell>
                   {(batch?.purposes || []).map((p) => (
                     <TableCell key={p} className="text-center">
                       <Checkbox
                         aria-label={`${purposeLabels[p] || p} for ${r.full_name}`}
                         checked={(purposeChoices[r.id] || []).includes(p)}
                         disabled={!selected.has(r.id)}
                         onCheckedChange={(v) => togglePurpose(r.id, p, v === true)}
                       />
                     </TableCell>
                   ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        {!!batch?.purposes.length && (
          <div className="grid gap-1 rounded-md border p-3 text-xs sm:grid-cols-2">
            {batch.purposes.map((p, index) => <div key={p}><strong>P{index + 1}</strong>: {purposeLabels[p] || p.replace(/_/g, " ")}</div>)}
          </div>
        )}

        {rows.some((row) => row.is_minor && selected.has(row.id)) && (
          <div className="space-y-3 rounded-md border p-3">
            <div className="text-sm font-medium">Guardian confirmation for under-18 trainees</div>
            {rows.filter((row) => row.is_minor && selected.has(row.id)).map((row) => {
              const details = guardianDetails[row.id] || {
                guardian_full_name: "",
                guardian_relationship: "",
                guardian_signed: false,
              };
              return (
                <div key={row.id} className="space-y-2 border-t pt-3">
                  <div className="text-sm font-medium">{row.full_name}</div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <Label htmlFor={`guardian-name-${row.id}`}>Guardian full name *</Label>
                      <Input
                        id={`guardian-name-${row.id}`}
                        value={details.guardian_full_name}
                        maxLength={200}
                        onChange={(event) => setGuardianDetails((current) => ({
                          ...current,
                          [row.id]: { ...details, guardian_full_name: event.target.value },
                        }))}
                      />
                    </div>
                    <div>
                      <Label htmlFor={`guardian-relationship-${row.id}`}>Relationship to trainee *</Label>
                      <Input
                        id={`guardian-relationship-${row.id}`}
                        value={details.guardian_relationship}
                        maxLength={100}
                        onChange={(event) => setGuardianDetails((current) => ({
                          ...current,
                          [row.id]: { ...details, guardian_relationship: event.target.value },
                        }))}
                      />
                    </div>
                  </div>
                  <label className="flex items-start gap-2 text-sm">
                    <Checkbox
                      checked={details.guardian_signed}
                      onCheckedChange={(checked) => setGuardianDetails((current) => ({
                        ...current,
                        [row.id]: { ...details, guardian_signed: checked === true },
                      }))}
                    />
                    <span>I checked the attached scan and the guardian signed this trainee’s annex.</span>
                  </label>
                </div>
              );
            })}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !rows.length}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Record {selected.size || ""} signature{selected.size === 1 ? "" : "s"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
