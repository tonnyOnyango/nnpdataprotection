import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Printer, Sparkles } from "lucide-react";
import {
  downloadConsentFormPdf,
  type ConsentLang,
  type ConsentTemplate,
} from "@/lib/consentFormPdf";

interface EventLite {
  id: string;
  name: string;
  event_date: string;
  location: string | null;
  organizer?: string | null;
  description?: string | null;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: EventLite[];
  defaultEventId?: string | null;
  defaultTemplate?: ConsentTemplate;
}

const PUBLIC_PORTAL = "https://nnpdataprotection.lovable.app";

export const PrintableConsentDialog = ({
  open,
  onOpenChange,
  events,
  defaultEventId,
  defaultTemplate,
}: Props) => {
  const [template, setTemplate] = useState<ConsentTemplate>(defaultTemplate || "trainee");
  const [language, setLanguage] = useState<ConsentLang>("en");
  const [eventId, setEventId] = useState<string>(defaultEventId || "");
  const [copies, setCopies] = useState<number>(1);
  const [forMinors, setForMinors] = useState(false);

  // Shared
  const [fullName, setFullName] = useState("");

  // Trainer fields
  const [pfNumber, setPfNumber] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("");

  // Trainee fields
  const [admissionNo, setAdmissionNo] = useState("");
  const [course, setCourse] = useState("");
  const [yearOfStudy, setYearOfStudy] = useState("");

  // Training-specific fields
  const [organisation, setOrganisation] = useState("");
  const [roleAtEvent, setRoleAtEvent] = useState("");
  const [nationalId, setNationalId] = useState("");

  // AI draft (training only)
  const [aiDraftLoading, setAiDraftLoading] = useState(false);
  const [aiIntro, setAiIntro] = useState("");
  const [aiPurposes, setAiPurposes] = useState("");
  const [aiDuration, setAiDuration] = useState("");
  const [aiApproved, setAiApproved] = useState(false);

  // Training-only custom overrides
  const [customTitle, setCustomTitle] = useState("");
  const [sponsor, setSponsor] = useState("");
  const [customWithdrawal, setCustomWithdrawal] = useState("");
  const [customSecurity, setCustomSecurity] = useState("");
  const [customContact, setCustomContact] = useState("");
  const [customSignFields, setCustomSignFields] = useState("");

  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTemplate(defaultTemplate || "trainee");
    setEventId(defaultEventId || "");
    setForMinors(false);
    setAiIntro(""); setAiPurposes(""); setAiDuration(""); setAiApproved(false);
    setCustomTitle(""); setSponsor(""); setCustomWithdrawal(""); setCustomSecurity(""); setCustomContact(""); setCustomSignFields("");
  }, [open, defaultTemplate, defaultEventId]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === eventId) || null,
    [events, eventId],
  );

  const qrUrl = useMemo(() => {
    return eventId
      ? `${PUBLIC_PORTAL}/consent/sign?event=${eventId}`
      : `${PUBLIC_PORTAL}/consent/sign`;
  }, [eventId]);

  const generateAiDraft = async () => {
    if (!selectedEvent) {
      toast.error("Pick a training event first");
      return;
    }
    setAiDraftLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("draft-consent-purposes", {
        body: {
          event_name: selectedEvent.name,
          event_date: selectedEvent.event_date,
          location: selectedEvent.location,
          organizer: selectedEvent.organizer,
          description: selectedEvent.description,
          language,
        },
      });
      if (error) throw error;
      const d = data as any;
      if (d?.error) throw new Error(d.error);
      setAiIntro(d.intro || "");
      setAiPurposes((d.purposes || []).join("\n"));
      setAiDuration(d.duration_note || "");
      setAiApproved(false);
      toast.success("AI draft ready — edit then approve");
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "AI draft failed");
    } finally {
      setAiDraftLoading(false);
    }
  };

  const handleGenerate = async () => {
    if (template === "training" && !eventId) {
      toast.error("Select a training event for a training-specific form");
      return;
    }
    setGenerating(true);
    try {
      const prefill: Record<string, string | undefined> = { full_name: fullName.trim() || undefined };
      if (template === "trainer") {
        prefill.id_number = pfNumber.trim() || undefined;
        prefill.course_or_designation = designation.trim() || undefined;
        prefill.department = department.trim() || undefined;
      } else if (template === "trainee") {
        prefill.id_number = admissionNo.trim() || undefined;
        prefill.course_or_designation = course.trim() || undefined;
        prefill.year_of_study = yearOfStudy.trim() || undefined;
      } else {
        prefill.organisation = organisation.trim() || undefined;
        prefill.role_at_event = roleAtEvent.trim() || undefined;
        prefill.id_number = nationalId.trim() || undefined;
      }

      const customPurposes = template === "training" && aiApproved && aiPurposes.trim()
        ? aiPurposes.split("\n").map((s) => s.trim()).filter(Boolean)
        : undefined;

      await downloadConsentFormPdf({
        template,
        language,
        qrUrl,
        copies,
        forMinors,
        customPurposes,
        customIntro: template === "training" && aiApproved ? (aiIntro.trim() || undefined) : undefined,
        customDurationNote: template === "training" && aiApproved ? (aiDuration.trim() || undefined) : undefined,
        customTitle: template === "training" ? (customTitle.trim() || undefined) : undefined,
        sponsor: template === "training" ? (sponsor.trim() || undefined) : undefined,
        customWithdrawal: template === "training" && customWithdrawal.trim()
          ? customWithdrawal.split("\n").map((s) => s.trim()).filter(Boolean) : undefined,
        customSecurity: template === "training" ? (customSecurity.trim() || undefined) : undefined,
        customContact: template === "training" ? (customContact.trim() || undefined) : undefined,
        customSignFields: template === "training" && customSignFields.trim()
          ? customSignFields.split("\n").map((s) => s.trim()).filter(Boolean).map((label) => ({ label }))
          : undefined,
        prefill,
        event: selectedEvent && template === "training"
          ? {
              name: selectedEvent.name,
              event_date: selectedEvent.event_date,
              location: selectedEvent.location,
              organizer: selectedEvent.organizer ?? null,
              description: selectedEvent.description ?? null,
            }
          : undefined,
      });
      toast.success("Consent form PDF generated");
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || "Failed to generate PDF");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" /> Generate Consent Form (PDF)
          </DialogTitle>
          <DialogDescription>
            Print-ready A4 form with QR to the public portal. Fields are tailored per role. DPA 2019 compliant.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={template} onValueChange={(v) => setTemplate(v as ConsentTemplate)} className="mt-2">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="trainer">Trainer / Staff</TabsTrigger>
            <TabsTrigger value="trainee">Trainee (Student)</TabsTrigger>
            <TabsTrigger value="training">Specific training</TabsTrigger>
          </TabsList>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <Label>Language</Label>
              <Select value={language} onValueChange={(v) => setLanguage(v as ConsentLang)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English</SelectItem>
                  <SelectItem value="sw">Kiswahili</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Copies (1–100)</Label>
              <Input
                type="number"
                min={1}
                max={100}
                value={copies}
                onChange={(e) => setCopies(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
              />
            </div>
          </div>

          <div className="mt-3">
            <Label>Pre-fill name (optional)</Label>
            <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={200} />
          </div>

          <TabsContent value="trainer" className="mt-4 space-y-3">
            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <strong>Retention (per DPA 2019 s.39):</strong> Permanent staff — duration of employment + 5 years post-employment. Contract / part-time trainers — duration of contract + 5 years.
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>PF Number</Label><Input value={pfNumber} onChange={(e) => setPfNumber(e.target.value)} maxLength={50} /></div>
              <div><Label>Designation</Label><Input value={designation} onChange={(e) => setDesignation(e.target.value)} maxLength={200} /></div>
              <div className="col-span-2"><Label>Department</Label><Input value={department} onChange={(e) => setDepartment(e.target.value)} maxLength={200} /></div>
            </div>
          </TabsContent>

          <TabsContent value="trainee" className="mt-4 space-y-3">
            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <strong>Retention:</strong> For the entire enrolment period + 5 years post-completion (TVETA + DPA 2019 s.39).
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Admission No.</Label><Input value={admissionNo} onChange={(e) => setAdmissionNo(e.target.value)} maxLength={50} /></div>
              <div><Label>Course</Label><Input value={course} onChange={(e) => setCourse(e.target.value)} maxLength={200} /></div>
              <div><Label>Year of Study</Label><Input value={yearOfStudy} onChange={(e) => setYearOfStudy(e.target.value)} maxLength={20} /></div>
            </div>
            <div className="flex items-center gap-2 rounded-md border p-3">
              <Checkbox id="minor-trainee" checked={forMinors} onCheckedChange={(v) => setForMinors(!!v)} />
              <Label htmlFor="minor-trainee" className="cursor-pointer text-sm">
                For a trainee under 18 — add a Parent / Guardian consent block (Children Act 2022 + DPA s.33)
              </Label>
            </div>
          </TabsContent>

          <TabsContent value="training" className="mt-4 space-y-3">
            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground">
              <strong>Retention:</strong> 5 years from event date (event-scoped only). Withdrawable at any time.
            </div>
            <div>
              <Label>Training event <span className="text-destructive">*</span></Label>
              <Select value={eventId || ""} onValueChange={(v) => setEventId(v)}>
                <SelectTrigger><SelectValue placeholder="Choose an event…" /></SelectTrigger>
                <SelectContent>
                  {events.map((e) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.name} ({new Date(e.event_date).toLocaleDateString()})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Organisation</Label><Input value={organisation} onChange={(e) => setOrganisation(e.target.value)} maxLength={200} /></div>
              <div><Label>Role at event</Label><Input value={roleAtEvent} onChange={(e) => setRoleAtEvent(e.target.value)} maxLength={100} /></div>
              <div className="col-span-2"><Label>National ID (optional)</Label><Input value={nationalId} onChange={(e) => setNationalId(e.target.value)} maxLength={50} /></div>
            </div>

            <div className="rounded-md border p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium flex items-center gap-1"><Sparkles className="h-4 w-4" /> AI draft the event-specific purposes</p>
                  <p className="text-xs text-muted-foreground">Uses the event name, date and description to draft an intro + purposes. Review and edit before approving.</p>
                </div>
                <Button type="button" size="sm" variant="outline" disabled={aiDraftLoading || !eventId} onClick={generateAiDraft}>
                  {aiDraftLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Draft with AI"}
                </Button>
              </div>
              {(aiIntro || aiPurposes || aiDuration) && (
                <>
                  <div>
                    <Label className="text-xs">Intro</Label>
                    <Textarea rows={3} value={aiIntro} onChange={(e) => { setAiIntro(e.target.value); setAiApproved(false); }} />
                  </div>
                  <div>
                    <Label className="text-xs">Purposes (one per line)</Label>
                    <Textarea rows={4} value={aiPurposes} onChange={(e) => { setAiPurposes(e.target.value); setAiApproved(false); }} />
                  </div>
                  <div>
                    <Label className="text-xs">Duration note</Label>
                    <Textarea rows={2} value={aiDuration} onChange={(e) => { setAiDuration(e.target.value); setAiApproved(false); }} />
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox id="ai-approve" checked={aiApproved} onCheckedChange={(v) => setAiApproved(!!v)} />
                    <Label htmlFor="ai-approve" className="cursor-pointer text-xs">
                      Approve & use this AI-drafted content in the PDF
                    </Label>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-md border p-3">
              <Checkbox id="minor-training" checked={forMinors} onCheckedChange={(v) => setForMinors(!!v)} />
              <Label htmlFor="minor-training" className="cursor-pointer text-sm">
                Any attendees under 18? Add Parent / Guardian consent block.
              </Label>
            </div>

            <div className="rounded-md border p-3 space-y-3">
              <p className="text-sm font-medium">Customize this training's consent form (optional)</p>
              <p className="text-xs text-muted-foreground">All fields are optional. Blank fields fall back to the default event-specific wording.</p>
              <div className="grid grid-cols-2 gap-3">
                <div className="col-span-2">
                  <Label className="text-xs">Custom form title</Label>
                  <Input value={customTitle} onChange={(e) => setCustomTitle(e.target.value)} maxLength={200}
                    placeholder="e.g. CONSENT FORM — CAPACITY BUILDING WORKSHOP, MAY 2026" />
                </div>
                <div className="col-span-2">
                  <Label className="text-xs">Sponsor / partner (optional)</Label>
                  <Input value={sponsor} onChange={(e) => setSponsor(e.target.value)} maxLength={200}
                    placeholder="e.g. Ministry of ICT · GIZ Kenya" />
                </div>
              </div>
              <div>
                <Label className="text-xs">Custom withdrawal terms (one bullet per line)</Label>
                <Textarea rows={3} value={customWithdrawal} onChange={(e) => setCustomWithdrawal(e.target.value)}
                  placeholder="Leave blank to use the default withdrawal terms." />
              </div>
              <div>
                <Label className="text-xs">Custom data-security paragraph</Label>
                <Textarea rows={3} value={customSecurity} onChange={(e) => setCustomSecurity(e.target.value)} />
              </div>
              <div>
                <Label className="text-xs">Custom contact block</Label>
                <Textarea rows={2} value={customContact} onChange={(e) => setCustomContact(e.target.value)}
                  placeholder="e.g. Training Coordinator, ICT Dept — ict@nyamirapoly.ac.ke" />
              </div>
              <div>
                <Label className="text-xs">Custom signature fields (one label per line)</Label>
                <Textarea rows={3} value={customSignFields} onChange={(e) => setCustomSignFields(e.target.value)}
                  placeholder={"Full Name\nOrganisation\nRole at event\nSignature\nDate"} />
                <p className="mt-1 text-[11px] text-muted-foreground">Leave blank to use the default set (Full Name, Organisation, Role, National ID, Signature, Date).</p>
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <p className="mt-2 text-xs text-muted-foreground break-all">QR will link to: {qrUrl}</p>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generating}>Cancel</Button>
          <Button onClick={handleGenerate} disabled={generating} className="gap-1">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            Generate PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};