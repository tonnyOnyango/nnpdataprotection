import { Bell, Eye, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDistanceToNow } from "date-fns";

interface NewComplaintNotificationProps {
  complaint: {
    id: string;
    complainant_name: string;
    category: string;
    created_at: string;
  };
  onView: (id: string) => void;
  onDismiss: () => void;
}

export const NewComplaintNotification = ({
  complaint,
  onView,
  onDismiss,
}: NewComplaintNotificationProps) => {
  return (
    <Card className="fixed bottom-4 right-4 w-80 shadow-lg border-primary/20 animate-in slide-in-from-right duration-300 z-50">
      <CardContent className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex-shrink-0 w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
            <Bell className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h4 className="font-semibold text-sm">New Complaint</h4>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 -mt-1 -mr-1"
                onClick={onDismiss}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-sm text-muted-foreground truncate">
              {complaint.complainant_name}
            </p>
            <p className="text-xs text-muted-foreground capitalize">
              {complaint.category.replace(/_/g, ' ')}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {formatDistanceToNow(new Date(complaint.created_at), { addSuffix: true })}
            </p>
            <Button
              size="sm"
              className="mt-2 gap-1"
              onClick={() => onView(complaint.id)}
            >
              <Eye className="h-3 w-3" />
              View Details
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
