import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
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
import { format, differenceInDays } from "date-fns";
import { Loader2, Plus, Pencil, AlertTriangle, ClipboardCheck, FileDown } from "lucide-react";
import { exportROPASummaryToPDF } from "@/lib/exportUtils";

interface ROPA {
  id: string;
  activity_name: string;
  description: string;
  department: string | null;
  data_subject_categories: string[];
  data_categories: string[];
  purpose: string;
  legal_basis: string;
  recipients: string[];
  cross_border_transfer: boolean;
  retention_period: string;
  security_measures: string;
  dpia_required: boolean;
  owner: string | null;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  review_notes?: string | null;
  review_year?: number | null;
}

const empty: Partial<ROPA> = {
  activity_name: "",
  description: "",
  department: "",
  data_subject_categories: [],
  data_categories: [],
  purpose: "",
  legal_basis: "consent",
  recipients: [],
  cross_border_transfer: false,
  retention_period: "",
  security_measures: "",
  dpia_required: false,
  owner: "",
};

const ROPAManager = () => {
  const [entries, setEntries] = useState<ROPA[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<ROPA> | null>(null);
  const [open, setOpen] = useState(false);
  const [reviewing, setReviewing] = useState<ROPA | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("ropa_entries")
      .select("*")
      .eq("is_active", true)
      .order("activity_name");
    setEntries((data as ROPA[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const reviewStatus = (entry: ROPA): "current" | "due_soon" | "overdue" => {
    if (!entry.next_review_at) return "due_soon";
    const days = differenceInDays(new Date(entry.next_review_at), new Date());
    if (days < 0) return "overdue";
    if (days < 30) return "due_soon";
    return "current";
  };

  const save = async () => {
    if (!editing) return;
    const payload: any = {
      activity_name: editing.activity_name,
      description: editing.description,
      department: editing.department || null,
      data_subject_categories: editing.data_subject_categories || [],
      data_categories: editing.data_categories || [],
      purpose: editing.purpose,
      legal_basis: editing.legal_basis,
      recipients: editing.recipients || [],
      cross_border_transfer: editing.cross_border_transfer || false,
      retention_period: editing.retention_period,
      security_measures: editing.security_measures,
      dpia_required: editing.dpia_required || false,
      owner: editing.owner || null,
    };
    if (!payload.activity_name || !payload.description || !payload.purpose) {
      toast.error("Activity, description, and purpose are required");
      return;
    }
    const { error } = editing.id
      ? await supabase.from("ropa_entries").update(payload).eq("id", editing.id)
      : await supabase.from("ropa_entries").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("ROPA entry saved");
    setOpen(false);
    setEditing(null);
    load();
  };

  const submitReview = async () => {
    if (!reviewing) return;
    const now = new Date().toISOString();
    const next = new Date();
    next.setFullYear(next.getFullYear() + 1);
    const { error } = await supabase
      .from("ropa_entries")
      .update({
        last_reviewed_at: now,
        next_review_at: next.toISOString(),
        review_notes: reviewNotes.trim() || null,
        review_year: new Date().getFullYear(),
      })
      .eq("id", reviewing.id);
    if (error) {
      toast.error("Failed to update");
      return;
    }
    toast.success("Marked as reviewed");
    setReviewing(null);
    setReviewNotes("");
    load();
  };

  const arrayInput = (
    label: string,
    key: keyof ROPA,
    placeholder = "Comma-separated"
  ) => (
    <div>
      <Label>{label}</Label>
      <Input
        value={(editing?.[key] as string[] | undefined)?.join(", ") || ""}
        onChange={(e) =>
          setEditing((prev) => ({
            ...prev,
            [key]: e.target.value
              .split(",")
              .map((s) => s.trim())
              .filter(Boolean),
          }))
        }
        placeholder={placeholder}
      />
    </div>
  );

  const overdue = entries.filter((e) => reviewStatus(e) === "overdue").length;
  const dueSoon = entries.filter((e) => reviewStatus(e) === "due_soon").length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total ROPA Entries</div>
            <div className="text-2xl font-semibold">{entries.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Due for review</div>
            <div className="text-2xl font-semibold text-amber-600">{dueSoon}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Overdue</div>
            <div className="text-2xl font-semibold text-destructive">{overdue}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Records of Processing Activities</CardTitle>
            <CardDescription>Required under Section 28 of the Kenya DPA 2019</CardDescription>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              className="gap-1"
              onClick={async () => {
                try {
                  await exportROPASummaryToPDF();
                  toast.success("Summary exported");
                } catch (e: any) {
                  toast.error(e.message);
                }
              }}
            >
              <FileDown className="h-4 w-4" /> Annual review summary
            </Button>
          <Dialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) setEditing(null);
            }}
          >
            <DialogTrigger asChild>
              <Button
                size="sm"
                onClick={() => setEditing({ ...empty })}
                className="gap-1"
              >
                <Plus className="h-4 w-4" /> New entry
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing?.id ? "Edit" : "New"} ROPA entry</DialogTitle>
              </DialogHeader>
              {editing && (
                <div className="space-y-3">
                  <div>
                    <Label>Activity name *</Label>
                    <Input
                      value={editing.activity_name || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, activity_name: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>Description *</Label>
                    <Textarea
                      value={editing.description || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, description: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Department / unit</Label>
                      <Input
                        value={editing.department || ""}
                        onChange={(e) =>
                          setEditing({ ...editing, department: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label>Owner</Label>
                      <Input
                        value={editing.owner || ""}
                        onChange={(e) =>
                          setEditing({ ...editing, owner: e.target.value })
                        }
                      />
                    </div>
                  </div>
                  {arrayInput("Categories of data subjects", "data_subject_categories")}
                  {arrayInput("Categories of personal data", "data_categories")}
                  <div>
                    <Label>Purpose *</Label>
                    <Textarea
                      value={editing.purpose || ""}
                      onChange={(e) => setEditing({ ...editing, purpose: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Legal basis</Label>
                      <Select
                        value={editing.legal_basis || "consent"}
                        onValueChange={(v) => setEditing({ ...editing, legal_basis: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="consent">Consent</SelectItem>
                          <SelectItem value="contract">Contract</SelectItem>
                          <SelectItem value="legal_obligation">Legal obligation</SelectItem>
                          <SelectItem value="vital_interests">Vital interests</SelectItem>
                          <SelectItem value="public_task">Public task</SelectItem>
                          <SelectItem value="legitimate_interests">Legitimate interests</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Retention period *</Label>
                      <Input
                        value={editing.retention_period || ""}
                        onChange={(e) =>
                          setEditing({ ...editing, retention_period: e.target.value })
                        }
                        placeholder="e.g. 7 years"
                      />
                    </div>
                  </div>
                  {arrayInput("Recipients / third parties", "recipients")}
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={editing.cross_border_transfer || false}
                      onCheckedChange={(v) =>
                        setEditing({ ...editing, cross_border_transfer: v })
                      }
                    />
                    <Label>Cross-border transfer</Label>
                  </div>
                  <div>
                    <Label>Security measures *</Label>
                    <Textarea
                      value={editing.security_measures || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, security_measures: e.target.value })
                      }
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={editing.dpia_required || false}
                      onCheckedChange={(v) =>
                        setEditing({ ...editing, dpia_required: v })
                      }
                    />
                    <Label>DPIA required</Label>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button onClick={save}>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : (
            <div className="space-y-3">
              {entries.map((e) => {
                const rs = reviewStatus(e);
                return (
                  <div key={e.id} className="rounded-md border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold">{e.activity_name}</h3>
                          <Badge variant="outline" className="text-xs">
                            {e.legal_basis}
                          </Badge>
                          {e.dpia_required && (
                            <Badge variant="outline" className="text-xs">
                              DPIA
                            </Badge>
                          )}
                          {rs === "overdue" && (
                            <Badge variant="destructive" className="text-xs gap-1">
                              <AlertTriangle className="h-3 w-3" /> Review overdue
                            </Badge>
                          )}
                          {rs === "due_soon" && (
                            <Badge className="text-xs bg-amber-600">Review due soon</Badge>
                          )}
                        </div>
                        <p className="mt-1 text-sm text-muted-foreground">{e.description}</p>
                        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
                          <div>
                            <span className="text-muted-foreground">Department:</span>{" "}
                            {e.department || "—"}
                          </div>
                          <div>
                            <span className="text-muted-foreground">Retention:</span>{" "}
                            {e.retention_period}
                          </div>
                          <div>
                            <span className="text-muted-foreground">Owner:</span>{" "}
                            {e.owner || "—"}
                          </div>
                          <div>
                            <span className="text-muted-foreground">Next review:</span>{" "}
                            {e.next_review_at
                              ? format(new Date(e.next_review_at), "PP")
                              : "—"}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditing(e);
                            setOpen(true);
                          }}
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setReviewing(e);
                            setReviewNotes(e.review_notes || "");
                          }}
                          title="Mark as reviewed"
                        >
                          <ClipboardCheck className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!reviewing} onOpenChange={(o) => !o && setReviewing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Annual review</DialogTitle>
          </DialogHeader>
          {reviewing && (
            <div className="space-y-3">
              <div className="text-sm">
                <div className="font-medium">{reviewing.activity_name}</div>
                <div className="text-xs text-muted-foreground">
                  Last reviewed:{" "}
                  {reviewing.last_reviewed_at
                    ? format(new Date(reviewing.last_reviewed_at), "PP")
                    : "Never"}
                </div>
              </div>
              <div>
                <Label>Review notes (changes, risks, follow-ups)</Label>
                <Textarea
                  value={reviewNotes}
                  onChange={(e) => setReviewNotes(e.target.value)}
                  rows={4}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setReviewing(null)}>
              Cancel
            </Button>
            <Button onClick={submitReview}>Mark reviewed for {new Date().getFullYear()}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ROPAManager;