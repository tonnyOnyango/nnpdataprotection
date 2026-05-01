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
import { format, differenceInHours } from "date-fns";
import {
  Loader2,
  Plus,
  Pencil,
  AlertTriangle,
  Shield,
  Clock,
} from "lucide-react";

interface Breach {
  id: string;
  reference_number: string;
  title: string;
  description: string;
  breach_type: string;
  severity: string;
  status: string;
  occurred_at: string | null;
  discovered_at: string;
  contained_at: string | null;
  reported_to_odpc_at: string | null;
  notified_subjects_at: string | null;
  closed_at: string | null;
  affected_subjects_count: number;
  data_categories_affected: string[];
  root_cause: string | null;
  remediation_actions: string | null;
  reportable_to_odpc: boolean;
  reportable_to_subjects: boolean;
}

const empty: Partial<Breach> = {
  title: "",
  description: "",
  breach_type: "confidentiality",
  severity: "medium",
  status: "open",
  affected_subjects_count: 0,
  data_categories_affected: [],
  reportable_to_odpc: false,
  reportable_to_subjects: false,
};

const severityColors: Record<string, string> = {
  low: "bg-blue-500",
  medium: "bg-amber-500",
  high: "bg-orange-600",
  critical: "bg-destructive",
};

const BreachManager = () => {
  const [breaches, setBreaches] = useState<Breach[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Partial<Breach> | null>(null);
  const [open, setOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("breach_records")
      .select("*")
      .order("discovered_at", { ascending: false });
    setBreaches((data as Breach[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const odpcDeadline = (b: Breach) => {
    const hoursLeft = 72 - differenceInHours(new Date(), new Date(b.discovered_at));
    return hoursLeft;
  };

  const save = async () => {
    if (!editing) return;
    if (!editing.title || !editing.description) {
      toast.error("Title and description are required");
      return;
    }
    const payload: any = {
      title: editing.title,
      description: editing.description,
      breach_type: editing.breach_type || "confidentiality",
      severity: editing.severity || "medium",
      status: editing.status || "open",
      occurred_at: editing.occurred_at || null,
      contained_at: editing.contained_at || null,
      reported_to_odpc_at: editing.reported_to_odpc_at || null,
      notified_subjects_at: editing.notified_subjects_at || null,
      affected_subjects_count: editing.affected_subjects_count || 0,
      data_categories_affected: editing.data_categories_affected || [],
      root_cause: editing.root_cause || null,
      remediation_actions: editing.remediation_actions || null,
      reportable_to_odpc:
        editing.reportable_to_odpc ||
        editing.severity === "high" ||
        editing.severity === "critical",
      reportable_to_subjects: editing.reportable_to_subjects || false,
    };
    if (editing.status === "closed" && !editing.closed_at) {
      payload.closed_at = new Date().toISOString();
    }
    const { error } = editing.id
      ? await supabase.from("breach_records").update(payload).eq("id", editing.id)
      : await supabase.from("breach_records").insert(payload);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(editing.id ? "Breach updated" : "Breach logged");
    setOpen(false);
    setEditing(null);
    load();
  };

  const open_count = breaches.filter((b) => b.status === "open" || b.status === "investigating")
    .length;
  const critical = breaches.filter(
    (b) => b.severity === "critical" || b.severity === "high"
  ).length;
  const overdue = breaches.filter(
    (b) =>
      (b.status === "open" || b.status === "investigating") &&
      odpcDeadline(b) < 0 &&
      !b.reported_to_odpc_at
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Total Breaches</div>
            <div className="text-2xl font-semibold">{breaches.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">Open</div>
            <div className="text-2xl font-semibold text-amber-600">{open_count}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">High / Critical</div>
            <div className="text-2xl font-semibold text-orange-600">{critical}</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-xs text-muted-foreground">ODPC overdue</div>
            <div className="text-2xl font-semibold text-destructive">{overdue}</div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Data Breach Register</CardTitle>
            <CardDescription>
              Required under Section 43 of the Kenya DPA 2019. Notify ODPC within 72 hours of discovery.
            </CardDescription>
          </div>
          <Dialog
            open={open}
            onOpenChange={(o) => {
              setOpen(o);
              if (!o) setEditing(null);
            }}
          >
            <DialogTrigger asChild>
              <Button size="sm" onClick={() => setEditing({ ...empty })} className="gap-1">
                <Plus className="h-4 w-4" /> Log breach
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{editing?.id ? "Edit" : "Log"} data breach</DialogTitle>
              </DialogHeader>
              {editing && (
                <div className="space-y-3">
                  <div>
                    <Label>Title *</Label>
                    <Input
                      value={editing.title || ""}
                      onChange={(e) => setEditing({ ...editing, title: e.target.value })}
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
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <Label>Type</Label>
                      <Select
                        value={editing.breach_type || "confidentiality"}
                        onValueChange={(v) => setEditing({ ...editing, breach_type: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="confidentiality">Confidentiality</SelectItem>
                          <SelectItem value="integrity">Integrity</SelectItem>
                          <SelectItem value="availability">Availability</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Severity</Label>
                      <Select
                        value={editing.severity || "medium"}
                        onValueChange={(v) => setEditing({ ...editing, severity: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="low">Low</SelectItem>
                          <SelectItem value="medium">Medium</SelectItem>
                          <SelectItem value="high">High</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label>Status</Label>
                      <Select
                        value={editing.status || "open"}
                        onValueChange={(v) => setEditing({ ...editing, status: v })}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="open">Open</SelectItem>
                          <SelectItem value="investigating">Investigating</SelectItem>
                          <SelectItem value="contained">Contained</SelectItem>
                          <SelectItem value="closed">Closed</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Occurred at</Label>
                      <Input
                        type="datetime-local"
                        value={
                          editing.occurred_at
                            ? new Date(editing.occurred_at).toISOString().slice(0, 16)
                            : ""
                        }
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            occurred_at: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Affected subjects</Label>
                      <Input
                        type="number"
                        min={0}
                        value={editing.affected_subjects_count || 0}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            affected_subjects_count: parseInt(e.target.value) || 0,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <Label>Data categories affected (comma-separated)</Label>
                    <Input
                      value={(editing.data_categories_affected || []).join(", ")}
                      onChange={(e) =>
                        setEditing({
                          ...editing,
                          data_categories_affected: e.target.value
                            .split(",")
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                    />
                  </div>
                  <div>
                    <Label>Root cause</Label>
                    <Textarea
                      value={editing.root_cause || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, root_cause: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <Label>Remediation actions</Label>
                    <Textarea
                      value={editing.remediation_actions || ""}
                      onChange={(e) =>
                        setEditing({ ...editing, remediation_actions: e.target.value })
                      }
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label>Reported to ODPC at</Label>
                      <Input
                        type="datetime-local"
                        value={
                          editing.reported_to_odpc_at
                            ? new Date(editing.reported_to_odpc_at).toISOString().slice(0, 16)
                            : ""
                        }
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            reported_to_odpc_at: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label>Subjects notified at</Label>
                      <Input
                        type="datetime-local"
                        value={
                          editing.notified_subjects_at
                            ? new Date(editing.notified_subjects_at).toISOString().slice(0, 16)
                            : ""
                        }
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            notified_subjects_at: e.target.value
                              ? new Date(e.target.value).toISOString()
                              : null,
                          })
                        }
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Switch
                      checked={editing.reportable_to_subjects || false}
                      onCheckedChange={(v) =>
                        setEditing({ ...editing, reportable_to_subjects: v })
                      }
                    />
                    <Label>Notification to data subjects required</Label>
                  </div>
                </div>
              )}
              <DialogFooter>
                <Button onClick={save}>Save</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : breaches.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 py-8 text-muted-foreground">
              <Shield className="h-8 w-8" />
              <p className="text-sm">No data breaches recorded.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {breaches.map((b) => {
                const hoursLeft = odpcDeadline(b);
                const isOpen = b.status === "open" || b.status === "investigating";
                const overdue72 = hoursLeft < 0 && isOpen && !b.reported_to_odpc_at;
                return (
                  <div key={b.id} className="rounded-md border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                            {b.reference_number}
                          </code>
                          <h3 className="font-semibold">{b.title}</h3>
                          <Badge className={`${severityColors[b.severity]} text-xs`}>
                            {b.severity}
                          </Badge>
                          <Badge variant="outline" className="text-xs">
                            {b.status}
                          </Badge>
                          {overdue72 && (
                            <Badge variant="destructive" className="gap-1 text-xs">
                              <AlertTriangle className="h-3 w-3" /> ODPC overdue
                            </Badge>
                          )}
                          {!overdue72 && isOpen && hoursLeft < 24 && (
                            <Badge className="gap-1 bg-amber-600 text-xs">
                              <Clock className="h-3 w-3" /> {hoursLeft}h to ODPC deadline
                            </Badge>
                          )}
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {b.description}
                        </p>
                        <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4">
                          <div>
                            <span className="text-muted-foreground">Discovered:</span>{" "}
                            {format(new Date(b.discovered_at), "PP p")}
                          </div>
                          <div>
                            <span className="text-muted-foreground">Subjects:</span>{" "}
                            {b.affected_subjects_count}
                          </div>
                          <div>
                            <span className="text-muted-foreground">Type:</span> {b.breach_type}
                          </div>
                          <div>
                            <span className="text-muted-foreground">ODPC:</span>{" "}
                            {b.reported_to_odpc_at
                              ? format(new Date(b.reported_to_odpc_at), "PP")
                              : "—"}
                          </div>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(b);
                          setOpen(true);
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default BreachManager;