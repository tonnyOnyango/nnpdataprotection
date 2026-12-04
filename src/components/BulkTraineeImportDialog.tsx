import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Download, Eye, FileSpreadsheet, Loader2, Plus, Printer, Trash2, Upload } from "lucide-react";
import { DEPARTMENTS } from "@/lib/departments";
import {
  downloadRosterErrors, downloadRosterTemplate, downloadSigningListCsv, fetchExistingIdNumbers,
  parsePastedRoster, parseRosterFile, validateRoster, type RosterRow,
} from "@/lib/rosterImport";
import type { AttendanceSheetOptions } from "@/lib/attendanceSheetPdf";
import { ConsentPackPreviewDialog } from "@/components/ConsentPackPreviewDialog";
import { logConsentAudit } from "@/lib/consentAudit";
import { COHORT_COPY, type Cohort } from "@/lib/consentPackContent";

const DEFAULT_PURPOSES = ["photos_videos"];

interface Purpose { code: string; label_en: string }
interface DpoContact { name: string; email: string; phone: string; office: string }
const EMPTY_DPO: DpoContact = { name: "", email: "", phone: "", office: "" };

const emptyRow = (defaults: { department: string; course: string; date: string; method: string }): RosterRow => ({
  full_name: "",
  id_number: "",
  course: defaults.course,
  department: defaults.department,
  consented: false,
  is_minor: false,
  consent_date: defaults.date,
  consent_method: defaults.method,
});

