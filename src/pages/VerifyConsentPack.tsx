import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertTriangle, CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

interface Verification {
  kind: "batch" | "event";
  reference: string;
  cohort: string;
  department?: string | null;
  course?: string | null;
  consent_date?: string;
  consent_method?: string;
  event_date?: string;
  location?: string | null;
  organizer?: string | null;
  description?: string | null;
  purposes: string[];
  participants?: number | null;
}

const RIGHTS = [
  "Be informed of the use to which your personal data is put",
  "Access your personal data held by the Polytechnic",
  "Object to the processing of all or part of your personal data",
  "Correction of false or misleading data",
  "Deletion of false or misleading data about you",
  "Withdraw any optional consent at any time, without giving a reason",
];

const VerifyConsentPack = () => {
  const { code } = useParams();
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [data, setData] = useState<Verification | null>(null);
  const [message, setMessage] = useState("");

  useEffect(() => {
    document.title = "Verify consent pack | NNP Data Protection Portal";
    const run = async () => {
      const { data: res, error } = await supabase.functions.invoke("verify-consent-pack", {
        body: { code },
      });
      if (error || !res?.verification) {
        setMessage("This verification code was not recognised. Check the QR code or contact the Data Protection Office.");
        setState("error");
        return;
      }
      setData(res.verification as Verification);
      setState("ok");
    };
    run();
  }, [code]);

  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="mb-2 text-2xl font-bold">Consent pack verification</h1>
      <p className="mb-6 text-sm text-muted-foreground">
        This page confirms that a consent pack was issued by the Polytechnic and what it covers. It never
        shows any person's name, ID number or contact details.
      </p>
      <Alert className="mb-6">
        <ShieldCheck className="h-4 w-4" />
        <AlertTitle>This is not proof that a particular person consented</AlertTitle>
        <AlertDescription>
          Each person chose their own optional purposes on the signed register. To check or withdraw your own
          consent, use "Exercise a data right" below or contact the Data Protection Office.
        </AlertDescription>
      </Alert>

      {state === "loading" && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
        </div>
      )}

      {state === "error" && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Not verified</AlertTitle>
          <AlertDescription>{message}</AlertDescription>
        </Alert>
      )}

      {state === "ok" && data && (
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <CheckCircle2 className="h-5 w-5 text-primary" /> {data.reference}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex flex-wrap gap-2">
                <Badge variant="secondary">{data.cohort}</Badge>
                {data.department && <Badge variant="outline">{data.department}</Badge>}
                {data.course && <Badge variant="outline">{data.course}</Badge>}
                {data.location && <Badge variant="outline">{data.location}</Badge>}
              </div>
              <dl className="grid gap-1 sm:grid-cols-2">
                {data.consent_date && (
                  <div><dt className="inline text-muted-foreground">Consent date: </dt><dd className="inline">{data.consent_date}</dd></div>
                )}
                {data.event_date && (
                  <div><dt className="inline text-muted-foreground">Event date: </dt><dd className="inline">{data.event_date}</dd></div>
                )}
                {data.consent_method && (
                  <div><dt className="inline text-muted-foreground">Method: </dt><dd className="inline">{data.consent_method.replace(/_/g, " ")}</dd></div>
                )}
                {typeof data.participants === "number" && (
                  <div><dt className="inline text-muted-foreground">Signatories recorded: </dt><dd className="inline">{data.participants}</dd></div>
                )}
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3"><CardTitle className="text-base">Optional purposes offered in this pack</CardTitle></CardHeader>
            <CardContent>
              <ul className="ml-5 list-disc space-y-1 text-sm text-muted-foreground">
                {data.purposes.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4" /> Your rights (Section 26, Data Protection Act 2019)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <ul className="ml-5 list-disc space-y-1 text-sm text-muted-foreground">
                {RIGHTS.map((r) => <li key={r}>{r}</li>)}
              </ul>
              <div className="flex flex-wrap gap-2">
                <Button asChild size="sm"><Link to="/dsar">Exercise a data right</Link></Button>
                <Button asChild size="sm" variant="outline"><Link to="/submit">Raise a complaint</Link></Button>
                <Button asChild size="sm" variant="ghost"><Link to="/privacy">Privacy notice</Link></Button>
              </div>
            </CardContent>
          </Card>

          <p className="text-xs text-muted-foreground">
            Data Protection Office, The Nyamira National Polytechnic — P.O Box 382-40500, Nyamira.
            Views of this page are counted anonymously; no IP address or identifier is stored.
          </p>
        </div>
      )}
    </main>
  );
};

export default VerifyConsentPack;
