import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Loader2, RefreshCw } from "lucide-react";
import { format } from "date-fns";
import { AUDIT_EVENT_LABELS, fetchConsentAudit, type ConsentAuditRow } from "@/lib/consentAudit";

/** Who imported which roster, and when each consent pack was produced. */
export const ConsentActivityLog = () => {
  const [rows, setRows] = useState<ConsentAuditRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setRows(await fetchConsentAudit(100));
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
        <div>
          <CardTitle className="text-base">Consent activity trail</CardTitle>
          <CardDescription>
            Roster imports, consent pack generation and public verification views.
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" className="gap-1" onClick={load}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading activity…
          </div>
        ) : rows.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">No consent activity recorded yet.</p>
        ) : (
          <div className="max-h-80 overflow-auto rounded-md border">
            <Table>
              <TableHeader className="sticky top-0 bg-background">
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Cohort / scope</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead className="text-right">Rows</TableHead>
                  <TableHead>By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {format(new Date(r.created_at), "dd MMM yyyy HH:mm")}
                    </TableCell>
                    <TableCell>
                      <Badge variant="secondary">{AUDIT_EVENT_LABELS[r.event_type] || r.event_type}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">
                      {[r.cohort, r.scope].filter(Boolean).join(" · ") || "—"}
                    </TableCell>
                    <TableCell className="text-xs">{r.reference || "—"}</TableCell>
                    <TableCell className="text-right text-xs">
                      {r.total_rows > 0
                        ? `${r.consented_rows}/${r.total_rows}${r.skipped_rows ? ` (${r.skipped_rows} skipped)` : ""}`
                        : "—"}
                    </TableCell>
                    <TableCell className="text-xs">{r.actor_email || "public"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default ConsentActivityLog;
