import { ComplaintPriority, priorityLevels } from '@/types/complaint';
import { cn } from '@/lib/utils';
import { ArrowDown, Minus, ArrowUp, AlertTriangle } from 'lucide-react';

interface PriorityBadgeProps {
  priority: ComplaintPriority;
  showLabel?: boolean;
  className?: string;
}

const priorityIcons: Record<ComplaintPriority, typeof ArrowDown> = {
  low: ArrowDown,
  medium: Minus,
  high: ArrowUp,
  urgent: AlertTriangle,
};

export const PriorityBadge = ({ priority, showLabel = true, className }: PriorityBadgeProps) => {
  const config = priorityLevels.find((p) => p.value === priority) || priorityLevels[1];
  const Icon = priorityIcons[priority];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        config.color,
        priority === 'urgent' && 'animate-pulse',
        className
      )}
    >
      <Icon className="h-3 w-3" />
      {showLabel && config.label}
    </span>
  );
};
