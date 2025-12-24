import { Complaint } from '@/types/complaint';
import { StatusBadge } from './StatusBadge';
import { Button } from './ui/button';
import { ChevronRight, Calendar, Building } from 'lucide-react';

interface ComplaintCardProps {
  complaint: Complaint;
  onView: (id: string) => void;
}

export const ComplaintCard = ({ complaint, onView }: ComplaintCardProps) => {
  const formattedDate = new Date(complaint.createdAt).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="card-elevated p-5 transition-all duration-200 hover:scale-[1.01]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2">
            <h4 className="font-serif font-semibold truncate">
              {complaint.complainantName}
            </h4>
            <StatusBadge status={complaint.status} />
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
            <span className="flex items-center gap-1.5">
              <Building className="h-4 w-4" />
              {complaint.dataController}
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formattedDate}
            </span>
          </div>
          
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-foreground">Category:</span> {complaint.category}
          </p>
        </div>
        
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onView(complaint.id)}
          className="shrink-0"
        >
          <ChevronRight className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
};
