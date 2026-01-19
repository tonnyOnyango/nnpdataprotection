import { differenceInDays, isPast } from 'date-fns';
import { Clock, AlertTriangle, CheckCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DeadlineBadgeProps {
  deadline: string;
  status?: string;
  className?: string;
}

export const DeadlineBadge = ({ deadline, status, className }: DeadlineBadgeProps) => {
  // If resolved or rejected, don't show deadline
  if (status === 'resolved' || status === 'rejected' || status === 'completed') {
    return null;
  }

  const deadlineDate = new Date(deadline);
  const now = new Date();
  const daysRemaining = differenceInDays(deadlineDate, now);
  const isOverdue = isPast(deadlineDate);

  const getVariant = () => {
    if (isOverdue) {
      return {
        bg: 'bg-destructive/10',
        text: 'text-destructive',
        icon: AlertTriangle,
        label: `${Math.abs(daysRemaining)} day${Math.abs(daysRemaining) !== 1 ? 's' : ''} overdue`,
      };
    }
    if (daysRemaining <= 3) {
      return {
        bg: 'bg-warning/10',
        text: 'text-warning',
        icon: AlertTriangle,
        label: `${daysRemaining} day${daysRemaining !== 1 ? 's' : ''} left`,
      };
    }
    if (daysRemaining <= 7) {
      return {
        bg: 'bg-amber-100 dark:bg-amber-900/20',
        text: 'text-amber-700 dark:text-amber-400',
        icon: Clock,
        label: `${daysRemaining} days left`,
      };
    }
    return {
      bg: 'bg-success/10',
      text: 'text-success',
      icon: Clock,
      label: `${daysRemaining} days left`,
    };
  };

  const variant = getVariant();
  const Icon = variant.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium',
        variant.bg,
        variant.text,
        className
      )}
    >
      <Icon className="h-3 w-3" />
      {variant.label}
    </span>
  );
};
