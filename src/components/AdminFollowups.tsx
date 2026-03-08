import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { MessageSquare, Send, User, Shield, FileText, Image, File, Download } from 'lucide-react';
import { FileUpload } from '@/components/FileUpload';
import { sendNotification, formatReferenceId } from '@/lib/notificationService';

interface Followup {
  id: string;
  complaint_id: string;
  message: string;
  sender_type: string;
  created_at: string;
  attachments?: FollowupAttachment[];
}

interface FollowupAttachment {
  id: string;
  followup_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  mime_type: string;
  created_at: string;
}

interface AdminFollowupsProps {
  complaintId: string;
  complainantEmail?: string;
  complainantName?: string;
}

export const AdminFollowups = ({ complaintId, complainantEmail, complainantName }: AdminFollowupsProps) => {
  const [followups, setFollowups] = useState<Followup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    fetchFollowups();
  }, [complaintId]);

  const fetchFollowups = async () => {
    try {
      const { data: followupsData, error: followupsError } = await supabase
        .from('complaint_followups')
        .select('*')
        .eq('complaint_id', complaintId)
        .order('created_at', { ascending: true });

      if (followupsError) throw followupsError;

      if (followupsData && followupsData.length > 0) {
        const followupIds = followupsData.map(f => f.id);
        const { data: attachmentsData, error: attachmentsError } = await supabase
          .from('complaint_followup_attachments')
          .select('*')
          .in('followup_id', followupIds);

        if (attachmentsError) throw attachmentsError;

        const followupsWithAttachments = followupsData.map(f => ({
          ...f,
          attachments: attachmentsData?.filter(a => a.followup_id === f.id) || []
        }));

        setFollowups(followupsWithAttachments);
      } else {
        setFollowups([]);
      }
    } catch (error) {
      console.error('Error fetching followups:', error);
      toast.error('Failed to load follow-up messages');
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <Image className="h-4 w-4" />;
    if (mimeType === 'application/pdf') return <FileText className="h-4 w-4" />;
    return <File className="h-4 w-4" />;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!message.trim()) {
      toast.error('Please enter a response message');
      return;
    }

    setIsSubmitting(true);

    try {
      const { data: followupData, error: followupError } = await supabase
        .from('complaint_followups')
        .insert({
          complaint_id: complaintId,
          message: message.trim(),
          sender_type: 'admin'
        })
        .select()
        .single();

      if (followupError) throw followupError;

      // Upload files if any
      if (files.length > 0) {
        for (const file of files) {
          const fileExt = file.name.split('.').pop();
          const filePath = `followups/${followupData.id}/${crypto.randomUUID()}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from('complaint-attachments')
            .upload(filePath, file);

          if (uploadError) {
            console.error('Error uploading file:', uploadError);
            continue;
          }

          await supabase.from('complaint_followup_attachments').insert({
            followup_id: followupData.id,
            file_name: file.name,
            file_path: filePath,
            file_size: file.size,
            mime_type: file.type
          });
        }
      }

      toast.success('Response sent successfully');

      // Send email notification to complainant
      if (complainantEmail && complainantName) {
        sendNotification(
          'followup_response',
          complainantEmail,
          complainantName,
          {
            referenceId: formatReferenceId(complaintId),
            messagePreview: message.trim().substring(0, 200),
          }
        ).catch((err) => console.error('Failed to send followup notification:', err));
      }

      setMessage('');
      setFiles([]);
      fetchFollowups();
    } catch (error) {
      console.error('Error submitting response:', error);
      toast.error('Failed to send response');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAttachmentUrl = async (filePath: string): Promise<string> => {
    const { data, error } = await supabase.storage
      .from('complaint-attachments')
      .createSignedUrl(filePath, 3600); // 1 hour expiry
    if (error || !data) {
      console.error('Error getting signed URL:', error);
      return '';
    }
    return data.signedUrl;
  };

  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});

  // Generate signed URLs for all attachments when followups change
  useEffect(() => {
    const generateUrls = async () => {
      const urls: Record<string, string> = {};
      for (const followup of followups) {
        if (followup.attachments) {
          for (const att of followup.attachments) {
            const url = await getAttachmentUrl(att.file_path);
            urls[att.id] = url;
          }
        }
      }
      setAttachmentUrls(urls);
    };
    if (followups.length > 0) {
      generateUrls();
    }
  }, [followups]);

  if (isLoading) {
    return (
      <div className="rounded-lg border border-border p-4">
        <p className="text-sm text-muted-foreground">Loading follow-up messages...</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border p-4">
      <h4 className="mb-4 flex items-center gap-2 font-medium">
        <MessageSquare className="h-4 w-4 text-primary" />
        Follow-up Messages
        {followups.length > 0 && (
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs text-primary">
            {followups.length}
          </span>
        )}
      </h4>

      {/* Messages list */}
      {followups.length > 0 ? (
        <div className="mb-4 max-h-64 space-y-3 overflow-y-auto">
          {followups.map((followup) => (
            <div
              key={followup.id}
              className={`rounded-lg border p-3 ${
                followup.sender_type === 'admin'
                  ? 'border-primary/30 bg-primary/5'
                  : 'border-border bg-muted/30'
              }`}
            >
              <div className="mb-2 flex items-center gap-2">
                {followup.sender_type === 'admin' ? (
                  <Shield className="h-3.5 w-3.5 text-primary" />
                ) : (
                  <User className="h-3.5 w-3.5 text-muted-foreground" />
                )}
                <span className="text-xs font-medium">
                  {followup.sender_type === 'admin' ? 'DPO Response' : 'Complainant'}
                </span>
                <span className="ml-auto text-xs text-muted-foreground">
                  {format(new Date(followup.created_at), 'PPP p')}
                </span>
              </div>
              <p className="text-sm whitespace-pre-wrap">{followup.message}</p>
              
              {/* Attachments */}
              {followup.attachments && followup.attachments.length > 0 && (
                <div className="mt-2 space-y-1">
                    {followup.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={attachmentUrls[att.id] || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs text-primary hover:underline"
                      >
                        {getFileIcon(att.mime_type)}
                        <span>{att.file_name}</span>
                        <span className="text-muted-foreground">({formatFileSize(att.file_size)})</span>
                        <Download className="h-3 w-3" />
                      </a>
                    ))}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mb-4 text-sm text-muted-foreground">No follow-up messages yet.</p>
      )}

      {/* Response form */}
      <form onSubmit={handleSubmit} className="space-y-3 border-t pt-3">
        <div className="space-y-2">
          <Label htmlFor="admin-response">Send Response to Complainant</Label>
          <Textarea
            id="admin-response"
            placeholder="Type your response to the complainant..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={2}
          />
        </div>
        <div className="space-y-2">
          <Label>Attachments (optional)</Label>
          <FileUpload files={files} onFilesChange={setFiles} disabled={isSubmitting} />
        </div>
        <Button type="submit" size="sm" disabled={isSubmitting || !message.trim()}>
          {isSubmitting ? (
            'Sending...'
          ) : (
            <>
              <Send className="mr-2 h-3.5 w-3.5" />
              Send Response
            </>
          )}
        </Button>
      </form>
    </div>
  );
};
