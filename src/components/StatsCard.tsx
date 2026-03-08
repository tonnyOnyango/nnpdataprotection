import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatsCardProps {
  title: string;
  value: number;
  icon: LucideIcon;
  variant?: 'default' | 'pending' | 'reviewing' | 'resolved' | 'rejected' | 'overdue';
  onClick?: () => void;
  active?: boolean;
}

const variantStyles = {
  default: 'bg-primary/10 text-primary',
  pending: 'bg-warning/10 text-warning',
  reviewing: 'bg-primary/10 text-primary',
  resolved: 'bg-success/10 text-success',
  rejected: 'bg-destructive/10 text-destructive',
  overdue: 'bg-destructive/10 text-destructive',
};

export const StatsCard = ({ title, value, icon: Icon, variant = 'default', onClick, active }: StatsCardProps) => {
  return (
    <div 
      className={cn(
        "card-elevated p-3 transition-all duration-200 hover:scale-[1.02] sm:p-6",
        onClick && "cursor-pointer",
        active && "ring-2 ring-primary"
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="flex flex-col items-center gap-2 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg sm:order-2 sm:h-12 sm:w-12', variantStyles[variant])}>
          <Icon className="h-4 w-4 sm:h-6 sm:w-6" />
        </div>
        <div>
          <p className="text-[10px] leading-tight text-muted-foreground sm:text-sm">{title}</p>
          <p className="font-serif text-xl font-bold sm:mt-1 sm:text-3xl">{value}</p>
        </div>
      </div>
    </div>
  );
};
