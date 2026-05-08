import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { MessageSquare, Send, User, Shield } from 'lucide-react';
import { getComplaintFollowups, submitComplainantFollowup } from '@/lib/trackingService';

interface Followup {
  id: string;
  message: string;
  sender_type: string;
  created_at: string;
}

interface ComplaintFollowupsProps {
  complaintId: string;
  complainantEmail: string;
}

export const ComplaintFollowups = ({ complaintId, complainantEmail }: ComplaintFollowupsProps) => {
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchFollowups();
  }, [complaintId, complainantEmail]);

  const fetchFollowups = async () => {
    try {
      const data = await getComplaintFollowups(complaintId, complainantEmail);
      setFollowups(data);
    } catch (error) {
      console.error('Error fetching followups:', error);
      toast.error('Failed to load follow-up messages');
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!message.trim()) {
      toast.error('Please enter a message');
      return;
    }

    setIsSubmitting(true);

    try {
      await submitComplainantFollowup(complaintId, complainantEmail, message.trim());
      toast.success('Follow-up message sent successfully');
      setMessage('');
      fetchFollowups();
    } catch (error) {
      console.error('Error submitting followup:', error);
      toast.error('Failed to send follow-up message');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Loading follow-up messages...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="h-5 w-5" />
          Follow-up Messages
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Existing followups */}
        {followups.length > 0 ? (
          <div className="space-y-4 max-h-96 overflow-y-auto">
            {followups.map((followup) => (
              <div
                key={followup.id}
                className={`rounded-lg border p-4 ${
                  followup.sender_type === 'admin'
                    ? 'bg-primary/5 border-primary/20'
                    : 'bg-muted/30 border-border'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {followup.sender_type === 'admin' ? (
                    <Shield className="h-4 w-4 text-primary" />
                  ) : (
                    <User className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span className="text-sm font-medium">
                    {followup.sender_type === 'admin' ? 'DPO Response' : 'You'}
                  </span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {format(new Date(followup.created_at), 'PPP p')}
                  </span>
                </div>
                <p className="text-sm whitespace-pre-wrap">{followup.message}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground text-sm">
            No follow-up messages yet. Send a message below to add additional information.
          </div>
        )}

        {/* New followup form */}
        <form onSubmit={handleSubmit} className="space-y-4 border-t pt-4">
          <div className="space-y-2">
            <Label htmlFor="followup-message">Add Follow-up Message</Label>
            <Textarea
              id="followup-message"
              placeholder="Provide additional information or ask questions about your complaint..."
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 5000))}
              maxLength={5000}
              rows={3}
            />
            <p className="text-xs text-muted-foreground text-right">{message.length}/5000</p>
          </div>

          <Button type="submit" disabled={isSubmitting || !message.trim()}>
            {isSubmitting ? (
              'Sending...'
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" />
                Send Follow-up
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
};
