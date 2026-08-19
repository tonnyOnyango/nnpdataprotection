import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Copy, Printer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { downloadAttendanceSheetPdf } from "@/lib/attendanceSheetPdf";
import { logConsentAudit } from "@/lib/consentAudit";

export interface EventQrDialogProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  event: {
    id: string;
    name: string;
    event_date: string;
    location?: string | null;
    organizer?: string | null;
  } | null;
  purposes?: string[];
}

/**
 * Fullscreen, projectable QR for a training event. Participants scan it to
 * sign consent on the public portal — no account needed.
 */
export const EventQrDialog = ({ open, onOpenChange, event, purposes = [] }: EventQrDialogProps) => {
  const [qr, setQr] = useState("");
  const signUrl = event ? `${window.location.origin}/consent/sign?event=${event.id}` : "";

  useEffect(() => {
    if (!open || !event) return;
    QRCode.toDataURL(signUrl, { width: 900, margin: 1 }).then(setQr).catch(() => setQr(""));
  }, [open, event, signUrl]);

  if (!event) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Project this QR to participants</DialogTitle>
          <DialogDescription>
            Attendees scan to read the notice and sign consent for {event.name}. No sign-up required.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 rounded-lg border bg-card p-6 text-center">
          {qr && <img src={qr} alt={`Consent QR code for ${event.name}`} className="h-64 w-64 sm:h-80 sm:w-80" />}
          <div>
            <div className="text-lg font-semibold">{event.name}</div>
            <div className="text-sm text-muted-foreground">
              {event.event_date}{event.location ? ` • ${event.location}` : ""}
            </div>
          </div>
          <p className="max-w-md text-xs text-muted-foreground">
            <ShieldCheck className="mr-1 inline h-3 w-3" />
            Consent is voluntary and may be withdrawn at any time — Data Protection Act, 2019.
          </p>
          <code className="break-all rounded bg-muted px-2 py-1 text-xs">{signUrl}</code>
        </div>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="outline"
            className="gap-1"
            onClick={() => { navigator.clipboard.writeText(signUrl); toast.success("Link copied"); }}
          >
            <Copy className="h-4 w-4" /> Copy link
          </Button>
          <Button
            className="gap-1"
            onClick={async () => {
              await downloadAttendanceSheetPdf({
                cohort: "event",
                includeSummary: true,
                date: event.event_date,
                purposes,
                verifyCode: event.id,
                event: {
                  name: event.name,
                  event_date: event.event_date,
                  location: event.location,
                  organizer: event.organizer,
                },
              });
              logConsentAudit({
                event_type: "sheet_generated",
                cohort: "event",
                reference: event.name,
                event_id: event.id,
                details: { kind: "event_signing_sheet" },
              });
            }}
          >
            <Printer className="h-4 w-4" /> Event signing sheet
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default EventQrDialog;
