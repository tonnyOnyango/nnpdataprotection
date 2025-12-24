import { ComplaintStatus } from '@/types/complaint';
import { cn } from '@/lib/utils';

interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

const statusConfig: Record<ComplaintStatus, { label: string; className: string }> = {
  pending: { label: 'Pending Review', className: 'status-pending' },
  reviewing: { label: 'Under Review', className: 'status-reviewing' },
  resolved: { label: 'Resolved', className: 'status-resolved' },
  rejected: { label: 'Rejected', className: 'status-rejected' },
};

export const StatusBadge = ({ status, className }: StatusBadgeProps) => {
  const config = statusConfig[status];
  
  return (
    <span className={cn('status-badge', config.className, className)}>
      {config.label}
    </span>
  );
};
