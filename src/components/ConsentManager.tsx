import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
} from "lucide-react";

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

  const [selected, setSelected] = useState<ConsentRecord | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [withdrawDialog, setWithdrawDialog] = useState(false);
  const [withdrawReason, setWithdrawReason] = useState("");

  const [eventDialog, setEventDialog] = useState(false);
  const [newEvent, setNewEvent] = useState({
    name: "",
    description: "",
    event_date: "",
    location: "",
    organizer: "",
    language: "en",
  });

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
    const path = r.signature_path || r.scanned_form_path;
    if (path) {
      const { data } = await supabase.storage
        .from("consent-records")
        .createSignedUrl(path, 600);
      setSignatureUrl(data?.signedUrl || null);
    }
  };

  const handleWithdraw = async () => {
    if (!selected) return;
    const { error } = await supabase
      .from("consent_records")
      .update({
        status: "withdrawn",
        withdrawn_at: new Date().toISOString(),
        withdrawal_reason: withdrawReason.trim() || "Withdrawn by admin",
      })
      .eq("id", selected.id);
    if (error) {
      toast.error("Failed to withdraw consent");
      return;
    }
    toast.success("Consent withdrawn");
    setWithdrawDialog(false);
    setWithdrawReason("");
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

  const filtered = records.filter((r) => {
    const q = search.toLowerCase();
    if (q && !r.full_name.toLowerCase().includes(q) && !(r.email || "").toLowerCase().includes(q))
      return false;
    if (roleFilter !== "all" && r.subject_role !== roleFilter) return false;
    if (statusFilter !== "all" && r.status !== statusFilter) return false;
    if (eventFilter !== "all" && r.event_id !== eventFilter) return false;
    return true;
  });

  const stats = {
    total: records.length,
    active: records.filter((r) => r.status === "active").length,
    withdrawn: records.filter((r) => r.status === "withdrawn").length,
    events: events.length,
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
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Consent Records</CardTitle>
          <CardDescription>All signed consents from staff, trainers, and attendees</CardDescription>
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
                    <TableHead>Purposes</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Granted</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground">
                        No consent records found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filtered.map((r) => (
                      <TableRow key={r.id}>
                        <TableCell>
                          <div className="font-medium">{r.full_name}</div>
                          {r.email && (
                            <div className="text-xs text-muted-foreground">{r.email}</div>
                          )}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{r.subject_role}</Badge>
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
                        </TableCell>
                        <TableCell>
                          <Button variant="ghost" size="sm" onClick={() => openDetail(r)}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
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
              </div>
              <div>
                <div className="text-xs text-muted-foreground">Purposes</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {selected.purposes.map((p) => (
                    <Badge key={p} variant="outline" className="text-xs">
                      {p}
                    </Badge>
                  ))}
                </div>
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
                  onClick={() => setWithdrawDialog(true)}
                  className="gap-1"
                >
                  <XCircle className="h-4 w-4" />
                  Withdraw consent
                </Button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Withdraw Dialog */}
      <Dialog open={withdrawDialog} onOpenChange={setWithdrawDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Withdraw consent</DialogTitle>
            <DialogDescription>
              This marks the consent as withdrawn and is recorded in the audit log.
            </DialogDescription>
          </DialogHeader>
          <div>
            <Label>Reason</Label>
            <Textarea
              value={withdrawReason}
              onChange={(e) => setWithdrawReason(e.target.value)}
              placeholder="e.g. Subject requested withdrawal via email on..."
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawDialog(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleWithdraw}>
              Withdraw
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ConsentManager;