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
        "card-elevated p-6 transition-all duration-200 hover:scale-[1.02]",
        onClick && "cursor-pointer",
        active && "ring-2 ring-primary"
      )}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">{title}</p>
          <p className="mt-1 font-serif text-3xl font-bold">{value}</p>
        </div>
        <div className={cn('flex h-12 w-12 items-center justify-center rounded-lg', variantStyles[variant])}>
          <Icon className="h-6 w-6" />
        </div>
      </div>
    </div>
  );
};
