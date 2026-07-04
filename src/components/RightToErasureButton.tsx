import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Trash2, Loader2 } from "lucide-react";
import { toast } from "sonner";

interface Props {
  entity: "complaint" | "dsar";
  reference: string;
  email: string;
  onErased?: () => void;
}

export const RightToErasureButton = ({ entity, reference, email, onErased }: Props) => {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  const handleErase = async () => {
    setBusy(true);
    try {
      const { data, error } = await supabase.functions.invoke("citizen-erasure", {
        body: { entity, reference, email },
      });
      if (error) throw error;
      if ((data as any)?.success) {
        toast.success("Your record has been erased from our system.");
        setOpen(false);
        onErased?.();
      } else {
        toast.error("Erasure failed. Please contact the DPO.");
      }
    } catch (e: any) {
      toast.error(e.message || "Erasure failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2 text-destructive hover:text-destructive">
          <Trash2 className="h-4 w-4" /> Request erasure (DPA s.26)
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Erase this record permanently?</AlertDialogTitle>
          <AlertDialogDescription>
            Under the Kenya Data Protection Act 2019 (s.26) you have the right to request erasure of your
            personal data. Confirming will <strong>immediately and permanently</strong> delete this record
            and its attachments from our live system. We keep only a tamper-evident audit line (no
            personal data) to prove we complied with your request. This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={(e) => { e.preventDefault(); handleErase(); }}
            disabled={busy}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Yes, erase my record
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default RightToErasureButton;