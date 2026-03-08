import { useState, useEffect } from 'react';
import { Complaint, ComplaintStatus, ComplaintPriority, complainantTypes, priorityLevels, ComplaintAttachment, TeamMember } from '@/types/complaint';
import { StatusBadge } from './StatusBadge';
import { PriorityBadge } from './PriorityBadge';
import { DeadlineBadge } from './DeadlineBadge';
import { AdminFollowups } from './AdminFollowups';
import { ActivityTimeline } from './ActivityTimeline';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
import { Avatar, AvatarFallback } from './ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './ui/collapsible';
import { updateComplaintStatus, updateComplaintAssignment, getComplaintAttachments, getAttachmentSignedUrl, getTeamMembers } from '@/lib/complaintStore';
import { logActivity } from '@/lib/activityLogger';
import { sendNotification, formatReferenceId } from '@/lib/notificationService';
import { exportSingleComplaintToPDF } from '@/lib/exportUtils';
import { useToast } from '@/hooks/use-toast';
import { toast as sonnerToast } from 'sonner';
import {
  User,
  Mail,
  Phone,
  Building,
  Calendar,
  FileText,
  Clock,
  Save,
  GraduationCap,
  IdCard,
  FileDown,
  Paperclip,
  Image,
  File,
  Download,
  AlertTriangle,
  Activity,
  ChevronDown,
  UserPlus,
} from 'lucide-react';

