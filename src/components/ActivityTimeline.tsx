import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { formatDistanceToNow } from 'date-fns';
import { 
  Activity, 
  ArrowRight, 
  MessageSquare, 
  AlertCircle,
  User,
  FileText
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';

interface ActivityLog {
  id: string;
  entity_type: string;
  entity_id: string;
  action: string;
  actor_email: string | null;
  old_value: string | null;
  new_value: string | null;
  details: unknown;
  created_at: string;
}

interface ActivityTimelineProps {
  entityType: string;
  entityId: string;
}

const actionIcons: Record<string, typeof Activity> = {
  status_changed: ArrowRight,
  priority_changed: AlertCircle,
  note_added: MessageSquare,
  followup_sent: MessageSquare,
  assigned: User,
  created: FileText,
};

const actionLabels: Record<string, string> = {
  status_changed: 'Status changed',
  priority_changed: 'Priority changed',
  note_added: 'Note added',
  followup_sent: 'Follow-up sent',
  assigned: 'Assigned',
  created: 'Created',
};

export const ActivityTimeline = ({ entityType, entityId }: ActivityTimelineProps) => {
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchActivities = async () => {
      setIsLoading(true);
      const { data, error } = await supabase
        .from('activity_log')
        .select('*')
        .eq('entity_type', entityType)
        .eq('entity_id', entityId)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        console.error('Error fetching activity log:', error);
      } else {
        setActivities(data || []);
      }
      setIsLoading(false);
    };

    fetchActivities();
  }, [entityType, entityId]);

  if (isLoading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-8 w-8 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activities.length === 0) {
    return (
      <div className="text-center py-6 text-muted-foreground">
        <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No activity recorded yet</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-64">
      <div className="space-y-4 pr-4">
        {activities.map((activity, index) => {
          const Icon = actionIcons[activity.action] || Activity;
          const label = actionLabels[activity.action] || activity.action;
          const isLast = index === activities.length - 1;

          return (
            <div key={activity.id} className="relative flex gap-3">
              {/* Timeline line */}
              {!isLast && (
                <div className="absolute left-4 top-8 w-px h-full bg-border" />
              )}
              
              {/* Icon */}
              <div className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-muted">
                <Icon className="h-4 w-4 text-muted-foreground" />
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{label}</p>
                
                {(activity.old_value || activity.new_value) && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {activity.old_value && (
                      <span className="line-through">{activity.old_value}</span>
                    )}
                    {activity.old_value && activity.new_value && ' → '}
                    {activity.new_value && (
                      <span className="font-medium text-foreground">{activity.new_value}</span>
                    )}
                  </p>
                )}

                <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                  <span>{activity.actor_email || 'System'}</span>
                  <span>•</span>
                  <span>{formatDistanceToNow(new Date(activity.created_at), { addSuffix: true })}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ScrollArea>
  );
};
