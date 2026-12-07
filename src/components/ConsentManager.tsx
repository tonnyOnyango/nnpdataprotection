import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";
import {
  Loader2,
  Plus,
  Eye,
  XCircle,
  Calendar,
  ExternalLink,
  Copy,
  Search,
  Upload,
  FileDown,
  FileSpreadsheet,
  Printer,
  QrCode,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { exportConsentsToCSV, exportConsentsToPDF } from "@/lib/exportUtils";
import { z } from "zod";
import { PrintableConsentDialog } from "@/components/PrintableConsentDialog";
import type { ConsentTemplate } from "@/lib/consentFormPdf";
import { downloadConsentReceiptPdf } from "@/lib/consentReceiptPdf";
import { BulkTraineeImportDialog } from "@/components/BulkTraineeImportDialog";
import { EventQrDialog } from "@/components/EventQrDialog";
import { ConsentActivityLog } from "@/components/ConsentActivityLog";
import { PendingBatchesCard } from "@/components/PendingBatchesCard";
import { CONSENT_METHODS, DEPARTMENTS, consentMethodLabel } from "@/lib/departments";
import { downloadCsv } from "@/lib/rosterImport";
import { downloadAttendanceSheetPdf } from "@/lib/attendanceSheetPdf";
import { hasGuardianEvidence } from "@/lib/minorConsent";

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const ALLOWED_UPLOAD_TYPES = ["application/pdf", "image/png", "image/jpeg", "image/webp"];

const uploadSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name is required").max(200),
    id_number: z.string().trim().max(50).optional().or(z.literal("")),
    email: z.union([z.literal(""), z.string().trim().email("Invalid email")]).optional(),
    phone: z.string().trim().max(30).optional().or(z.literal("")),
    subject_role: z.enum(["staff", "trainer", "attendee", "student", "visitor", "other"]),
    department: z.string().trim().max(200).optional().or(z.literal("")),
    purposes: z.array(z.string().min(1)).min(1, "At least one purpose is required").max(20),
    event_id: z.string().uuid().optional().or(z.literal("")),
    notes: z.string().trim().max(2000).optional().or(z.literal("")),
    granted_at: z
      .string()
      .min(1, "Date consent was granted is required")
      .refine((v) => !isNaN(new Date(v).getTime()), "Invalid date")
      .refine((v) => new Date(v).getTime() <= Date.now() + 60_000, "Granted date cannot be in the future"),
    signature_status: z.enum(["signed", "unsigned"], {
      errorMap: () => ({ message: "Confirm whether the form is signed" }),
    }),
    initial_status: z.enum(["active", "withdrawn"]),
    withdrawal_reason: z.string().trim().max(1000).optional().or(z.literal("")),
    is_minor: z.boolean(),
    guardian_full_name: z.string().trim().max(200).optional().or(z.literal("")),
    guardian_relationship: z.string().trim().max(100).optional().or(z.literal("")),
    guardian_evidence_confirmed: z.boolean(),
  })
  .refine((d) => d.signature_status === "signed", {
    message: "Only signed forms may be recorded as valid consent. Capture a signature first.",
    path: ["signature_status"],
  })
  .refine(
    (d) => d.initial_status !== "withdrawn" || (d.withdrawal_reason && d.withdrawal_reason.trim().length >= 5),
    {
      message: "A withdrawal reason (min 5 chars) is required when status is Withdrawn",
      path: ["withdrawal_reason"],
    },
  )
  .refine(
    (d) => !d.is_minor || hasGuardianEvidence({
      guardianName: d.guardian_full_name,
      guardianRelationship: d.guardian_relationship,
      guardianSigned: d.guardian_evidence_confirmed,
    }),
    {
      message: "Guardian name, relationship, and signed evidence confirmation are required for an under-18 record",
      path: ["guardian_evidence_confirmed"],
    },
  );

interface ConsentRecord {
  id: string;
  full_name: string;
  email: string | null;
  subject_role: string;
  department: string | null;
  purposes: string[];
  status: string;
  granted_at: string;
  expires_at: string | null;
  withdrawn_at: string | null;
  signature_path: string | null;
  scanned_form_path: string | null;
  language: string;
  event_id: string | null;
  capture_method: string;
  withdrawal_reason: string | null;
  withdrawn_purposes?: string[] | null;
  active_purposes?: string[] | null;
  id_number?: string | null;
  course?: string | null;
  consent_method?: string | null;
  consented?: boolean | null;
  evidence_path?: string | null;
  is_minor?: boolean;
  guardian_full_name?: string | null;
  guardian_relationship?: string | null;
  guardian_signature_path?: string | null;
}