interface ComplaintDetailProps {
  complaint: Complaint;
  open: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

// Get initials from name
const getInitials = (name: string): string => {
  return name
    .split(' ')
    .map(n => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
};

export const ComplaintDetail = ({ complaint, open, onClose, onUpdate }: ComplaintDetailProps) => {
  const { toast } = useToast();
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [priority, setPriority] = useState<ComplaintPriority>(complaint.priority);
  const [adminNotes, setAdminNotes] = useState(complaint.adminNotes || '');
  const [assignedTo, setAssignedTo] = useState<string>(complaint.assignedTo || 'unassigned');
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [attachments, setAttachments] = useState<ComplaintAttachment[]>([]);
  const [loadingAttachments, setLoadingAttachments] = useState(false);
  const [attachmentUrls, setAttachmentUrls] = useState<Record<string, string>>({});
  const [activityOpen, setActivityOpen] = useState(false);
  useEffect(() => {
    if (open && complaint.id) {
      setLoadingAttachments(true);
      getComplaintAttachments(complaint.id)
        .then(async (atts) => {
          setAttachments(atts);
          // Generate signed URLs for all attachments
          const urls: Record<string, string> = {};
          for (const att of atts) {
            const url = await getAttachmentSignedUrl(att.filePath);
            urls[att.id] = url;
          }
          setAttachmentUrls(urls);
        })
        .finally(() => setLoadingAttachments(false));
      
      // Load team members for assignment dropdown
      getTeamMembers().then(setTeamMembers);
    }
  }, [open, complaint.id]);

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return <Image className="h-4 w-4 text-primary" />;
    if (mimeType === 'application/pdf') return <FileText className="h-4 w-4 text-destructive" />;
    return <File className="h-4 w-4 text-muted-foreground" />;
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      const oldStatus = complaint.status;
      const oldPriority = complaint.priority;
      const oldAssignedTo = complaint.assignedTo;
      
      await updateComplaintStatus(complaint.id, status, adminNotes, priority);
      
      // Handle assignment change separately
      if ((assignedTo === 'unassigned' ? '' : assignedTo) !== (oldAssignedTo || '')) {
        await updateComplaintAssignment(complaint.id, assignedTo === 'unassigned' ? null : assignedTo);
        
        const oldAssigneeName = complaint.assignedToName || 'Unassigned';
        const newAssigneeName = teamMembers.find(m => m.id === assignedTo)?.fullName || 'Unassigned';
        
        logActivity({
          entityType: 'complaint',
          entityId: complaint.id,
          action: 'assigned',
          oldValue: oldAssigneeName,
          newValue: newAssigneeName,
        });
      }
      
      // Log activity for status change
      if (oldStatus !== status) {
        logActivity({
          entityType: 'complaint',
          entityId: complaint.id,
          action: 'status_changed',
          oldValue: oldStatus,
          newValue: status,
        });
        
        // Send email notification for status change
        sendNotification(
          'status_updated',
          complaint.complainantEmail,
          complaint.complainantName,
          {
            referenceId: formatReferenceId(complaint.id),
            status: status,
          }
        ).catch((err) => console.error('Failed to send status notification:', err));
      }
      
      // Log activity for priority change
      if (oldPriority !== priority) {
        logActivity({
          entityType: 'complaint',
          entityId: complaint.id,
          action: 'priority_changed',
          oldValue: oldPriority,
          newValue: priority,
        });
      }
      
      // Log activity for note change
      if (adminNotes !== (complaint.adminNotes || '')) {
        logActivity({
          entityType: 'complaint',
          entityId: complaint.id,
          action: 'note_added',
          newValue: adminNotes.slice(0, 100) + (adminNotes.length > 100 ? '...' : ''),
        });
      }
      
      toast({
        title: 'Complaint Updated',
        description: 'The complaint status has been updated successfully.',
      });
      
      onUpdate();
      onClose();
    } catch (error) {
      console.error('Error updating complaint:', error);
      toast({
        title: 'Error',
        description: 'Failed to update complaint. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-KE', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const complainantTypeLabel = complainantTypes.find(t => t.value === complaint.complainantType)?.label || complaint.complainantType;
  const departmentLabel = complaint.department || 'Not specified';

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
        <DialogTitle className="flex items-center gap-3 font-serif flex-wrap">
          <span>Complaint #{complaint.id.slice(0, 8)}</span>
          <StatusBadge status={complaint.status} />
          <PriorityBadge priority={complaint.priority} />
          {complaint.deadlineAt && (
            <DeadlineBadge deadline={complaint.deadlineAt} status={complaint.status} />
          )}
        </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Complainant Info */}
          <div className="rounded-lg border border-border p-4">
            <h4 className="mb-4 flex items-center gap-2 font-medium">
              <User className="h-4 w-4 text-primary" />
              Complainant Information
            </h4>
            <div className="grid gap-3 text-sm md:grid-cols-2">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Name:</span>
                <span className="font-medium">{complaint.complainantName}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span>{complaint.complainantEmail}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground" />
                <span>{complaint.complainantPhone}</span>
              </div>
              {complaint.complainantType && (
                <div className="flex items-center gap-2">
                  <IdCard className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Type:</span>
                  <span className="font-medium">{complainantTypeLabel}</span>
                </div>
              )}
              {complaint.complainantId && (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground">ID Number:</span>
                  <span className="font-medium">{complaint.complainantId}</span>
                </div>
              )}
              {complaint.department && (
                <div className="flex items-center gap-2">
                  <GraduationCap className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Department:</span>
                  <span className="font-medium">{departmentLabel}</span>
                </div>
              )}
            </div>
          </div>

          {/* Data Controller */}
          <div className="rounded-lg border border-border p-4">
            <h4 className="mb-4 flex items-center gap-2 font-medium">
              <Building className="h-4 w-4 text-primary" />
              Data Controller
            </h4>
            <p className="font-medium">{complaint.dataController}</p>
          </div>

          {/* Complaint Details */}
          <div className="rounded-lg border border-border p-4">
            <h4 className="mb-4 flex items-center gap-2 font-medium">
              <FileText className="h-4 w-4 text-primary" />
              Complaint Details
            </h4>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground">Category:</span>
                <span className="font-medium">{complaint.category}</span>
              </div>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Date of Incident:</span>
                <span>{complaint.dateOfIncident}</span>
              </div>
              <div>
                <p className="mb-2 text-muted-foreground">Description:</p>
                <p className="rounded-lg bg-muted/50 p-3">{complaint.description}</p>
              </div>
            </div>
          </div>

          {/* Timeline */}
          <div className="rounded-lg border border-border p-4">
            <h4 className="mb-4 flex items-center gap-2 font-medium">
              <Clock className="h-4 w-4 text-primary" />
              Timeline
            </h4>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Submitted:</span>
                <span>{formatDate(complaint.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Last Updated:</span>
                <span>{formatDate(complaint.updatedAt)}</span>
              </div>
            </div>
          </div>

          {/* Attachments */}
          <div className="rounded-lg border border-border p-4">
            <h4 className="mb-4 flex items-center gap-2 font-medium">
              <Paperclip className="h-4 w-4 text-primary" />
              Attachments
            </h4>
            {loadingAttachments ? (
              <p className="text-sm text-muted-foreground">Loading attachments...</p>
            ) : attachments.length === 0 ? (
              <p className="text-sm text-muted-foreground">No attachments</p>
            ) : (
              <ul className="space-y-2">
                {attachments.map((attachment) => (
                  <li
                    key={attachment.id}
                    className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      {getFileIcon(attachment.mimeType)}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{attachment.fileName}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(attachment.fileSize)}
                        </p>
                      </div>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      asChild
                      className="h-8 w-8 shrink-0"
                    >
                      <a
                        href={attachmentUrls[attachment.id] || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={attachment.fileName}
                      >
                        <Download className="h-4 w-4" />
                      </a>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Follow-up Messages */}
          <AdminFollowups complaintId={complaint.id} complainantEmail={complaint.complainantEmail} complainantName={complaint.complainantName} />

          {/* Activity Log */}
          <Collapsible open={activityOpen} onOpenChange={setActivityOpen}>
            <div className="rounded-lg border border-border p-4">
              <CollapsibleTrigger asChild>
                <button className="flex w-full items-center justify-between">
                  <h4 className="flex items-center gap-2 font-medium">
                    <Activity className="h-4 w-4 text-primary" />
                    Activity History
                  </h4>
                  <ChevronDown className={`h-4 w-4 transition-transform ${activityOpen ? 'rotate-180' : ''}`} />
                </button>
              </CollapsibleTrigger>
              <CollapsibleContent className="pt-4">
                <ActivityTimeline entityType="complaint" entityId={complaint.id} />
              </CollapsibleContent>
            </div>
          </Collapsible>

          <div className="space-y-4 rounded-lg border-2 border-primary/20 bg-primary/5 p-4">
            <h4 className="font-serif font-semibold">DPO Actions</h4>
            
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="status">Update Status</Label>
                <Select value={status} onValueChange={(v) => setStatus(v as ComplaintStatus)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pending Review</SelectItem>
                    <SelectItem value="reviewing">Under Review</SelectItem>
                    <SelectItem value="resolved">Resolved</SelectItem>
                    <SelectItem value="rejected">Rejected</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="priority">Priority Level</Label>
                <Select value={priority} onValueChange={(v) => setPriority(v as ComplaintPriority)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {priorityLevels.map((p) => (
                      <SelectItem key={p.value} value={p.value}>
                        <div className="flex items-center gap-2">
                          <AlertTriangle className={`h-3 w-3 ${
                            p.value === 'urgent' ? 'text-red-500' :
                            p.value === 'high' ? 'text-amber-500' :
                            p.value === 'medium' ? 'text-blue-500' : 'text-muted-foreground'
                          }`} />
                          {p.label}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Assignment Dropdown */}
            <div className="space-y-2">
              <Label htmlFor="assignee" className="flex items-center gap-2">
                <UserPlus className="h-4 w-4" />
                Assign To
              </Label>
              <Select value={assignedTo} onValueChange={setAssignedTo}>
                <SelectTrigger>
                  <SelectValue placeholder="Select team member..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unassigned">
                    <span className="text-muted-foreground">Unassigned</span>
                  </SelectItem>
                  {teamMembers.map((member) => (
                    <SelectItem key={member.id} value={member.id}>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-5 w-5">
                          <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                            {getInitials(member.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        {member.fullName}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes">Admin Notes</Label>
              <Textarea
                id="notes"
                placeholder="Add internal notes about this complaint..."
                rows={3}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => {
                  exportSingleComplaintToPDF(complaint);
                  sonnerToast.success('PDF report downloaded');
                }}
                className="flex-1 gap-2"
              >
                <FileDown className="h-4 w-4" />
                Export PDF
              </Button>
              <Button
                onClick={handleSave}
                disabled={isSaving}
                className="flex-1"
              >
                <Save className="h-4 w-4" />
                {isSaving ? 'Saving...' : 'Save Changes'}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
