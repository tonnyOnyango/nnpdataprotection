import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, Download, Loader2, Archive, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { format } from "date-fns";
import JSZip from "jszip";

type Entity = "complaints" | "dsar_requests" | "consent_records";

interface Policy {
  entity_type: string;
  live_retention_days: number;
  after_close_days: number;
  notes: string | null;
}

interface AuditRow {
  id: string;
  entity_type: string;
  entity_id: string;
  reference: string | null;
  archive_path: string | null;
  archive_sha256: string | null;
  purged_at: string;
  purged_by_email: string | null;
  trigger: string;
  mirror_status?: string | null;
  mirror_key?: string | null;
  mirror_error?: string | null;
  reason?: string | null;
}

export const RetentionManager = () => {
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [entity, setEntity] = useState<Entity>("complaints");
  const [closedBefore, setClosedBefore] = useState(() =>
    new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [lastArchive, setLastArchive] = useState<{ url: string; count: number } | null>(null);

  // Audit export state
  const [exportFilters, setExportFilters] = useState({
    entity: "all" as "all" | Entity,
    reference: "",
    from: "",
    to: "",
  });
  const [exporting, setExporting] = useState(false);

  const load = async () => {
    const [{ data: pol }, { data: aud }] = await Promise.all([
      supabase.from("retention_policies").select("entity_type,live_retention_days,after_close_days,notes"),
      supabase.from("purge_audit").select("*").order("purged_at", { ascending: false }).limit(50),
    ]);
    setPolicies((pol as Policy[]) || []);
    setAudit((aud as AuditRow[]) || []);
  };

  useEffect(() => {
    load();
  }, []);

  const preview = async () => {
    setBusy(true);
    setPreviewCount(null);
    try {
      const { data, error } = await supabase.functions.invoke("admin-bulk-purge", {
        body: {
          entity,
          closed_before: new Date(closedBefore + "T23:59:59Z").toISOString(),
          dry_run: true,
        },
      });
      if (error) throw error;
      setPreviewCount((data as any)?.count ?? 0);
    } catch (e: any) {
      toast.error(e.message || "Preview failed");
    } finally {
      setBusy(false);
    }
  };

  const runPurge = async () => {
    setBusy(true);
    setConfirming(false);
    try {
      const { data, error } = await supabase.functions.invoke("admin-bulk-purge", {
        body: {
          entity,
          closed_before: new Date(closedBefore + "T23:59:59Z").toISOString(),
          dry_run: false,
        },
      });
      if (error) throw error;
      const r = data as any;
      if (r.count === 0) {
        toast.info("No records to purge");
      } else {
        setLastArchive({ url: r.signed_url, count: r.count });
        toast.success(`Exported and purged ${r.count} record(s)`);
      }
      setPreviewCount(null);
      await load();
    } catch (e: any) {
      toast.error(e.message || "Purge failed");
    } finally {
      setBusy(false);
    }
  };

  const fetchAuditRows = async (): Promise<AuditRow[]> => {
    // Route through an edge function that enforces DPO-only authorization
    // server-side before returning any purge/mirror audit rows.
    const { data, error } = await supabase.functions.invoke("export-audit-log", {
      body: {
        entity: exportFilters.entity,
        reference: exportFilters.reference.trim() || undefined,
        from: exportFilters.from ? new Date(exportFilters.from + "T00:00:00Z").toISOString() : undefined,
        to: exportFilters.to ? new Date(exportFilters.to + "T23:59:59Z").toISOString() : undefined,
      },
    });
    if (error) {
      const ctx = (error as any)?.context;
      const details = ctx && typeof ctx.text === "function" ? await ctx.text() : error.message;
      try {
        const parsed = JSON.parse(details);
        if (parsed?.error) throw new Error(typeof parsed.error === "string" ? parsed.error : "Export failed");
      } catch (e) {
        if (e instanceof Error && e.message !== "Export failed") throw e;
      }
      throw new Error(details || "Export failed");
    }
    return ((data as { rows?: AuditRow[] })?.rows) || [];
  };

  const rowsToCsv = (rows: AuditRow[]): string => {
    const cols = [
      "purged_at","entity_type","reference","entity_id","trigger","purged_by_email",
      "archive_path","archive_sha256","mirror_status","mirror_key","mirror_error","reason",
    ];
    const esc = (v: unknown) => {
      if (v === null || v === undefined) return "";
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    return [cols.join(","), ...rows.map((r) => cols.map((c) => esc((r as any)[c])).join(","))].join("\n");
  };

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const exportAudit = async (format: "csv" | "zip") => {
    setExporting(true);
    try {
      const rows = await fetchAuditRows();
      if (rows.length === 0) {
        toast.info("No audit rows match the filter");
        return;
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      if (format === "csv") {
        downloadBlob(new Blob([rowsToCsv(rows)], { type: "text/csv" }), `purge-audit-${stamp}.csv`);
      } else {
        const zip = new JSZip();
        zip.file("README.txt",
          `Nyamira National Polytechnic — purge + mirror audit export\n` +
          `Rows: ${rows.length}\n` +
          `Exported: ${new Date().toISOString()}\n` +
          `Filters: ${JSON.stringify(exportFilters)}\n`);
        zip.file("purge_audit.csv", rowsToCsv(rows));
        zip.file("purge_audit.json", JSON.stringify(rows, null, 2));
        const blob = await zip.generateAsync({ type: "blob" });
        downloadBlob(blob, `purge-audit-${stamp}.zip`);
      }
      toast.success(`Exported ${rows.length} audit row(s)`);
    } catch (e: any) {
      toast.error(e.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" /> Retention policies
          </CardTitle>
          <CardDescription>
            Defaults aligned with Kenya DPA 2019 storage-limitation principle. The DPO can review and
            adjust these values with the data controller.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 pr-4">Record type</th>
                  <th className="py-2 pr-4">Live retention (days)</th>
                  <th className="py-2 pr-4">After close (days)</th>
                  <th className="py-2">Notes</th>
                </tr>
              </thead>
              <tbody>
                {policies.map((p) => (
                  <tr key={p.entity_type} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-mono">{p.entity_type}</td>
                    <td className="py-2 pr-4">{p.live_retention_days}</td>
                    <td className="py-2 pr-4">{p.after_close_days}</td>
                    <td className="py-2 text-muted-foreground">{p.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Archive className="h-5 w-5" /> Export &amp; purge closed cases
          </CardTitle>
          <CardDescription>
            Exports the selected records to a downloadable ZIP (JSON + CSV) stored in the private
            <code className="mx-1">case-archives</code> bucket, deletes them from the live database, and writes an
            immutable audit line. Download the ZIP to the DPO's local records system.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <Label>Record type</Label>
              <Select value={entity} onValueChange={(v) => { setEntity(v as Entity); setPreviewCount(null); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="complaints">Complaints (resolved / rejected)</SelectItem>
                  <SelectItem value="dsar_requests">DSAR requests (completed / rejected)</SelectItem>
                  <SelectItem value="consent_records">Consent records (withdrawn)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Closed on or before</Label>
              <Input type="date" value={closedBefore} onChange={(e) => { setClosedBefore(e.target.value); setPreviewCount(null); }} />
            </div>
            <div className="flex items-end gap-2">
              <Button variant="outline" onClick={preview} disabled={busy}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Preview count"}
              </Button>
              {previewCount !== null && (
                <span className="text-sm text-muted-foreground">
                  {previewCount} match{previewCount === 1 ? "" : "es"}
                </span>
              )}
            </div>
          </div>

          {!confirming ? (
            <Button
              variant="destructive"
              onClick={() => setConfirming(true)}
              disabled={busy || previewCount === 0}
              className="gap-2"
            >
              <AlertTriangle className="h-4 w-4" /> Export &amp; purge…
            </Button>
          ) : (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-4">
              <p className="mb-3 text-sm">
                This will <strong>permanently delete</strong> the matching {entity} records from the live database
                after archiving them to a downloadable ZIP. This cannot be undone.
              </p>
              <div className="flex gap-2">
                <Button variant="destructive" onClick={runPurge} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirm export & purge"}
                </Button>
                <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>Cancel</Button>
              </div>
            </div>
          )}

          {lastArchive?.url && (
            <div className="rounded-md border bg-muted/30 p-3">
              <p className="mb-2 text-sm">
                Archive ready ({lastArchive.count} record{lastArchive.count === 1 ? "" : "s"}).
                Signed link valid for 7 days.
              </p>
              <Button asChild size="sm" className="gap-2">
                <a href={lastArchive.url} target="_blank" rel="noreferrer">
                  <Download className="h-4 w-4" /> Download ZIP
                </a>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" /> Export audit log
          </CardTitle>
          <CardDescription>
            Filter the purge &amp; mirror audit trail by complaint / DSAR / consent reference and export
            a signed record for the DPO's off-portal archive (Kenya DPA 2019 accountability principle).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <div>
              <Label>Record type</Label>
              <Select
                value={exportFilters.entity}
                onValueChange={(v) => setExportFilters({ ...exportFilters, entity: v as any })}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="complaints">Complaints</SelectItem>
                  <SelectItem value="dsar_requests">DSAR requests</SelectItem>
                  <SelectItem value="consent_records">Consent records</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reference contains</Label>
              <Input
                placeholder="e.g. CMP-2026 or UUID prefix"
                value={exportFilters.reference}
                onChange={(e) => setExportFilters({ ...exportFilters, reference: e.target.value })}
              />
            </div>
            <div>
              <Label>From</Label>
              <Input type="date" value={exportFilters.from}
                onChange={(e) => setExportFilters({ ...exportFilters, from: e.target.value })} />
            </div>
            <div>
              <Label>To</Label>
              <Input type="date" value={exportFilters.to}
                onChange={(e) => setExportFilters({ ...exportFilters, to: e.target.value })} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => exportAudit("csv")} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              Download CSV
            </Button>
            <Button onClick={() => exportAudit("zip")} disabled={exporting} className="gap-2">
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
              Download ZIP (CSV + JSON)
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Purge audit (last 50)</CardTitle>
          <CardDescription>Tamper-evident record of every purge event, with SHA-256 of the archive.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3">When</th>
                <th className="py-2 pr-3">Entity</th>
                <th className="py-2 pr-3">Reference</th>
                <th className="py-2 pr-3">By</th>
                <th className="py-2 pr-3">Trigger</th>
                <th className="py-2">SHA-256</th>
              </tr>
            </thead>
            <tbody>
              {audit.length === 0 && (
                <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">No purges recorded yet.</td></tr>
              )}
              {audit.map((r) => (
                <tr key={r.id} className="border-b last:border-0">
                  <td className="py-2 pr-3 whitespace-nowrap">{format(new Date(r.purged_at), "PP p")}</td>
                  <td className="py-2 pr-3 font-mono">{r.entity_type}</td>
                  <td className="py-2 pr-3 font-mono">{r.reference?.slice(0, 12) || "—"}</td>
                  <td className="py-2 pr-3">{r.purged_by_email || "system"}</td>
                  <td className="py-2 pr-3">{r.trigger}</td>
                  <td className="py-2 font-mono text-muted-foreground">{r.archive_sha256?.slice(0, 12) || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
};

export default RetentionManager;