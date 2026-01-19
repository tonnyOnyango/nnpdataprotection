import { Complaint, complainantTypes } from '@/types/complaint';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { DeadlineBadge } from './DeadlineBadge';
import { Button } from './ui/button';
import { ChevronRight, Calendar, Building, GraduationCap, IdCard } from 'lucide-react';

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

  const complainantTypeLabel = complainantTypes.find(t => t.value === complaint.complainantType)?.label || complaint.complainantType;

  return (
    <div className="card-elevated p-5 transition-all duration-200 hover:scale-[1.01]">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <h4 className="font-serif font-semibold truncate">
              {complaint.complainantName}
            </h4>
            <StatusBadge status={complaint.status} />
            <PriorityBadge priority={complaint.priority} />
            {complaint.deadlineAt && (
              <DeadlineBadge deadline={complaint.deadlineAt} status={complaint.status} />
            )}
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-3">
            <span className="flex items-center gap-1.5">
              <Building className="h-4 w-4" />
              {complaint.dataController}
            </span>
            {complaint.department && (
              <span className="flex items-center gap-1.5">
                <GraduationCap className="h-4 w-4" />
                {complaint.department}
              </span>
            )}
            <span className="flex items-center gap-1.5">
              <Calendar className="h-4 w-4" />
              {formattedDate}
            </span>
          </div>
          
          <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span>
              <span className="font-medium text-foreground">Category:</span> {complaint.category}
            </span>
            {complaint.complainantId && (
              <span className="flex items-center gap-1.5">
                <IdCard className="h-4 w-4" />
                {complainantTypeLabel}: {complaint.complainantId}
              </span>
            )}
          </div>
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
