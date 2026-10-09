import { useEffect, useState } from "react";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Download, FileSpreadsheet, Loader2, Printer } from "lucide-react";
import { COHORT_COPY, type Cohort } from "@/lib/consentPackContent";
import { DEPARTMENTS } from "@/lib/departments";
import {
  downloadAttendanceSheetPdf, previewAttendanceSheetPdf, type AttendanceSheetOptions,
} from "@/lib/attendanceSheetPdf";

export interface ConsentPackPreviewProps {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  options: AttendanceSheetOptions;
  onDownloadCsv?: () => void;
  onDownloaded?: () => void;
}

/**
 * Read-only preview of the consent summary and signing list, shown before the
 * PDF is produced so roster mistakes can be caught first.
 */
export const ConsentPackPreviewDialog = ({
  open, onOpenChange, options, onDownloadCsv, onDownloaded,
}: ConsentPackPreviewProps) => {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [building, setBuilding] = useState(false);
  const cohort: Cohort = options.cohort || "trainee";
  const copy = COHORT_COPY[cohort];
  const rows = options.rows || [];
  const purposes = options.purposes?.length ? options.purposes : ["Photos & videos"];

  useEffect(() => {
    let revoke: string | null = null;
    if (open) {
      setBuilding(true);
      previewAttendanceSheetPdf(options)
        .then((url) => { revoke = url; setPdfUrl(url); })
        .catch(() => setPdfUrl(null))
        .finally(() => setBuilding(false));
    } else {
      setPdfUrl(null);
    }
    return () => { if (revoke) URL.revokeObjectURL(revoke); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Preview consent pack</DialogTitle>
          <DialogDescription>
            Check the wording and the roster before printing. Nothing is saved or imported from this preview.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Badge variant="secondary">{copy.label}</Badge>
          {options.department && <Badge variant="outline">{options.department}</Badge>}
          {options.course && <Badge variant="outline">{options.course}</Badge>}
          {options.event && <Badge variant="outline">{options.event.name}</Badge>}
          <span className="text-muted-foreground">
            {rows.length} row(s){options.splitBy && options.splitBy !== "none" ? ` · split per ${options.splitBy}` : ""}
          </span>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-md border p-4 space-y-3 text-sm">
            <h3 className="font-semibold">{copy.title}</h3>
            <p className="text-muted-foreground">{copy.intro}</p>
            <div>
              <div className="font-medium">Personal data collected</div>
              <ul className="ml-4 list-disc text-muted-foreground">
                {copy.dataCategories.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-medium">Essential processing (no consent required)</div>
              <ul className="ml-4 list-disc text-muted-foreground">
                {copy.essential.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-medium">Optional purposes (tick boxes)</div>
              <ul className="ml-4 list-disc text-muted-foreground">
                {purposes.map((p) => <li key={p}>{p}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-medium">Retention</div>
              <ul className="ml-4 list-disc text-muted-foreground">
                {copy.retention.map((c) => <li key={c}>{c}</li>)}
              </ul>
            </div>
            <div>
              <div className="font-medium">Departments covered</div>
              <p className="text-muted-foreground">{DEPARTMENTS.join(" • ")}</p>
            </div>
          </section>

          <section className="rounded-md border p-2">
            <div className="px-2 pb-2 text-sm font-medium">Signing list</div>
            <div className="max-h-64 overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">#</TableHead>
                    <TableHead>Full name</TableHead>
                    <TableHead>{copy.idLabel}</TableHead>
                    <TableHead>{cohort === "trainer" ? "Department" : "Course"}</TableHead>
                    {purposes.map((p, index) => <TableHead key={p} className="w-10 text-center">P{index + 1}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4 + purposes.length} className="text-center text-sm text-muted-foreground">
                        Blank sheet — ruled rows will be printed for signing.
                      </TableCell>
                    </TableRow>
                  ) : rows.map((r, i) => (
                    <TableRow key={`${r.id_number}-${i}`}>
                      <TableCell className="text-xs text-muted-foreground">{i + 1}</TableCell>
                      <TableCell>{r.full_name}</TableCell>
                      <TableCell>{r.id_number}</TableCell>
                      <TableCell>{cohort === "trainer" ? r.department : r.course}</TableCell>
                      {purposes.map((p) => <TableCell key={p} className="text-center">□</TableCell>)}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </section>
        </div>

        <section className="rounded-md border">
          <div className="border-b px-3 py-2 text-sm font-medium">Printed document</div>
          {building ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building preview…
            </div>
          ) : pdfUrl ? (
            <iframe title="Consent pack preview" src={pdfUrl} className="h-[420px] w-full rounded-b-md" />
          ) : (
            <div className="p-4 text-sm text-muted-foreground">Preview unavailable — you can still download the PDF.</div>
          )}
        </section>

        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" onClick={() => onOpenChange(false)}>Back to edit</Button>
          <div className="flex flex-wrap gap-2">
            {onDownloadCsv && (
              <Button variant="outline" className="gap-1" onClick={onDownloadCsv}>
                <FileSpreadsheet className="h-4 w-4" /> Download CSV
              </Button>
            )}
            <Button
              className="gap-1"
              onClick={async () => {
                await downloadAttendanceSheetPdf(options);
                onDownloaded?.();
              }}
            >
              {options.includeSummary ? <Download className="h-4 w-4" /> : <Printer className="h-4 w-4" />}
              Download PDF
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default ConsentPackPreviewDialog;
