import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import SignatureCanvas from "react-signature-canvas";
import { supabase } from "@/integrations/supabase/client";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { CheckCircle2, Eraser, Loader2, Info } from "lucide-react";
import { useTranslation } from "react-i18next";

interface Purpose {
  id: string;
  code: string;
  label_en: string;
  label_sw: string;
  description_en: string | null;
  description_sw: string | null;
}

interface TrainingEvent {
  id: string;
  name: string;
  event_date: string;
  location: string | null;
}

// Fallback purposes shown if consent_purposes table is empty (guards against
// admins wiping the list — form must never render without options).
const FALLBACK_PURPOSES: Purpose[] = [
  { id: "f-photos", code: "photos_videos", label_en: "Photos & videos", label_sw: "Picha na video", description_en: "Use of your photos/videos in institutional activities.", description_sw: "Matumizi ya picha/video zako katika shughuli za taasisi." },
  { id: "f-marketing", code: "marketing", label_en: "Marketing & publications", label_sw: "Masoko na machapisho", description_en: "Publication on Polytechnic website, socials, brochures and newsletters.", description_sw: "Kuchapisha kwenye tovuti, mitandao ya kijamii, vipeperushi na majarida." },
  { id: "f-academic", code: "academic_records", label_en: "Academic records", label_sw: "Kumbukumbu za kitaaluma", description_en: "Enrolment, assessment and certification.", description_sw: "Uandikishaji, tathmini na uthibitishaji." },
  { id: "f-gov", code: "government_reporting", label_en: "Government reporting", label_sw: "Ripoti za serikali", description_en: "Submission to MoE, HELB, KUCCPS, KNEC, CDACC, TVET MIS as required by law.", description_sw: "Kuwasilisha kwa MoE, HELB, KUCCPS, KNEC, CDACC, TVET MIS kama sheria inavyoelekeza." },
  { id: "f-event", code: "event_communication", label_en: "Event communication", label_sw: "Mawasiliano ya hafla", description_en: "Follow-ups, certificates and updates about the event you attended.", description_sw: "Ufuatiliaji, vyeti na taarifa kuhusu hafla uliyohudhuria." },
];

const yearsBetween = (dobIso: string): number => {
  if (!dobIso) return NaN;
  const d = new Date(dobIso);
  if (isNaN(d.getTime())) return NaN;
  const diff = Date.now() - d.getTime();
  return diff / (365.25 * 24 * 60 * 60 * 1000);
};

