import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { FileText, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { generateODPCQuarterlyReport, getQuarterRange, type QuarterSelection } from '@/lib/odpcReportUtils';
import { format } from 'date-fns';

export const ODPCReportDialog = () => {
  const now = new Date();
  const currentYear = now.getFullYear();
  const currentQuarter = (Math.floor(now.getMonth() / 3) + 1) as 1 | 2 | 3 | 4;

  const [open, setOpen] = useState(false);
  const [year, setYear] = useState<number>(currentYear);
  const [quarter, setQuarter] = useState<1 | 2 | 3 | 4>(currentQuarter);
  const [generating, setGenerating] = useState(false);

  const years = Array.from({ length: 5 }, (_, i) => currentYear - i);
  const range = getQuarterRange({ year, quarter });

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      await generateODPCQuarterlyReport({ year, quarter });
      toast.success('Quarterly report downloaded');
      setOpen(false);
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate report');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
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
            <Select value={String(year)} onValueChange={(v) => setYear(Number(v))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {years.map(y => <SelectItem key={y} value={String(y)}>{y}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Quarter</Label>
            <Select value={String(quarter)} onValueChange={(v) => setQuarter(Number(v) as 1 | 2 | 3 | 4)}>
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

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={generating}>Cancel</Button>
          <Button onClick={handleGenerate} disabled={generating} className="gap-2">
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileText className="h-4 w-4" />}
            Generate PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
