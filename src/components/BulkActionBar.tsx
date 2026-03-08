import { useState } from 'react';
import { ComplaintStatus } from '@/types/complaint';
import { Button } from './ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { toast } from 'sonner';
import { CheckSquare, X, Download, FileSpreadsheet, FileDown, Loader2 } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

interface BulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  onBulkStatusChange: (status: ComplaintStatus) => Promise<void>;
  onBulkExportCSV: () => void;
  onBulkExportPDF: () => void;
}

export const BulkActionBar = ({
  selectedCount,
  onClearSelection,
  onBulkStatusChange,
  onBulkExportCSV,
  onBulkExportPDF,
}: BulkActionBarProps) => {
  const [isUpdating, setIsUpdating] = useState(false);

  const handleStatusChange = async (status: string) => {
    setIsUpdating(true);
    try {
      await onBulkStatusChange(status as ComplaintStatus);
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div className="flex items-center gap-3 rounded-lg border border-primary/30 bg-primary/5 p-3 animate-fade-in">
      <div className="flex items-center gap-2">
        <CheckSquare className="h-4 w-4 text-primary" />
        <span className="text-sm font-medium">
          {selectedCount} selected
        </span>
      </div>

      <div className="h-4 w-px bg-border" />

      <Select onValueChange={handleStatusChange} disabled={isUpdating}>
        <SelectTrigger className="w-44 h-8 text-sm">
          <SelectValue placeholder="Change status to..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="pending">Pending</SelectItem>
          <SelectItem value="reviewing">Reviewing</SelectItem>
          <SelectItem value="resolved">Resolved</SelectItem>
          <SelectItem value="rejected">Rejected</SelectItem>
        </SelectContent>
      </Select>

      {isUpdating && <Loader2 className="h-4 w-4 animate-spin text-primary" />}

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5 h-8">
            <Download className="h-3.5 w-3.5" />
            Export Selected
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onClick={onBulkExportCSV} className="gap-2">
            <FileSpreadsheet className="h-4 w-4" />
            Export as CSV
          </DropdownMenuItem>
          <DropdownMenuItem onClick={onBulkExportPDF} className="gap-2">
            <FileDown className="h-4 w-4" />
            Export as PDF
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        className="ml-auto h-8 gap-1.5"
        aria-label="Clear selection"
      >
        <X className="h-3.5 w-3.5" />
        Clear
      </Button>
    </div>
  );
};
