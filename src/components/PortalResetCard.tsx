import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { AlertTriangle, Download, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const KEPT = "user accounts and roles, the ROPA register, retention policies and consent purpose settings";
const WIPED = "complaints, DSAR requests, consent records and batches, training events, breach records, feedback, activity and purge logs, and every uploaded file";

/**
 * DPO-only pre-deployment reset: archive everything to a ZIP, then clear all
 * operational (test) data while keeping configuration.
 */
export const PortalResetCard = () => {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState<"archive" | "reset" | null>(null);

  const call = async (body: Record<string, string>) => {
    const { data: { session } } = await supabase.auth.getSession();
    const res = await fetch(
      `https://fljcxdunckeualccwrwj.supabase.co/functions/v1/reset-portal`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session?.access_token ?? ""}`,
        },
        body: JSON.stringify(body),
      },
    );
    return res;
  };

  const downloadArchive = async () => {
    setBusy("archive");
    try {
      const res = await call({ action: "archive" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Archive failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `portal-archive-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      setArchived(true);
      toast.success("Archive downloaded — keep it in the DPO records");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Archive failed");
    } finally {
      setBusy(null);
    }
  };

  const doReset = async () => {
    setBusy("reset");
    try {
      const res = await call({ action: "reset", confirm });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Reset failed");
      toast.success("Portal reset — all test data cleared");
      setOpen(false);
      setConfirm("");
      setArchived(false);
      setTimeout(() => window.location.reload(), 800);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Reset failed");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="border-destructive/40">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-destructive">
          <AlertTriangle className="h-4 w-4" /> Reset portal for deployment
        </CardTitle>
        <CardDescription>
          Clears all test records so the portal can go live with a clean slate. Keeps {KEPT}.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          Removes {WIPED}. Download the archive first — the deletion cannot be undone.
        </p>
        <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setConfirm(""); setArchived(false); } }}>
          <DialogTrigger asChild>
            <Button variant="destructive" className="gap-1">
              <Trash2 className="h-4 w-4" /> Reset portal
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Reset the portal</DialogTitle>
              <DialogDescription>Two steps: archive everything, then confirm the wipe.</DialogDescription>
            </DialogHeader>

            <Alert variant="destructive">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>This permanently deletes live data</AlertTitle>
              <AlertDescription>{WIPED}.</AlertDescription>
            </Alert>

            <div className="space-y-3">
              <Button variant="outline" className="w-full gap-1" onClick={downloadArchive} disabled={busy !== null}>
                {busy === "archive" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                Step 1 — download full ZIP archive
              </Button>
              <div>
                <Label htmlFor="reset-confirm">Step 2 — type RESET to confirm</Label>
                <Input
                  id="reset-confirm"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value.toUpperCase())}
                  placeholder="RESET"
                  autoComplete="off"
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button
                variant="destructive"
                className="gap-1"
                disabled={confirm !== "RESET" || !archived || busy !== null}
                onClick={doReset}
              >
                {busy === "reset" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                Delete all operational data
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
};

export default PortalResetCard;
