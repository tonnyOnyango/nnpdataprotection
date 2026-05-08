import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FileText, Loader2, CheckCircle2, AlertCircle, Clock, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { generateODPCQuarterlyReport, getQuarterRange, type QuarterSelection } from '@/lib/odpcReportUtils';
import { format } from 'date-fns';

type ReportStatus =
  | { kind: 'idle' }
  | { kind: 'queued' }
  | { kind: 'generating' }
  | { kind: 'completed'; at: Date }
  | { kind: 'failed'; message: string };

export const ODPCReportDialog = () => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = (Math.floor(now.getMonth() / 3) + 1) as 1 | 2 | 3 | 4;

  const [open, setOpen] = useState(false);
  const [year, setYear] = useState<number>(currentYear);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(currentQuarter);
  const [status, setStatus] = useState<ReportStatus>({ kind: 'idle' });
  const inProgress = status.kind === 'queued' || status.kind === 'generating';

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);
  const range = getQuarterRange({ year, quarter });

  const handleGenerate = async () => {
    setStatus({ kind: 'queued' });
    try {
      // Brief queued state so users see the lifecycle, then flip to generating.
      await new Promise((r) => setTimeout(r, 150));
      setStatus({ kind: 'generating' });
      await generateODPCQuarterlyReport({ year, quarter });
      setStatus({ kind: 'completed', at: new Date() });
      toast.success('Quarterly report downloaded');
    } catch (err) {
      console.error(err);
      const message =
        err instanceof Error && err.message ? err.message : 'Unknown error generating report';
      setStatus({ kind: 'failed', message });
      toast.error('Failed to generate report');
    }
  };

  const handleOpenChange = (next: boolean) => {
    if (!next && inProgress) return; // don't close mid-generation
    setOpen(next);
    if (!next) setStatus({ kind: 'idle' });
  };

  const renderStatus = () => {
    switch (status.kind) {
      case 'idle':
        return null;
      case 'queued':
        return (
          <div className="flex items-start gap-3 rounded-md border border-border bg-muted/40 p-3 text-sm">
            <Clock className="h-4 w-4 mt-0.5 text-muted-foreground" />
            <div>
              <div className="font-medium">Queued</div>
              <div className="text-muted-foreground">Preparing to generate your report…</div>
            </div>
          </div>
        );
      case 'generating':
        return (
          <div className="flex items-start gap-3 rounded-md border border-primary/30 bg-primary/5 p-3 text-sm">
            <Loader2 className="h-4 w-4 mt-0.5 animate-spin text-primary" />
            <div>
              <div className="font-medium">Generating</div>
              <div className="text-muted-foreground">
                Aggregating complaints, DSARs and SLA metrics. This can take a few seconds.
              </div>
            </div>
          </div>
        );
      case 'completed':
        return (
          <div className="flex items-start gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/5 p-3 text-sm">
            <CheckCircle2 className="h-4 w-4 mt-0.5 text-emerald-600" />
            <div>
              <div className="font-medium">Completed</div>
              <div className="text-muted-foreground">
                Report downloaded at {format(status.at, 'PP p')}.
              </div>
            </div>
          </div>
        );
      case 'failed':
        return (
          <div className="flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <AlertCircle className="h-4 w-4 mt-0.5 text-destructive" />
            <div className="flex-1">
              <div className="font-medium text-destructive">Failed</div>
              <div className="text-muted-foreground break-words">{status.message}</div>
            </div>
          </div>
        );
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <FileText className="h-4 w-4" />
          ODPC Report
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>ODPC Quarterly Compliance Report</DialogTitle>
          <DialogDescription>
            Generate a Kenya DPA 2019 compliance report covering complaint volumes, categories, resolution times, and SLA performance.
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-4 py-2">
          <div className="space-y-2">
            <Label>Year</Label>
            <Select value={String(year)} onValueChange={(v) => setYear(Number(v))} disabled={inProgress}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Quarter</Label>
            <Select value={String(quarter)} onValueChange={(v) => setQuarter(Number(v) as 1 | 2 | 3 | 4)} disabled={inProgress}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="1">Q1 (Jan – Mar)</SelectItem>
                <SelectItem value="2">Q2 (Apr – Jun)</SelectItem>
                <SelectItem value="3">Q3 (Jul – Sep)</SelectItem>
                <SelectItem value="4">Q4 (Oct – Dec)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="rounded-md bg-muted p-3 text-sm text-muted-foreground">
          Reporting period: <span className="font-medium text-foreground">{format(range.start, 'PP')} – {format(range.end, 'PP')}</span>
        </div>

        {renderStatus()}

        <DialogFooter>
          <Button variant="outline" onClick={() => handleOpenChange(false)} disabled={inProgress}>
            Close
          </Button>
          {status.kind === 'failed' ? (
            <Button onClick={handleGenerate} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          ) : (
            <Button onClick={handleGenerate} disabled={inProgress} className="gap-2">
              {inProgress ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
              {status.kind === 'completed' ? 'Generate Again' : 'Generate PDF'}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
