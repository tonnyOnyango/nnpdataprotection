import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ClipboardList, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface NewDSARNotificationProps {
  request: {
    id: string;
    full_name: string;
    request_type: string;
    created_at: string;
  };
  onView: (id: string) => void;
  onDismiss: () => void;
}

const requestTypeLabels: Record<string, string> = {
  access: 'Access Request',
  rectification: 'Rectification',
  erasure: 'Erasure',
  restriction: 'Restriction',
  portability: 'Data Portability',
  objection: 'Objection',
};

export const NewDSARNotification = ({ request, onView, onDismiss }: NewDSARNotificationProps) => {
  return (
    <Card className="fixed bottom-4 right-4 z-50 w-80 animate-slide-up border-2 border-blue-500/50 bg-background shadow-xl">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 text-blue-600 dark:text-blue-400">
            <ClipboardList className="h-5 w-5" />
            <span className="font-semibold">New DSAR Request</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            onClick={onDismiss}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <div className="mt-3 space-y-1">
          <p className="font-medium">{request.full_name}</p>
          <p className="text-sm text-muted-foreground">
            {requestTypeLabels[request.request_type] || request.request_type}
          </p>
          <p className="text-xs text-muted-foreground">
            {formatDistanceToNow(new Date(request.created_at), { addSuffix: true })}
          </p>
        </div>

        <div className="mt-4 flex gap-2">
          <Button size="sm" onClick={() => onView(request.id)} className="flex-1">
            View Details
          </Button>
          <Button size="sm" variant="outline" onClick={onDismiss}>
            Dismiss
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
