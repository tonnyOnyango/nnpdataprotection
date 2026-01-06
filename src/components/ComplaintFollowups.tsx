import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { MessageSquare, Paperclip, Send, User, Shield, FileText, Image, File, X, Upload } from 'lucide-react';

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

interface ComplaintFollowupsProps {
  complaintId: string;
  complainantEmail: string;
}

const MAX_FILES = 3;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ACCEPTED_TYPES = [
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain'
];

export const ComplaintFollowups = ({ complaintId, complainantEmail }: ComplaintFollowupsProps) => {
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
      // Fetch followups
      const { data: followupsData, error: followupsError } = await supabase
        .from('complaint_followups')
        .select('*')
        .eq('complaint_id', complaintId)
        .order('created_at', { ascending: true });

      if (followupsError) throw followupsError;

      // Fetch attachments for each followup
      if (followupsData && followupsData.length > 0) {
        const followupIds = followupsData.map(f => f.id);
        const { data: attachmentsData, error: attachmentsError } = await supabase
          .from('complaint_followup_attachments')
          .select('*')
          .in('followup_id', followupIds);

        if (attachmentsError) throw attachmentsError;

        // Map attachments to their followups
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

  const validateFile = (file: File): string | null => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return `${file.name}: File type not supported`;
    }
    if (file.size > MAX_FILE_SIZE) {
      return `${file.name}: File size exceeds 10MB limit`;
    }
    return null;
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(e.target.files || []);
    
    if (files.length + selectedFiles.length > MAX_FILES) {
      toast.error(`Maximum ${MAX_FILES} files allowed`);
      return;
    }

    const validFiles: File[] = [];
    for (const file of selectedFiles) {
      const error = validateFile(file);
      if (error) {
        toast.error(error);
      } else {
        validFiles.push(file);
      }
    }

    setFiles(prev => [...prev, ...validFiles]);
    e.target.value = '';
  };

  const removeFile = (index: number) => {
    setFiles(prev => prev.filter((_, i) => i !== index));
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
      toast.error('Please enter a message');
      return;
    }

    setIsSubmitting(true);

    try {
      // Create followup record
      const { data: followupData, error: followupError } = await supabase
        .from('complaint_followups')
        .insert({
          complaint_id: complaintId,
          message: message.trim(),
          sender_type: 'complainant'
        })
        .select()
        .single();

      if (followupError) throw followupError;

      // Upload files and create attachment records
      if (files.length > 0 && followupData) {
        for (const file of files) {
          const fileExt = file.name.split('.').pop();
          const fileName = `${followupData.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

          const { error: uploadError } = await supabase.storage
            .from('complaint-attachments')
            .upload(fileName, file);

          if (uploadError) {
            console.error('File upload error:', uploadError);
            continue;
          }

          await supabase
            .from('complaint_followup_attachments')
            .insert({
              followup_id: followupData.id,
              file_name: file.name,
              file_path: fileName,
              file_size: file.size,
              mime_type: file.type
            });
        }
      }

      toast.success('Follow-up message sent successfully');
      setMessage('');
      setFiles([]);
      fetchFollowups();
    } catch (error) {
      console.error('Error submitting followup:', error);
      toast.error('Failed to send follow-up message');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getAttachmentUrl = (filePath: string) => {
    const { data } = supabase.storage.from('complaint-attachments').getPublicUrl(filePath);
    return data.publicUrl;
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
                
                {/* Attachments */}
                {followup.attachments && followup.attachments.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {followup.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={getAttachmentUrl(att.file_path)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xs text-primary hover:underline"
                      >
                        {getFileIcon(att.mime_type)}
                        <span>{att.file_name}</span>
                        <span className="text-muted-foreground">({formatFileSize(att.file_size)})</span>
                      </a>
                    ))}
                  </div>
                )}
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
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
            />
          </div>

          {/* File upload */}
          <div className="space-y-2">
            <Label>Attach Documents (Optional)</Label>
            <div className="flex items-center gap-2">
              <label className="cursor-pointer">
                <input
                  type="file"
                  className="hidden"
                  multiple
                  accept={ACCEPTED_TYPES.join(',')}
                  onChange={handleFileChange}
                  disabled={files.length >= MAX_FILES}
                />
                <div className="flex items-center gap-2 px-3 py-2 text-sm border rounded-md hover:bg-muted/50 transition-colors">
                  <Upload className="h-4 w-4" />
                  <span>Add Files</span>
                </div>
              </label>
              <span className="text-xs text-muted-foreground">
                Max {MAX_FILES} files, 10MB each
              </span>
            </div>

            {/* Selected files list */}
            {files.length > 0 && (
              <div className="space-y-2 mt-2">
                {files.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 bg-muted/30 rounded-md"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {getFileIcon(file.type)}
                      <span className="text-sm truncate">{file.name}</span>
                      <span className="text-xs text-muted-foreground shrink-0">
                        ({formatFileSize(file.size)})
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => removeFile(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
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
