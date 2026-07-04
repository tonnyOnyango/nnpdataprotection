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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { Loader2, Printer } from "lucide-react";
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

interface Purpose {
  code: string;
  label_en: string;
  label_sw: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  events: EventLite[];
  defaultEventId?: string | null;
  defaultTemplate?: ConsentTemplate;
}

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
  const [fullName, setFullName] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [courseOrDesignation, setCourseOrDesignation] = useState("");
  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTemplate(defaultTemplate || "trainee");
    setEventId(defaultEventId || "");
    supabase
      .from("consent_purposes")
      .select("code,label_en,label_sw")
      .eq("is_active", true)
      .order("display_order")
      .then(({ data }) => setPurposes((data as Purpose[]) || []));
  }, [open, defaultTemplate, defaultEventId]);

  const selectedEvent = useMemo(
    () => events.find((e) => e.id === eventId) || null,
    [events, eventId],
  );

  const qrUrl = useMemo(() => {
    // Always point QR codes at the public portal so citizens don't need accounts
    // and to keep the printed material stable across preview / custom-domain builds.
    const PUBLIC_PORTAL = "https://nnpdataprotection.lovable.app";
    return eventId
      ? `${PUBLIC_PORTAL}/consent/sign?event=${eventId}`
      : `${PUBLIC_PORTAL}/consent/sign`;
  }, [eventId]);

  const handleGenerate = async () => {
    if (template === "training" && !eventId) {
      toast.error("Select a training event for a training-specific form");
      return;
    }
    setGenerating(true);
    try {
      await downloadConsentFormPdf({
        template,
        language,
        qrUrl,
        copies,
        prefill: {
          full_name: fullName.trim() || undefined,
          id_number: idNumber.trim() || undefined,
          course_or_designation: courseOrDesignation.trim() || undefined,
        },
        event: selectedEvent
          ? {
              name: selectedEvent.name,
              event_date: selectedEvent.event_date,
              location: selectedEvent.location,
              organizer: selectedEvent.organizer ?? null,
              description: selectedEvent.description ?? null,
              purposes: purposes.map((p) => (language === "sw" ? p.label_sw : p.label_en)),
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Printer className="h-5 w-5" /> Generate Consent Form (PDF)
          </DialogTitle>
          <DialogDescription>
            Produces a print-ready A4 form with a QR code to the Data Guardian portal. DPA 2019 compliant.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Template</Label>
              <Select value={template} onValueChange={(v) => setTemplate(v as ConsentTemplate)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="trainee">Trainee (general)</SelectItem>
                  <SelectItem value="staff">Staff</SelectItem>
                  <SelectItem value="training">Training-specific</SelectItem>
                </SelectContent>
              </Select>
            </div>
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
          </div>

          <div>
            <Label>
              Training event {template === "training" && <span className="text-destructive">*</span>}
            </Label>
            <Select value={eventId || "none"} onValueChange={(v) => setEventId(v === "none" ? "" : v)}>
              <SelectTrigger><SelectValue placeholder="None — general form" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="none">None — general form</SelectItem>
                {events.map((e) => (
                  <SelectItem key={e.id} value={e.id}>
                    {e.name} ({new Date(e.event_date).toLocaleDateString()})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-muted-foreground break-all">QR will link to: {qrUrl}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <Label>Pre-fill name (optional)</Label>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} maxLength={200} />
            </div>
            <div>
              <Label>
                {template === "staff" ? "PF number" : "Admission no."}
              </Label>
              <Input value={idNumber} onChange={(e) => setIdNumber(e.target.value)} maxLength={50} />
            </div>
            <div>
              <Label>{template === "staff" ? "Designation" : "Course"}</Label>
              <Input
                value={courseOrDesignation}
                onChange={(e) => setCourseOrDesignation(e.target.value)}
                maxLength={200}
              />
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
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={generating}>
            Cancel
          </Button>
          <Button onClick={handleGenerate} disabled={generating} className="gap-1">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />}
            Generate PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};