export const BulkTraineeImportDialog = ({
  open, onOpenChange, onImported,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onImported: () => void;
}) => {
  const today = new Date().toISOString().slice(0, 10);
  const [batchName, setBatchName] = useState("");
  const [cohort, setCohort] = useState<Cohort>("trainee");
  const [department, setDepartment] = useState<string>(DEPARTMENTS[2]);
  const [course, setCourse] = useState("");
  const [consentDate, setConsentDate] = useState(today);
  const method = "signed_register";
  const [purposes, setPurposes] = useState<string[]>(DEFAULT_PURPOSES);
  const [notes, setNotes] = useState("");
  const [allPurposes, setAllPurposes] = useState<Purpose[]>([]);
  const [dpoContact, setDpoContact] = useState<DpoContact>(EMPTY_DPO);
  const [saveDpoDefaults, setSaveDpoDefaults] = useState(false);

  const [rows, setRows] = useState<RosterRow[]>([]);
  const [pasteText, setPasteText] = useState("");
  const [saving, setSaving] = useState(false);
  const [existingIds, setExistingIds] = useState<Set<string>>(new Set());
  const [splitBy, setSplitBy] = useState<"none" | "department" | "course">("none");
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewOptions, setPreviewOptions] = useState<AttendanceSheetOptions | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const defaults = { department, course, consent_date: consentDate, consent_method: method, cohort };
  const copy = COHORT_COPY[cohort];
  const isTrainer = cohort === "trainer";

  useEffect(() => {
    if (!open) return;
    Promise.all([
      supabase.from("consent_purposes").select("code,label_en").eq("is_active", true).eq("requires_consent", true).order("display_order"),
      supabase.from("consent_pack_settings").select("dpo_name,dpo_email,dpo_phone,dpo_office").eq("setting_key", "default").maybeSingle(),
    ]).then(([purposeRes, settingsRes]) => {
      setAllPurposes((purposeRes.data as Purpose[]) || []);
      if (settingsRes.data) setDpoContact({
        name: settingsRes.data.dpo_name,
        email: settingsRes.data.dpo_email,
        phone: settingsRes.data.dpo_phone,
        office: settingsRes.data.dpo_office,
      });
    });
  }, [open]);

  const validated = useMemo(() => validateRoster(rows, cohort, existingIds), [rows, cohort, existingIds]);
  const errorRows = validated.filter((r) => r.error);
  const validRows = validated.filter((r) => !r.error);

  const purposeLabels = allPurposes.filter((p) => purposes.includes(p.code)).map((p) => p.label_en);

  const sheetOptions = (includeSummary: boolean): AttendanceSheetOptions => ({
    cohort,
    includeSummary,
    department,
    course: isTrainer ? undefined : course,
    date: consentDate,
    purposes: purposeLabels,
    dpoContact,
    splitBy,
    rows: validated.map((r) => ({
      full_name: r.full_name,
      id_number: r.id_number,
      course: r.course,
      department: r.department || department,
      is_minor: !isTrainer && r.is_minor,
    })),
  });

  const openPreview = (includeSummary: boolean) => {
    setPreviewOptions(sheetOptions(includeSummary));
    setPreviewOpen(true);
  };

  /** Flag people who already have a consent record before importing again. */
  const checkExisting = async () => {
    const ids = rows.map((r) => r.id_number).filter(Boolean);
    if (!ids.length) return;
    const found = await fetchExistingIdNumbers(ids);
    setExistingIds(found);
    if (found.size) toast.warning(`${found.size} row(s) already have a consent record`);
  };

  useEffect(() => {
    if (!rows.length) return;
    const t = setTimeout(() => { checkExisting(); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows.length, cohort]);

  const update = (i: number, patch: Partial<RosterRow>) =>
    setRows((prev) => prev.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

  const handleFile = async (file: File) => {
    try {
      const parsed = await parseRosterFile(file, defaults);
      if (!parsed.length) return toast.error("No rows found in that file");
      setRows((prev) => [...prev, ...parsed]);
      toast.success(`${parsed.length} row(s) loaded from ${file.name}`);
    } catch (e) {
      toast.error((e as Error).message || "Could not read that file");
    }
  };

  const handlePaste = () => {
    const parsed = parsePastedRoster(pasteText, defaults);
    if (!parsed.length) return toast.error("Nothing to add — paste rows first");
    setRows((prev) => [...prev, ...parsed]);
    setPasteText("");
    toast.success(`${parsed.length} row(s) added`);
  };

  const togglePurpose = (code: string, on: boolean) =>
    setPurposes((prev) => (on ? Array.from(new Set([...prev, code])) : prev.filter((p) => p !== code)));

  const reset = () => {
    setRows([]); setPasteText("");
    setBatchName(""); setCourse(""); setNotes("");
    setSaveDpoDefaults(false);
  };

  const saveDpoSettings = async () => {
    if (!saveDpoDefaults) return;
    const { data: user } = await supabase.auth.getUser();
    if (!user.user) throw new Error("Sign in again to save DPO defaults");
    const { error } = await supabase.from("consent_pack_settings").upsert({
      setting_key: "default",
      dpo_name: dpoContact.name.trim(),
      dpo_email: dpoContact.email.trim(),
      dpo_phone: dpoContact.phone.trim(),
      dpo_office: dpoContact.office.trim(),
      updated_by: user.user.id,
    }, { onConflict: "setting_key" });
    if (error) throw new Error(`Could not save DPO defaults: ${error.message}`);
  };

  /** Step 1 of the paper workflow — save the list, sign later. */
  const savePending = async () => {
    if (!batchName.trim()) return toast.error("Give this batch a name");
    if (errorRows.length) return toast.error(`Fix ${errorRows.length} row error(s) first`);
    if (!validRows.length) return toast.error("Add at least one valid row");
    if (!purposes.length) return toast.error("Select at least one processing purpose");

    setSaving(true);
    try {
      const { data, error } = await supabase.functions.invoke("bulk-import-consent", {
        body: {
          action: "save_pending",
          batch: {
            name: batchName.trim(),
            cohort,
            department,
            course: isTrainer ? "" : course,
            consent_date: consentDate,
            consent_method: method,
            purposes,
            dpo_contact: dpoContact,
            notes,
          },
          rows: validRows.map((r) => ({
            full_name: r.full_name,
            id_number: r.id_number,
            course: isTrainer ? "" : r.course,
            department: r.department || department,
            is_minor: cohort === "trainee" && r.is_minor,
          })),
        },
      });
      if (error) throw new Error(error.message);
      const res = data as { error?: unknown; batch_id: string; reference: string; saved: number };
      if (res?.error) throw new Error(JSON.stringify(res.error));
      logConsentAudit({
        event_type: "batch_pending_saved",
        cohort,
        scope: isTrainer ? department : [department, course].filter(Boolean).join(" — "),
        reference: res.reference || batchName.trim(),
        batch_id: res.batch_id,
        total_rows: res.saved,
        details: { purposes, consent_date: consentDate },
      });
      toast.success(`Saved as ${res.reference} — download the register from "Awaiting signatures"`);
       try {
         await saveDpoSettings();
       } catch (settingsError) {
         toast.warning((settingsError as Error).message || "DPO defaults were not updated; this register still has the contact details you entered");
       }
      reset();
      onImported();
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message || "Could not save this list");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) reset(); }}>
      <DialogContent className="max-w-6xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create consent register</DialogTitle>
          <DialogDescription>
            Upload or paste a list of trainees or trainers, generate a printable consent pack for
            signing. When it returns, record each signature and chosen purpose in the saved batch.
          </DialogDescription>
        </DialogHeader>

        {/* Batch defaults */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <Label>Who is this batch for? *</Label>
            <Select value={cohort} onValueChange={(v) => setCohort(v as Cohort)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="trainee">Trainees (students)</SelectItem>
                <SelectItem value="trainer">Trainers / Staff</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-2">
            <Label>Batch name *</Label>
            <Input
              value={batchName}
              onChange={(e) => setBatchName(e.target.value)}
              placeholder={isTrainer ? "e.g. Computing trainers — 2026" : "e.g. ICT Level 6 — Jan 2026 intake"}
            />
          </div>
          <div>
            <Label>Register date</Label>
            <Input type="date" max={today} value={consentDate} onChange={(e) => setConsentDate(e.target.value)} />
          </div>
          <div>
            <Label>Department</Label>
            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {DEPARTMENTS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          {!isTrainer && (
            <div>
              <Label>Course</Label>
              <Input value={course} onChange={(e) => setCourse(e.target.value)} placeholder="Diploma in ICT" />
            </div>
          )}
        </div>

        <div className="rounded-md border p-3 space-y-3">
          <Label className="text-sm">Data Protection Officer contact shown on this pack</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input value={dpoContact.name} onChange={(e) => setDpoContact((p) => ({ ...p, name: e.target.value }))} placeholder="DPO full name" />
            <Input type="email" value={dpoContact.email} onChange={(e) => setDpoContact((p) => ({ ...p, email: e.target.value }))} placeholder="DPO email" />
            <Input value={dpoContact.phone} onChange={(e) => setDpoContact((p) => ({ ...p, phone: e.target.value }))} placeholder="DPO telephone" />
            <Input value={dpoContact.office} onChange={(e) => setDpoContact((p) => ({ ...p, office: e.target.value }))} placeholder="Office or address (optional)" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={saveDpoDefaults} onCheckedChange={(v) => setSaveDpoDefaults(v === true)} />
            Save these as the defaults for future consent packs
          </label>
        </div>

        {/* Purposes */}
        <div className="rounded-md border p-3">
          <Label className="text-sm">Optional purposes offered as tick boxes *</Label>
          <p className="mt-1 text-xs text-muted-foreground">
            Essential processing ({copy.essential.map((e) => e.split(" — ")[0]).join(", ")}) is printed as a notice and needs no consent.
          </p>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {allPurposes.map((p) => (
              <label key={p.code} className="flex items-center gap-2 text-sm">
                <Checkbox
                  checked={purposes.includes(p.code)}
                  onCheckedChange={(v) => togglePurpose(p.code, v === true)}
                />
                {p.label_en}
              </label>
            ))}
          </div>
        </div>

        {/* Step 1: get the roster in */}
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border p-3 space-y-2">
            <div className="text-sm font-medium">1. Upload roster</div>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => { const f = e.target.files?.[0]; if (f) handleFile(f); e.target.value = ""; }}
            />
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" className="gap-1" onClick={() => fileRef.current?.click()}>
                <Upload className="h-4 w-4" /> Choose CSV / Excel
              </Button>
              <Button size="sm" variant="ghost" className="gap-1" onClick={() => downloadRosterTemplate(cohort)}>
                <Download className="h-4 w-4" /> Template
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Columns detected automatically: full name, {isTrainer ? "PF / staff number" : "admission number"},
               {isTrainer ? "" : " course,"} department. Signature choices are recorded after the signed sheet returns.
            </p>
          </div>
          <div className="rounded-md border p-3 space-y-2">
            <div className="text-sm font-medium">Or paste from Excel</div>
            <Textarea
              rows={3}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder={isTrainer ? "John Otieno\tPF/2019/0345" : "Jane Wanjiku\tNNP/2024/0001\tDiploma in ICT"}
            />
            <Button size="sm" variant="outline" onClick={handlePaste}>Add rows</Button>
          </div>
        </div>

        {/* Step 2: grid */}
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium">
              2. Review {isTrainer ? "trainers" : "trainees"}{" "}
              <span className="ml-2 inline-flex flex-wrap items-center gap-2 align-middle">
                <Badge variant="secondary" className="gap-1">
                  <CheckCircle2 className="h-3 w-3" /> {validRows.length} valid
                </Badge>
                 <Badge variant="outline">{validRows.length} awaiting signature</Badge>
                {errorRows.length > 0 && (
                  <Badge variant="destructive" className="gap-1">
                    <AlertTriangle className="h-3 w-3" /> {errorRows.length} need attention
                  </Badge>
                )}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="ghost" className="gap-1"
                onClick={() => setRows((p) => [...p, emptyRow({ department, course, date: consentDate, method })])}>
                <Plus className="h-4 w-4" /> Add row
              </Button>
              <Select value={splitBy} onValueChange={(v) => setSplitBy(v as typeof splitBy)}>
                <SelectTrigger className="h-8 w-[190px] text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">One combined sheet</SelectItem>
                  <SelectItem value="department">Separate sheet per department</SelectItem>
                  {!isTrainer && <SelectItem value="course">Separate sheet per course</SelectItem>}
                </SelectContent>
              </Select>
              <Button size="sm" variant="ghost" className="gap-1" onClick={() => openPreview(true)}>
                <Eye className="h-4 w-4" /> Preview consent pack
              </Button>
              <Button size="sm" variant="ghost" className="gap-1" onClick={() => openPreview(false)}>
                <Printer className="h-4 w-4" /> Preview signing sheet
              </Button>
              <Button size="sm" variant="ghost" className="gap-1"
                onClick={() => {
                  const files = downloadSigningListCsv(validated, cohort, {
                    splitBy, label: isTrainer ? department : [department, course].filter(Boolean).join(" — "),
                  });
                  toast.success(`${files} CSV file(s) downloaded`);
                }}>
                <FileSpreadsheet className="h-4 w-4" /> Signing list CSV
              </Button>
              {errorRows.length > 0 && (
                <Button size="sm" variant="ghost" className="gap-1" onClick={() => downloadRosterErrors(errorRows, cohort)}>
                  <FileSpreadsheet className="h-4 w-4" /> Error CSV
                </Button>
              )}
            </div>
          </div>

          <div className="max-h-72 overflow-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>Full name</TableHead>
                  <TableHead>{copy.idLabel}</TableHead>
                  {!isTrainer && <TableHead>Course</TableHead>}
                  {!isTrainer && <TableHead className="w-24 text-center">Under 18</TableHead>}
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {validated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isTrainer ? 4 : 6} className="text-center text-sm text-muted-foreground">
                      No {isTrainer ? "trainers" : "trainees"} yet — upload, paste, or add a row.
                    </TableCell>
                  </TableRow>
                ) : validated.map((r, i) => (
                  <TableRow key={i} className={r.error ? "bg-destructive/5" : undefined}>
                    <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                    <TableCell>
                      <Input className="h-8" value={r.full_name} onChange={(e) => update(i, { full_name: e.target.value })} />
                      {r.error && (
                        <div className="mt-1 flex items-center gap-1 text-xs text-destructive">
                          <AlertTriangle className="h-3 w-3" /> {r.error}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      <Input className="h-8" value={r.id_number} onChange={(e) => update(i, { id_number: e.target.value })} />
                    </TableCell>
                    {!isTrainer && (
                      <TableCell>
                        <Input className="h-8" value={r.course} onChange={(e) => update(i, { course: e.target.value })} />
                      </TableCell>
                    )}
                    {!isTrainer && (
                      <TableCell className="text-center">
                        <div className="flex justify-center">
                          <Checkbox
                            checked={r.is_minor}
                            aria-label={`Mark ${r.full_name || `trainee ${i + 1}`} as under 18`}
                            onCheckedChange={(checked) => update(i, { is_minor: checked === true })}
                          />
                        </div>
                      </TableCell>
                    )}
                    <TableCell>
                      <Button size="icon" variant="ghost" className="h-8 w-8"
                        onClick={() => setRows((p) => p.filter((_, idx) => idx !== i))}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        <div>
          <Label>Batch notes</Label>
          <Textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={savePending} disabled={saving || errorRows.length > 0 || !validRows.length}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save list and get register
          </Button>
        </DialogFooter>
      </DialogContent>

      {previewOptions && (
        <ConsentPackPreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          options={previewOptions}
          onDownloadCsv={() => downloadSigningListCsv(validated, cohort, {
            splitBy, label: isTrainer ? department : [department, course].filter(Boolean).join(" — "),
          })}
          onDownloaded={() => logConsentAudit({
            event_type: previewOptions.includeSummary ? "pack_generated" : "sheet_generated",
            cohort,
            scope: isTrainer ? department : [department, course].filter(Boolean).join(" — "),
            reference: batchName.trim() || undefined,
            total_rows: previewOptions.rows?.length || 0,
             consented_rows: 0,
            details: { split_by: splitBy, purposes: purposeLabels },
          })}
        />
      )}
    </Dialog>
  );
};

export default BulkTraineeImportDialog;