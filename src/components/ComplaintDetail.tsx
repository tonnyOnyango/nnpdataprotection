import { useState } from 'react';
import { Complaint, ComplaintStatus, complainantTypes, departments } from '@/types/complaint';
import { StatusBadge } from './StatusBadge';
import { Button } from './ui/button';
import { Textarea } from './ui/textarea';
import { Label } from './ui/label';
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
import { updateComplaintStatus } from '@/lib/complaintStore';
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
} from 'lucide-react';

interface ComplaintDetailProps {
  complaint: Complaint;
  open: boolean;
  onClose: () => void;
  onUpdate: () => void;
}

export const ComplaintDetail = ({ complaint, open, onClose, onUpdate }: ComplaintDetailProps) => {
  const { toast } = useToast();
  const [status, setStatus] = useState<ComplaintStatus>(complaint.status);
  const [adminNotes, setAdminNotes] = useState(complaint.adminNotes || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      await updateComplaintStatus(complaint.id, status, adminNotes);
      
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
          <DialogTitle className="flex items-center gap-3 font-serif">
            <span>Complaint #{complaint.id}</span>
            <StatusBadge status={complaint.status} />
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

          {/* Admin Actions */}
          <div className="space-y-4 rounded-lg border-2 border-primary/20 bg-primary/5 p-4">
            <h4 className="font-serif font-semibold">DPO Actions</h4>
            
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
