import { Complaint, complainantTypes } from '@/types/complaint';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { DeadlineBadge } from './DeadlineBadge';
import { Button } from './ui/button';
import { Checkbox } from './ui/checkbox';
import { Avatar, AvatarFallback } from './ui/avatar';
import { ChevronRight, Calendar, Building, GraduationCap, IdCard, UserCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ComplaintCardProps {
  complaint: Complaint;
  onView: (id: string) => void;
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}

// Helper to check if complaint is overdue
const isOverdue = (complaint: Complaint): boolean => {
  if (!complaint.deadlineAt) return false;
  if (complaint.status === 'resolved' || complaint.status === 'rejected') return false;
  return new Date(complaint.deadlineAt) < new Date();
};

// Get initials from name
const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

export const ComplaintCard = ({ complaint, onView, selectable, selected, onToggleSelect }: ComplaintCardProps) => {
  const formattedDate = new Date(complaint.createdAt).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const complainantTypeLabel = complainantTypes.find(t => t.value === complaint.complainantType)?.label || complaint.complainantType;
  const overdue = isOverdue(complaint);

  return (
    <div className={cn(
      "card-elevated p-5 transition-all duration-200 hover:scale-[1.01]",
      overdue && "border-destructive/50 bg-destructive/5",
      selected && "ring-2 ring-primary/50 bg-primary/5"
    )}>
      <div className="flex items-start justify-between gap-4">
        {selectable && (
          <Checkbox
            checked={selected}
            onCheckedChange={() => onToggleSelect?.(complaint.id)}
            className="mt-1 shrink-0"
            aria-label={`Select complaint from ${complaint.complainantName}`}
          />
        )}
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
            {/* Assignee indicator */}
            {complaint.assignedTo ? (
              <span className="flex items-center gap-1.5">
                <Avatar className="h-5 w-5">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                    {getInitials(complaint.assignedToName || 'U')}
                  </AvatarFallback>
                </Avatar>
                <span className="text-foreground font-medium">{complaint.assignedToName || 'Assigned'}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 text-muted-foreground/60">
                <UserCircle className="h-4 w-4" />
                Unassigned
              </span>
            )}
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