interface TrainingEvent {
  id: string;
  name: string;
  event_date: string;
  is_open: boolean;
  location: string | null;
}

const ConsentManager = () => {
  const [records, setRecords] = useState<ConsentRecord[]>([]);
  const [events, setEvents] = useState<TrainingEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [eventFilter, setEventFilter] = useState<string>("all");
  const [departmentFilter, setDepartmentFilter] = useState<string>("all");
  const [bulkDialog, setBulkDialog] = useState(false);

  const [selected, setSelected] = useState<ConsentRecord | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [guardianSignatureUrl, setGuardianSignatureUrl] = useState<string | null>(null);
  const [withdrawDialog, setWithdrawDialog] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");
  const [withdrawPurposes, setWithdrawPurposes] = useState<string[]>([]);

  const [eventDialog, setEventDialog] = useState(false);
  const [newEvent, setNewEvent] = useState({
    name: "",
    description: "",
    event_date: "",
    location: "",
    organizer: "",
    language: "en",
  });

  const [uploadDialog, setUploadDialog] = useState(false);
  const [uploadForm, setUploadForm] = useState({
    full_name: "",
    id_number: "",
    email: "",
    phone: "",
    subject_role: "attendee",
    department: "",
    purposes: "",
    event_id: "",
    notes: "",
    file: null as File | null,
    granted_at: new Date().toISOString().slice(0, 10),
    signature_status: "" as "" | "signed" | "unsigned",
    initial_status: "active" as "active" | "withdrawn",
    withdrawal_reason: "",
    is_minor: false,
    guardian_full_name: "",
    guardian_relationship: "",
    guardian_evidence_confirmed: false,
  });
  const [uploading, setUploading] = useState(false);
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});

  const [printDialog, setPrintDialog] = useState(false);
  const [printDefaults, setPrintDefaults] = useState<{
    eventId?: string | null;
    template?: ConsentTemplate;
  }>({});

  const [qrEvent, setQrEvent] = useState<TrainingEvent | null>(null);
  const [pendingRefresh, setPendingRefresh] = useState(0);

  const openPrintDialog = (eventId?: string | null, template?: ConsentTemplate) => {
    setPrintDefaults({ eventId, template });
    setPrintDialog(true);
  };

  const load = async () => {
    setLoading(true);
    const [{ data: cr }, { data: ev }] = await Promise.all([
      supabase.from("consent_records").select("*").order("created_at", { ascending: false }),
      supabase.from("training_events").select("*").order("event_date", { ascending: false }),
    ]);
    setRecords((cr as ConsentRecord[]) || []);
    setEvents((ev as TrainingEvent[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const openDetail = async (r: ConsentRecord) => {
    setSelected(r);
    setSignatureUrl(null);
    setGuardianSignatureUrl(null);
    const path = r.signature_path || r.scanned_form_path;
    if (path) {
      const { data } = await supabase.storage
        .from("consent-records")
        .createSignedUrl(path, 600);
      setSignatureUrl(data?.signedUrl || null);
    }
    if (r.guardian_signature_path && r.guardian_signature_path !== path) {
      const { data } = await supabase.storage
        .from("consent-records")
        .createSignedUrl(r.guardian_signature_path, 600);
      setGuardianSignatureUrl(data?.signedUrl || null);
    }
  };

  const handleWithdraw = async () => {
    if (!selected) return;
    const already = new Set(selected.withdrawn_purposes || []);
    const toWithdraw = withdrawPurposes.filter((p) => !already.has(p));
    if (toWithdraw.length === 0) {
      toast.error("Select at least one purpose to withdraw");
      return;
    }
    const merged = Array.from(new Set([...(selected.withdrawn_purposes || []), ...toWithdraw]));
    const remaining = (selected.purposes || []).filter((p) => !merged.includes(p));
    const fullyWithdrawn = remaining.length === 0;
    const reason = withdrawReason.trim() || "Withdrawn by admin";
    const { error } = await supabase
      .from("consent_records")
      .update({
        withdrawn_purposes: merged,
        withdrawal_reason: reason,
        ...(fullyWithdrawn
          ? { status: "withdrawn", withdrawn_at: new Date().toISOString() }
          : {}),
      })
      .eq("id", selected.id);
    if (error) {
      toast.error("Failed to record withdrawal");
      return;
    }
    toast.success(
      fullyWithdrawn
        ? "All purposes withdrawn — consent marked withdrawn"
        : `Withdrew ${toWithdraw.length} purpose(s); ${remaining.length} remain active`,
    );
    setWithdrawDialog(false);
    setWithdrawReason("");
    setWithdrawPurposes([]);
    setSelected(null);
    load();
  };

  const createEvent = async () => {
    if (!newEvent.name || !newEvent.event_date) {
      toast.error("Name and date are required");
      return;
    }
    const { error } = await supabase.from("training_events").insert({
      name: newEvent.name,
      description: newEvent.description || null,
      event_date: newEvent.event_date,
      location: newEvent.location || null,
      organizer: newEvent.organizer || null,
      language: newEvent.language,
    });
    if (error) {
      toast.error("Failed to create event");
      return;
    }
    toast.success("Training event created");
    setEventDialog(false);
    setNewEvent({
      name: "",
      description: "",
      event_date: "",
      location: "",
      organizer: "",
      language: "en",
    });
    load();
  };

  const copyLink = (eventId?: string) => {
    const url = eventId
      ? `${window.location.origin}/consent/sign?event=${eventId}`
      : `${window.location.origin}/consent/sign`;
    navigator.clipboard.writeText(url);
    toast.success("Link copied to clipboard");
  };

  const handleManualUpload = async () => {
    setUploadErrors({});
    if (!uploadForm.file) {
      setUploadErrors({ file: "Scanned form is required" });
      toast.error("Scanned form is required");
      return;
    }
    if (!ALLOWED_UPLOAD_TYPES.includes(uploadForm.file.type)) {
      setUploadErrors({ file: "File must be a PDF or image (PNG/JPEG/WEBP)" });
      toast.error("Invalid file type");
      return;
    }
    if (uploadForm.file.size > MAX_UPLOAD_BYTES) {
      setUploadErrors({ file: "File exceeds 10 MB limit" });
      toast.error("File too large (max 10 MB)");
      return;
    }
    const purposes = uploadForm.purposes
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const parsed = uploadSchema.safeParse({
      full_name: uploadForm.full_name,
      id_number: uploadForm.id_number,
      email: uploadForm.email,
      phone: uploadForm.phone,
      subject_role: uploadForm.subject_role,
      department: uploadForm.department,
      purposes,
      event_id: uploadForm.event_id,
      notes: uploadForm.notes,
      granted_at: uploadForm.granted_at,
      signature_status: uploadForm.signature_status || undefined,
      initial_status: uploadForm.initial_status,
      withdrawal_reason: uploadForm.withdrawal_reason,
      is_minor: uploadForm.is_minor,
      guardian_full_name: uploadForm.guardian_full_name,
      guardian_relationship: uploadForm.guardian_relationship,
      guardian_evidence_confirmed: uploadForm.guardian_evidence_confirmed,
    });
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path.join(".") || "form";
        if (!errs[key]) errs[key] = issue.message;
      }
      setUploadErrors(errs);
      toast.error(parsed.error.issues[0]?.message || "Please fix the highlighted fields");
      return;
    }
    const data = parsed.data;
    setUploading(true);
    try {
      const ext = uploadForm.file.type === "application/pdf"
        ? "pdf"
        : uploadForm.file.type === "image/png" ? "png"
        : uploadForm.file.type === "image/webp" ? "webp" : "jpg";
      const path = `scanned/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage
        .from("consent-records")
        .upload(path, uploadForm.file, { contentType: uploadForm.file.type });
      if (upErr) throw upErr;

      const { data: result, error: saveError } = await supabase.functions.invoke("bulk-import-consent", {
        body: {
          action: "manual_record",
          record: {
            full_name: data.full_name,
            id_number: data.id_number || null,
            email: data.email || null,
            phone: data.phone || null,
            subject_role: data.subject_role,
            department: data.department || null,
            purposes: data.purposes,
            event_id: data.event_id || null,
            notes: data.notes || null,
            granted_at: data.granted_at,
            signature_status: data.signature_status,
            initial_status: data.initial_status,
            withdrawal_reason: data.withdrawal_reason || null,
            evidence_path: path,
            is_minor: data.is_minor,
            guardian_full_name: data.guardian_full_name || "",
            guardian_relationship: data.guardian_relationship || "",
            guardian_evidence_confirmed: data.guardian_evidence_confirmed,
          },
        },
      });
      if (saveError || (result as { error?: string } | null)?.error) {
        throw new Error((result as { error?: string } | null)?.error || saveError?.message || "Could not save this signed consent record");
      }

      toast.success("Manual consent uploaded");
      setUploadDialog(false);
      setUploadForm({
        full_name: "", id_number: "", email: "", phone: "",
        subject_role: "attendee", department: "", purposes: "",
        event_id: "", notes: "", file: null,
        granted_at: new Date().toISOString().slice(0, 10),
        signature_status: "",
        initial_status: "active",
        withdrawal_reason: "",
        is_minor: false,
        guardian_full_name: "",
        guardian_relationship: "",
        guardian_evidence_confirmed: false,
      });
      setUploadErrors({});
      load();
    } catch (e: any) {
      toast.error(e.message || "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const filtered = records.filter((r) => {
    const q = search.toLowerCase();
    if (q && !r.full_name.toLowerCase().includes(q) && !(r.email || "").toLowerCase().includes(q))
      return false;
    if (roleFilter !== "all" && r.subject_role !== roleFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (eventFilter !== "all" && r.event_id !== eventFilter) return false;
    if (departmentFilter !== "all" && (r.department || "") !== departmentFilter) return false;
    return true;
  });

  const stats = {
    total: records.length,
    active: records.filter((r) => r.status === "active").length,
    withdrawn: records.filter((r) => r.status === "withdrawn").length,
    events: events.length,
  };

  const exportDepartmentList = () => {
    const dept = departmentFilter === "all" ? "All departments" : departmentFilter;
    if (filtered.length === 0) {
      toast.error("No records match the current filters");
      return;
    }
    downloadCsv(
      `consent-signing-list-${dept.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.csv`,
      ["Full name", "Admission number", "Course", "Department", "Consent", "Consent date", "Consent method", "Evidence reference"],
      filtered.map((r) => [
        r.full_name,
        r.id_number || "",
        r.course || "",
        r.department || "",
        r.consented === false || r.status === "withdrawn" ? "No" : "Yes",
        r.granted_at ? format(new Date(r.granted_at), "yyyy-MM-dd") : "",
        consentMethodLabel(r.consent_method || r.capture_method),
        r.evidence_path || r.scanned_form_path || "",
      ]),
    );
    toast.success("Department signing list exported");
  };

  const printDepartmentSheet = async () => {
    try {
      await downloadAttendanceSheetPdf({
        department: departmentFilter === "all" ? "" : departmentFilter,
        rows: filtered.map((r) => ({
          full_name: r.full_name,
          id_number: r.id_number || "",
          course: r.course || "",
        })),
        blankRows: 25,
      });
      toast.success("Signing sheet generated");
    } catch (e: any) {
      toast.error(e.message || "Could not generate the signing sheet");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total Consents</div>
            <div className="text-2xl font-semibold">{stats.total}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Active</div>
            <div className="text-2xl font-semibold text-green-600">{stats.active}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Withdrawn</div>
            <div className="text-2xl font-semibold">{stats.withdrawn}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Training Events</div>
            <div className="text-2xl font-semibold">{stats.events}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>Training Events</CardTitle>
            <CardDescription>
              Generate signing links to share at trainings (QR or URL)
            </CardDescription>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => copyLink()} className="gap-1">
              <Copy className="h-4 w-4" />
              General link
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="gap-1"
              onClick={() => openPrintDialog(null, "trainee")}
            >
              <Printer className="h-4 w-4" />
              Generate form (PDF)
            </Button>
            <Dialog open={eventDialog} onOpenChange={setEventDialog}>
              <DialogTrigger asChild>
                <Button size="sm" className="gap-1">
                  <Plus className="h-4 w-4" />
                  New event
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>New training event</DialogTitle>
                </DialogHeader>
                <div className="space-y-3">
                  <div>
                    <Label>Name *</Label>
                    <Input
                      value={newEvent.name}
                      onChange={(e) => setNewEvent({ ...newEvent, name: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Date *</Label>
                      <Input
                        type="date"
                        value={newEvent.event_date}
                        onChange={(e) => setNewEvent({ ...newEvent, event_date: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>Default language</Label>
                      <Select
                        value={newEvent.language}
                        onValueChange={(v) => setNewEvent({ ...newEvent, language: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="sw">Swahili</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div>
                    <Label>Location</Label>
                    <Input
                      value={newEvent.location}
                      onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Organizer</Label>
                    <Input
                      value={newEvent.organizer}
                      onChange={(e) => setNewEvent({ ...newEvent, organizer: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label>Description</Label>
                    <Textarea
                      value={newEvent.description}
                      onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button onClick={createEvent}>Create</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No events yet.</p>
          ) : (
            <div className="space-y-2">
              {events.slice(0, 5).map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between rounded-md border p-3 text-sm"
                >
                  <div>
                    <div className="font-medium">{ev.name}</div>
                    <div className="text-xs text-muted-foreground">
                      <Calendar className="mr-1 inline h-3 w-3" />
                      {format(new Date(ev.event_date), "PP")}
                      {ev.location && <span> • {ev.location}</span>}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => copyLink(ev.id)}
                      className="gap-1"
                    >
                      <Copy className="h-3 w-3" /> Link
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1"
                      onClick={() => setQrEvent(ev)}
                    >
                      <QrCode className="h-3 w-3" /> QR
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      asChild
                    >
                      <a
                        href={`/consent/sign?event=${ev.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="gap-1"
                      >
                        <ExternalLink className="h-3 w-3" /> Open
                      </a>
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-1"
                      onClick={() => openPrintDialog(ev.id, "training")}
                    >
                      <Printer className="h-3 w-3" /> Print
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>Consent Records</CardTitle>
              <CardDescription>All signed consents from staff, trainers, and attendees</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" className="gap-1" onClick={() => setBulkDialog(true)}>
                <Upload className="h-4 w-4" /> Bulk import trainees
              </Button>
              <Button size="sm" variant="outline" className="gap-1" onClick={() => setUploadDialog(true)}>
                <Upload className="h-4 w-4" /> Upload scanned form
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="sm" variant="outline" className="gap-1">
                    <FileDown className="h-4 w-4" /> Export
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={async () => {
                      try { await exportConsentsToCSV(); toast.success("CSV exported"); }
                      catch (e: any) { toast.error(e.message); }
                    }}
                    className="gap-2"
                  >
                    <FileSpreadsheet className="h-4 w-4" /> CSV
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={async () => {
                      try { await exportConsentsToPDF(); toast.success("PDF exported"); }
                      catch (e: any) { toast.error(e.message); }
                    }}
                    className="gap-2"
                  >
                    <FileDown className="h-4 w-4" /> PDF
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={exportDepartmentList} className="gap-2">
                    <FileSpreadsheet className="h-4 w-4" /> Department signing list (CSV)
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={printDepartmentSheet} className="gap-2">
                    <Printer className="h-4 w-4" /> Department signing sheet (PDF)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                <SelectItem value="staff">Staff</SelectItem>
                <SelectItem value="trainer">Trainer</SelectItem>
                <SelectItem value="attendee">Attendee</SelectItem>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="visitor">Visitor</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All status</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
                <SelectItem value="expired">Expired</SelectItem>
              </SelectContent>
            </Select>
            <Select value={eventFilter} onValueChange={setEventFilter}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Event" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All events</SelectItem>
                {events.map((ev) => (
                  <SelectItem key={ev.id} value={ev.id}>
                    {ev.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={departmentFilter} onValueChange={setDepartmentFilter}>
              <SelectTrigger className="w-full sm:w-56">
                <SelectValue placeholder="Department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All departments</SelectItem>
                {DEPARTMENTS.map((d) => (
                  <SelectItem key={d} value={d}>{d}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {loading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead>Training / Event</TableHead>
                    <TableHead>Purposes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Granted</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center text-muted-foreground">
                        No consent records found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((r) => {
                      const ev = r.event_id ? events.find((e) => e.id === r.event_id) : null;
                      return (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="flex items-center gap-2 font-medium">
                            {r.full_name}
                            {r.is_minor && <Badge variant="outline">Under 18</Badge>}
                          </div>
                          {r.email && (
                            <div className="text-xs text-muted-foreground">{r.email}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{r.subject_role}</Badge>
                        </TableCell>
                        <TableCell>
                          {ev ? (
                            <div className="space-y-0.5">
                              <div className="text-xs font-medium">{ev.name}</div>
                              <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                {format(new Date(ev.event_date), "PP")}
                                {ev.location && <span>• {ev.location}</span>}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">General consent</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="text-xs">{r.purposes.length} purpose(s)</div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              r.status === "active"
                                ? "default"
                                : r.status === "withdrawn"
                                ? "destructive"
                                : "secondary"
                            }
                          >
                            {r.status}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">
                          {format(new Date(r.granted_at), "PP")}
                          {r.withdrawn_at && (
                            <div className="text-[11px] text-destructive">
                              Withdrawn {format(new Date(r.withdrawn_at), "PP")}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => openDetail(r)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                      );
                    })
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detail Dialog */}
      <Dialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Consent Record</DialogTitle>
            <DialogDescription>{selected?.full_name}</DialogDescription>
          </DialogHeader>
          {selected && (
            <div className="space-y-4">
              {(() => {
                const ev = selected.event_id ? events.find((e) => e.id === selected.event_id) : null;
                if (!ev) return null;
                return (
                  <div className="rounded-md border border-primary/30 bg-primary/5 p-3">
                    <div className="text-[11px] uppercase tracking-wide text-primary">Training / Event</div>
                    <div className="mt-1 text-sm font-semibold">{ev.name}</div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3" />
                        {format(new Date(ev.event_date), "PPP")}
                      </span>
                      {ev.location && <span>{ev.location}</span>}
                    </div>
                  </div>
                );
              })()}
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Role</div>
                  <div>{selected.subject_role}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Status</div>
                  <Badge>{selected.status}</Badge>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Email</div>
                  <div>{selected.email || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Department</div>
                  <div>{selected.department || "—"}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Granted at</div>
                  <div>{format(new Date(selected.granted_at), "PPpp")}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Language</div>
                  <div>{selected.language === "sw" ? "Swahili" : "English"}</div>
                </div>
                {selected.is_minor && (
                  <div className="col-span-2 rounded-md border p-3">
                    <div className="text-xs text-muted-foreground">Under-18 guardian evidence</div>
                    <div className="mt-1">{selected.guardian_full_name || "Guardian name not recorded"}</div>
                    <div className="text-xs text-muted-foreground">{selected.guardian_relationship || "Relationship not recorded"}</div>
                    {selected.guardian_signature_path === (selected.signature_path || selected.scanned_form_path) ? (
                      <p className="mt-2 text-xs text-muted-foreground">Guardian signature is included in the signed form scan above.</p>
                    ) : guardianSignatureUrl ? (
                      <img src={guardianSignatureUrl} alt="Guardian signature" className="mt-2 max-h-40 rounded-md border" />
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">Guardian signature evidence is unavailable.</p>
                    )}
                  </div>
                )}
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Purposes</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {selected.purposes.map((p) => {
                    const withdrawn = (selected.withdrawn_purposes || []).includes(p);
                    return (
                      <Badge
                        key={p}
                        variant={withdrawn ? "outline" : "secondary"}
                        className={`text-xs ${withdrawn ? "line-through opacity-60" : ""}`}
                        title={withdrawn ? "Withdrawn" : "Active"}
                      >
                        {p}{withdrawn ? " (withdrawn)" : ""}
                      </Badge>
                    );
                  })}
                </div>
                {(selected.withdrawn_purposes || []).length > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {(selected.active_purposes || selected.purposes.filter((p) => !(selected.withdrawn_purposes || []).includes(p))).length} still active,
                    {" "}{(selected.withdrawn_purposes || []).length} withdrawn.
                  </p>
                )}
              </div>
              {selected.withdrawn_at && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm">
                  <div className="font-medium">Withdrawn</div>
                  <div className="text-xs text-muted-foreground">
                    {format(new Date(selected.withdrawn_at), "PPpp")} —{" "}
                    {selected.withdrawal_reason}
                  </div>
                </div>
              )}
              {signatureUrl && (
                <div>
                  <div className="mb-1 text-xs text-muted-foreground">Signature / form</div>
                  <img
                    src={signatureUrl}
                    alt="signature"
                    className="max-h-48 rounded-md border bg-white"
                  />
                </div>
              )}
              {selected.status === "active" && (
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => {
                    setWithdrawPurposes([]);
                    setWithdrawReason("");
                    setWithdrawDialog(true);
                  }}
                  className="gap-1"
                >
                  <XCircle className="h-4 w-4" />
                  Withdraw purposes…
                </Button>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1"
                  onClick={async () => {
                    const ev = selected.event_id ? events.find((e) => e.id === selected.event_id) : null;
                    try {
                      await downloadConsentReceiptPdf({
                        id: selected.id,
                        full_name: selected.full_name,
                        subject_role: selected.subject_role,
                        department: selected.department,
                        language: (selected.language as "en" | "sw" | null) ?? "en",
                        status: selected.status,
                        created_at: selected.granted_at,
                        purposes: selected.purposes,
                        active_purposes: selected.active_purposes ?? null,
                        withdrawn_purposes: selected.withdrawn_purposes ?? null,
                        withdrawn_at: selected.withdrawn_at,
                        withdrawal_reason: selected.withdrawal_reason,
                        event: ev ? { name: ev.name, event_date: ev.event_date, location: ev.location } : null,
                      });
                      toast.success("Receipt downloaded");
                    } catch (e) {
                      console.error(e);
                      toast.error("Failed to generate receipt");
                    }
                  }}
                >
                  <FileDown className="h-4 w-4" />
                  Download citizen receipt
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Withdraw Dialog */}
      <Dialog open={withdrawDialog} onOpenChange={setWithdrawDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw consent purposes</DialogTitle>
            <DialogDescription>
              Tick each purpose the citizen has withdrawn. Remaining purposes stay in force and
              appear on future receipts. If every purpose is withdrawn, the whole consent record is
              marked as withdrawn.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label className="text-xs text-muted-foreground">Purposes to withdraw</Label>
              <div className="mt-2 space-y-2 rounded-md border p-3">
                {(selected?.purposes || []).map((p) => {
                  const already = (selected?.withdrawn_purposes || []).includes(p);
                  const checked = already || withdrawPurposes.includes(p);
                  return (
                    <label key={p} className="flex items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        disabled={already}
                        checked={checked}
                        onChange={(e) => {
                          setWithdrawPurposes((prev) =>
                            e.target.checked ? [...prev, p] : prev.filter((x) => x !== p),
                          );
                        }}
                      />
                      <span className={already ? "text-muted-foreground line-through" : ""}>
                        {p}
                        {already && " (already withdrawn)"}
                      </span>
                    </label>
                  );
                })}
                {(!selected?.purposes || selected.purposes.length === 0) && (
                  <p className="text-xs text-muted-foreground">
                    No specific purposes recorded — withdrawal will apply to the whole consent.
                  </p>
                )}
              </div>
            </div>
            <div>
              <Label>Reason / evidence</Label>
              <Textarea
                value={withdrawReason}
                onChange={(e) => setWithdrawReason(e.target.value)}
                placeholder="e.g. Subject requested withdrawal via email on..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleWithdraw}>
              Record withdrawal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Manual upload dialog */}
      <Dialog open={uploadDialog} onOpenChange={setUploadDialog}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Upload manually filled consent form</DialogTitle>
            <DialogDescription>
              For paper forms collected at trainings. Upload a scan/photo of the signed form.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <Label>Full name *</Label>
                <Input
                  value={uploadForm.full_name}
                  onChange={(e) => setUploadForm({ ...uploadForm, full_name: e.target.value })}
                />
              </div>
              <div>
                <Label>ID / Staff number</Label>
                <Input
                  value={uploadForm.id_number}
                  onChange={(e) => setUploadForm({ ...uploadForm, id_number: e.target.value })}
                />
              </div>
              <div>
                <Label>Role</Label>
                <Select
                  value={uploadForm.subject_role}
                  onValueChange={(v) => setUploadForm({ ...uploadForm, subject_role: v })}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">Staff</SelectItem>
                    <SelectItem value="trainer">Trainer</SelectItem>
                    <SelectItem value="attendee">Attendee</SelectItem>
                    <SelectItem value="student">Student</SelectItem>
                    <SelectItem value="visitor">Visitor</SelectItem>
                    <SelectItem value="other">Other</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Email</Label>
                <Input
                  type="email"
                  value={uploadForm.email}
                  onChange={(e) => setUploadForm({ ...uploadForm, email: e.target.value })}
                />
              </div>
              <div>
                <Label>Phone</Label>
                <Input
                  value={uploadForm.phone}
                  onChange={(e) => setUploadForm({ ...uploadForm, phone: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <Label>Department / organisation</Label>
                <Input
                  value={uploadForm.department}
                  onChange={(e) => setUploadForm({ ...uploadForm, department: e.target.value })}
                />
              </div>
              <div className="col-span-2 space-y-3 rounded-md border p-3">
                <label className="flex items-start gap-2 text-sm">
                  <Checkbox
                    checked={uploadForm.is_minor}
                    onCheckedChange={(checked) => setUploadForm({ ...uploadForm, is_minor: checked === true })}
                  />
                  <span>Under 18 — a parent or legal guardian must have signed the consent form. No birth date or guardian ID is needed.</span>
                </label>
                {uploadForm.is_minor && (
                  <div className="space-y-3 border-t pt-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <Label>Guardian full name *</Label>
                        <Input
                          value={uploadForm.guardian_full_name}
                          maxLength={200}
                          onChange={(e) => setUploadForm({ ...uploadForm, guardian_full_name: e.target.value })}
                        />
                      </div>
                      <div>
                        <Label>Relationship to trainee *</Label>
                        <Input
                          value={uploadForm.guardian_relationship}
                          maxLength={100}
                          onChange={(e) => setUploadForm({ ...uploadForm, guardian_relationship: e.target.value })}
                        />
                      </div>
                    </div>
                    <label className="flex items-start gap-2 text-sm">
                      <Checkbox
                        checked={uploadForm.guardian_evidence_confirmed}
                        onCheckedChange={(checked) => setUploadForm({ ...uploadForm, guardian_evidence_confirmed: checked === true })}
                      />
                      <span>I checked the scanned form and confirmed the guardian signed it.</span>
                    </label>
                    {uploadErrors.guardian_evidence_confirmed && (
                      <p className="text-xs text-destructive">{uploadErrors.guardian_evidence_confirmed}</p>
                    )}
                  </div>
                )}
              </div>
              <div className="col-span-2">
                <Label>Training event (optional)</Label>
                <Select
                  value={uploadForm.event_id || "none"}
                  onValueChange={(v) => setUploadForm({ ...uploadForm, event_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {events.map((ev) => (
                      <SelectItem key={ev.id} value={ev.id}>{ev.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-2">
                <Label>Purposes consented to (comma-separated codes) *</Label>
                <Input
                  value={uploadForm.purposes}
                  onChange={(e) => setUploadForm({ ...uploadForm, purposes: e.target.value })}
                  placeholder="e.g. training_attendance, photography"
                />
              </div>
              <div className="col-span-2">
                <Label>Notes</Label>
                <Textarea
                  rows={2}
                  value={uploadForm.notes}
                  onChange={(e) => setUploadForm({ ...uploadForm, notes: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <Label>Scanned form (PDF or image) *</Label>
                <Input
                  type="file"
                  accept="application/pdf,image/*"
                  onChange={(e) =>
                    setUploadForm({ ...uploadForm, file: e.target.files?.[0] || null })
                  }
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Max 10 MB. PDF, PNG, JPEG or WEBP.
                </p>
                {uploadErrors.file && (
                  <p className="mt-1 text-xs text-destructive">{uploadErrors.file}</p>
                )}
              </div>
              <div>
                <Label>Date consent granted *</Label>
                <Input
                  type="date"
                  max={new Date().toISOString().slice(0, 10)}
                  value={uploadForm.granted_at}
                  onChange={(e) => setUploadForm({ ...uploadForm, granted_at: e.target.value })}
                />
                {uploadErrors.granted_at && (
                  <p className="mt-1 text-xs text-destructive">{uploadErrors.granted_at}</p>
                )}
              </div>
              <div>
                <Label>Signature status *</Label>
                <Select
                  value={uploadForm.signature_status || undefined}
                  onValueChange={(v) =>
                    setUploadForm({ ...uploadForm, signature_status: v as "signed" | "unsigned" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Confirm signature" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="signed">Signed by data subject</SelectItem>
                    <SelectItem value="unsigned">Unsigned / incomplete</SelectItem>
                  </SelectContent>
                </Select>
                {uploadErrors.signature_status && (
                  <p className="mt-1 text-xs text-destructive">{uploadErrors.signature_status}</p>
                )}
              </div>
              <div className="col-span-2">
                <Label>Initial status *</Label>
                <Select
                  value={uploadForm.initial_status}
                  onValueChange={(v) =>
                    setUploadForm({ ...uploadForm, initial_status: v as "active" | "withdrawn" })
                  }
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="withdrawn">Already withdrawn</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {uploadForm.initial_status === "withdrawn" && (
                <div className="col-span-2">
                  <Label>Withdrawal reason *</Label>
                  <Textarea
                    rows={2}
                    value={uploadForm.withdrawal_reason}
                    onChange={(e) =>
                      setUploadForm({ ...uploadForm, withdrawal_reason: e.target.value })
                    }
                    placeholder="Explain when and why the data subject withdrew consent"
                  />
                  {uploadErrors.withdrawal_reason && (
                    <p className="mt-1 text-xs text-destructive">{uploadErrors.withdrawal_reason}</p>
                  )}
                </div>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUploadDialog(false)}>Cancel</Button>
            <Button onClick={handleManualUpload} disabled={uploading}>
              {uploading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PrintableConsentDialog
        open={printDialog}
        onOpenChange={setPrintDialog}
        events={events}
        defaultEventId={printDefaults.eventId}
        defaultTemplate={printDefaults.template}
      />
      <PendingBatchesCard refreshKey={pendingRefresh} onChanged={load} />
      <ConsentActivityLog />

      <EventQrDialog
        open={!!qrEvent}
        onOpenChange={(o) => !o && setQrEvent(null)}
        event={qrEvent}
      />

      <BulkTraineeImportDialog
        open={bulkDialog}
        onOpenChange={setBulkDialog}
        onImported={() => { load(); setPendingRefresh((n) => n + 1); }}
      />
    </div>
  );
};

export default ConsentManager;