const ConsentSign = () => {
  const [searchParams] = useSearchParams();
  const eventId = searchParams.get("event");
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const lang = (i18n.language?.startsWith("sw") ? "sw" : "en") as "en" | "sw";

  const [purposes, setPurposes] = useState<Purpose[]>([]);
  const [event, setEvent] = useState<TrainingEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [form, setForm] = useState({
    full_name: "",
    id_number: "",
    email: "",
    phone: "",
    subject_role: "attendee" as const,
    department: "",
    date_of_birth: "",
  });
  const [guardian, setGuardian] = useState({
    full_name: "",
    id_number: "",
    relationship: "",
  });
  const [selectedPurposes, setSelectedPurposes] = useState<string[]>([]);
  const sigRef = useRef<SignatureCanvas | null>(null);
  const guardianSigRef = useRef<SignatureCanvas | null>(null);

  useEffect(() => {
    const load = async () => {
      const { data: purps } = await supabase
        .from("consent_purposes")
        .select("*")
        .eq("is_active", true)
        .order("display_order");
      const list = (purps || []) as Purpose[];
      setPurposes(list.length > 0 ? list : FALLBACK_PURPOSES);

      if (eventId) {
        const { data: ev } = await supabase
          .from("training_events")
          .select("id,name,event_date,location")
          .eq("id", eventId)
          .eq("is_open", true)
          .maybeSingle();
        setEvent(ev);
      }
      setLoading(false);
    };
    load();
  }, [eventId]);

  const age = yearsBetween(form.date_of_birth);
  const isMinor = !isNaN(age) && age < 18;

  const togglePurpose = (code: string) => {
    setSelectedPurposes((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  const consentText = isMinor
    ? (lang === "sw"
      ? "Mimi mzazi/mlezi wa mwanafunzi aliyetajwa hapo juu ninathibitisha kuwa amesoma na kuelewa madhumuni ya usindikaji wa data yaliyochaguliwa, na ninatoa idhini kwa niaba yao kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya 2019 (s.33) na Sheria ya Watoto 2022."
      : "I, the parent or legal guardian of the person named above (who is under 18), confirm we have read and understood the processing purposes selected and I give consent on their behalf in line with the Kenya Data Protection Act 2019 (s.33) and the Children Act 2022.")
    : (lang === "sw"
      ? "Ninathibitisha kuwa nimesoma na kuelewa madhumuni ya usindikaji wa data niliyoyachagua hapo juu, na ninatoa idhini yangu kwa hiari kwa mujibu wa Sheria ya Ulinzi wa Data ya Kenya, 2019. Ninajua haki yangu ya kuondoa idhini hii wakati wowote."
      : "I confirm I have read and understood the processing purposes I have selected above, and I freely give my consent in line with the Kenya Data Protection Act, 2019. I am aware of my right to withdraw this consent at any time.");

  const handleSubmit = async () => {
    if (!form.full_name.trim()) {
      toast.error(lang === "sw" ? "Jina linahitajika" : "Full name is required");
      return;
    }
    if (selectedPurposes.length === 0) {
      toast.error(lang === "sw" ? "Chagua angalau kusudi moja" : "Select at least one purpose");
      return;
    }
    if (!sigRef.current || sigRef.current.isEmpty()) {
      toast.error(lang === "sw" ? "Saini inahitajika" : "Signature is required");
      return;
    }
    if (isMinor) {
      if (!guardian.full_name.trim() || !guardian.relationship.trim()) {
        toast.error(lang === "sw" ? "Taarifa za mzazi/mlezi zinahitajika" : "Guardian name and relationship are required");
        return;
      }
      if (!guardianSigRef.current || guardianSigRef.current.isEmpty()) {
        toast.error(lang === "sw" ? "Saini ya mzazi/mlezi inahitajika" : "Guardian signature is required");
        return;
      }
    }

    const dataUrl = sigRef.current.getCanvas().toDataURL("image/png");
    const guardianDataUrl = isMinor && guardianSigRef.current
      ? guardianSigRef.current.getCanvas().toDataURL("image/png")
      : null;

    setSubmitting(true);
    try {
      const { data, error } = await supabase.functions.invoke("submit-consent", {
        body: {
          full_name: form.full_name.trim(),
          id_number: form.id_number.trim() || null,
          email: form.email.trim() || null,
          phone: form.phone.trim() || null,
          subject_role: form.subject_role,
          department: form.department.trim() || null,
          purposes: selectedPurposes,
          language: lang,
          consent_text_version: "v1.1",
          event_id: eventId || null,
          signature_data_url: dataUrl,
          is_minor: isMinor,
          date_of_birth: form.date_of_birth || null,
          guardian_full_name: isMinor ? guardian.full_name.trim() : null,
          guardian_id_number: isMinor ? (guardian.id_number.trim() || null) : null,
          guardian_relationship: isMinor ? guardian.relationship.trim() : null,
          guardian_signature_data_url: guardianDataUrl,
        },
      });
      if (error || (data as any)?.error) {
        throw new Error((data as any)?.error || error?.message || "Failed");
      }
      setSubmitted(true);
    } catch (e: any) {
      console.error(e);
      toast.error(e.message || (lang === "sw" ? "Imeshindikana" : "Submission failed"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex flex-1 items-center justify-center p-4">
          <Card className="w-full max-w-lg text-center">
            <CardContent className="space-y-4 p-8">
              <CheckCircle2 className="mx-auto h-16 w-16 text-green-600" />
              <h2 className="text-2xl font-semibold">
                {lang === "sw" ? "Asante!" : "Thank you!"}
              </h2>
              <p className="text-muted-foreground">
                {lang === "sw"
                  ? "Idhini yako imerekodiwa. Unaweza kuomba kuondoa idhini hii wakati wowote kwa kuwasiliana na DPO."
                  : "Your consent has been recorded. You may request to withdraw it at any time by contacting our DPO."}
              </p>
              <Button onClick={() => navigate("/")}>
                {lang === "sw" ? "Rudi nyumbani" : "Return home"}
              </Button>
            </CardContent>
          </Card>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="container mx-auto max-w-2xl flex-1 px-4 py-6">
        <Card>
          <CardHeader>
            <CardTitle>
              {lang === "sw" ? "Fomu ya Idhini" : "Consent Form"}
            </CardTitle>
            <CardDescription>
              {event ? (
                <>
                  {event.name} — {new Date(event.event_date).toLocaleDateString()}
                  {event.location ? ` • ${event.location}` : ""}
                </>
              ) : lang === "sw" ? (
                "Idhini ya jumla ya usindikaji wa data"
              ) : (
                "General data processing consent"
              )}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Personal */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>{lang === "sw" ? "Jina kamili *" : "Full name *"}</Label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  maxLength={200}
                />
              </div>
              <div>
                <Label>{lang === "sw" ? "Tarehe ya kuzaliwa" : "Date of birth"}</Label>
                <Input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {lang === "sw"
                    ? "Ikiwa una chini ya miaka 18, mzazi au mlezi lazima asaini."
                    : "If you are under 18, a parent/guardian must sign."}
                </p>
              </div>
              <div>
                <Label>{lang === "sw" ? "Nambari ya kitambulisho/staff" : "ID / Staff number"}</Label>
                <Input
                  value={form.id_number}
                  onChange={(e) => setForm({ ...form, id_number: e.target.value })}
                  maxLength={50}
                />
              </div>
              <div>
                <Label>{lang === "sw" ? "Jukumu" : "Role"}</Label>
                <Select
                  value={form.subject_role}
                  onValueChange={(v: any) => setForm({ ...form, subject_role: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="staff">{lang === "sw" ? "Mfanyikazi" : "Staff"}</SelectItem>
                    <SelectItem value="trainer">{lang === "sw" ? "Mkufunzi" : "Trainer"}</SelectItem>
                    <SelectItem value="attendee">{lang === "sw" ? "Mhudhuriaji" : "Attendee"}</SelectItem>
                    <SelectItem value="student">{lang === "sw" ? "Mwanafunzi" : "Student"}</SelectItem>
                    <SelectItem value="visitor">{lang === "sw" ? "Mgeni" : "Visitor"}</SelectItem>
                    <SelectItem value="other">{lang === "sw" ? "Nyingine" : "Other"}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>
                  {lang === "sw" ? "Barua pepe (hiari)" : "Email (optional)"}
                </Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  maxLength={255}
                />
              </div>
              <div>
                <Label>{lang === "sw" ? "Simu (hiari)" : "Phone (optional)"}</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  maxLength={30}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>{lang === "sw" ? "Idara/Shirika" : "Department / Organisation"}</Label>
                <Input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  maxLength={200}
                />
              </div>
            </div>

            {/* Purposes */}
            <div>
              <Label className="text-base">
                {lang === "sw" ? "Madhumuni ya usindikaji *" : "Processing purposes *"}
              </Label>
              <p className="mb-3 mt-1 text-sm text-muted-foreground">
                {lang === "sw"
                  ? "Chagua kile unachoidhinisha. Unaweza kuondoa idhini hii baadaye."
                  : "Tick what you consent to. You may withdraw any of these later."}
              </p>
              <div className="space-y-3">
                {purposes.map((p) => {
                  const label = lang === "sw" ? p.label_sw : p.label_en;
                  const desc = lang === "sw" ? p.description_sw : p.description_en;
                  return (
                    <div key={p.id} className="flex items-start gap-3 rounded-md border p-3">
                      <Checkbox
                        id={p.code}
                        checked={selectedPurposes.includes(p.code)}
                        onCheckedChange={() => togglePurpose(p.code)}
                      />
                      <div className="flex-1">
                        <Label htmlFor={p.code} className="cursor-pointer font-medium">
                          {label}
                        </Label>
                        {desc && <p className="mt-1 text-xs text-muted-foreground">{desc}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Minors block */}
            {isMinor && (
              <div className="space-y-4 rounded-md border-2 border-primary/40 bg-primary/5 p-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertDescription>
                    {lang === "sw"
                      ? "Mwanafunzi ni chini ya miaka 18. Mzazi au mlezi lazima ajaze na kusaini sehemu hii (Sheria ya Ulinzi wa Data 2019, kifungu 33; Sheria ya Watoto 2022)."
                      : "This signer is under 18. A parent or legal guardian must complete and sign this section (Kenya DPA 2019 s.33; Children Act 2022)."}
                  </AlertDescription>
                </Alert>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <Label>{lang === "sw" ? "Jina la mzazi/mlezi *" : "Parent / Guardian full name *"}</Label>
                    <Input value={guardian.full_name} onChange={(e) => setGuardian({ ...guardian, full_name: e.target.value })} maxLength={200} />
                  </div>
                  <div>
                    <Label>{lang === "sw" ? "Kitambulisho cha mzazi/mlezi" : "Guardian ID / Passport"}</Label>
                    <Input value={guardian.id_number} onChange={(e) => setGuardian({ ...guardian, id_number: e.target.value })} maxLength={50} />
                  </div>
                  <div>
                    <Label>{lang === "sw" ? "Uhusiano *" : "Relationship *"}</Label>
                    <Input placeholder={lang === "sw" ? "Mzazi / Mlezi" : "Parent / Legal guardian"} value={guardian.relationship} onChange={(e) => setGuardian({ ...guardian, relationship: e.target.value })} maxLength={100} />
                  </div>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <Label>{lang === "sw" ? "Saini ya mzazi/mlezi *" : "Guardian signature *"}</Label>
                    <Button type="button" variant="ghost" size="sm" onClick={() => guardianSigRef.current?.clear()} className="gap-1">
                      <Eraser className="h-4 w-4" />
                      {lang === "sw" ? "Futa" : "Clear"}
                    </Button>
                  </div>
                  <div className="rounded-md border bg-background">
                    <SignatureCanvas ref={guardianSigRef} penColor="black" canvasProps={{ className: "w-full h-40 rounded-md" }} />
                  </div>
                </div>
              </div>
            )}

            {/* Consent text */}
            <div className="rounded-md bg-muted p-4 text-sm">{consentText}</div>

            {/* Signature */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <Label>{isMinor
                  ? (lang === "sw" ? "Saini ya mwanafunzi (chini ya 18) *" : "Signer's signature (under 18) *")
                  : (lang === "sw" ? "Saini hapa *" : "Sign here *")}</Label>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => sigRef.current?.clear()}
                  className="gap-1"
                >
                  <Eraser className="h-4 w-4" />
                  {lang === "sw" ? "Futa" : "Clear"}
                </Button>
              </div>
              <div className="rounded-md border bg-background">
                <SignatureCanvas
                  ref={sigRef}
                  penColor="black"
                  canvasProps={{ className: "w-full h-40 rounded-md" }}
                />
              </div>
            </div>

            <Button onClick={handleSubmit} disabled={submitting} className="w-full" size="lg">
              {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {lang === "sw" ? "Wasilisha Idhini" : "Submit Consent"}
            </Button>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default ConsentSign;