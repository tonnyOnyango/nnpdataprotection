import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import { Checkbox } from './ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { complaintCategories, departments, complainantTypes } from '@/types/complaint';
import { addComplaint, uploadAttachment } from '@/lib/complaintStore';
import { useToast } from '@/hooks/use-toast';
import { FileText, Send, User, Building, Calendar, IdCard, Paperclip, Shield } from 'lucide-react';
import { FileUpload } from './FileUpload';

export const ComplaintForm = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [formData, setFormData] = useState({
    complainantName: '',
    complainantEmail: '',
    complainantPhone: '',
    complainantType: '',
    complainantId: '',
    department: '',
    dataController: '',
    category: '',
    description: '',
    dateOfIncident: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const complaintData = {
        ...formData,
        complainantType: formData.complainantType as 'student' | 'staff' | 'alumni' | 'other',
      };
      const newComplaint = await addComplaint(complaintData);
      
      // Upload files if any
      if (files.length > 0) {
        for (const file of files) {
          try {
            await uploadAttachment(newComplaint.id, file);
          } catch (error) {
            console.error('Error uploading file:', error);
          }
        }
      }
      
      toast({
        title: 'Complaint Submitted Successfully',
        description: 'Your complaint has been received and will be reviewed by the Data Protection Officer.',
      });
      navigate('/');
    } catch (error) {
      console.error('Error submitting complaint:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit complaint. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Complainant Information */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <User className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Your Information</h3>
            <p className="text-sm text-muted-foreground">
              Provide your contact details for case updates
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Full Name *</Label>
            <Input
              id="name"
              placeholder="Enter your full name"
              value={formData.complainantName}
              onChange={e => handleChange('complainantName', e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email Address *</Label>
            <Input
              id="email"
              type="email"
              placeholder="your.email@example.com"
              value={formData.complainantEmail}
              onChange={e => handleChange('complainantEmail', e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone Number *</Label>
            <Input
              id="phone"
              placeholder="+254 7XX XXX XXX"
              value={formData.complainantPhone}
              onChange={e => handleChange('complainantPhone', e.target.value)}
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="complainantType">I am a *</Label>
            <Select
              value={formData.complainantType}
              onValueChange={value => handleChange('complainantType', value)}
              required
            >
              <SelectTrigger>
                <SelectValue placeholder="Select your role" />
              </SelectTrigger>
              <SelectContent>
                {complainantTypes.map(type => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {formData.complainantType && formData.complainantType !== 'external' && (
            <div className="space-y-2">
              <Label htmlFor="complainantId" className="flex items-center gap-2">
                <IdCard className="h-4 w-4" />
                Student/Staff ID {formData.complainantType !== 'other' && '*'}
              </Label>
              <Input
                id="complainantId"
                placeholder="e.g., NNP/2023/001 or STAFF/HR/001"
                value={formData.complainantId}
                onChange={e => handleChange('complainantId', e.target.value)}
                required={formData.complainantType !== 'other' && formData.complainantType !== 'external'}
              />
            </div>
          )}

          {formData.complainantType !== 'external' && (
            <div className="space-y-2">
              <Label htmlFor="department">Department {formData.complainantType !== 'other' && '*'}</Label>
              <Select
                value={formData.department}
                onValueChange={value => handleChange('department', value)}
                required={formData.complainantType !== 'other' && formData.complainantType !== 'external'}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select your department" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map(dept => (
                    <SelectItem key={dept} value={dept}>
                      {dept}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </div>

      {/* Data Controller / Entity Information */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Entity Involved</h3>
            <p className="text-sm text-muted-foreground">
              The department or office you are filing the complaint against
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dataController">Department/Office Name *</Label>
          <Input
            id="dataController"
            placeholder="e.g., Examinations, Student Affairs, Administration"
            value={formData.dataController}
            onChange={e => handleChange('dataController', e.target.value)}
            required
          />
        </div>
      </div>

      {/* Complaint Details */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Complaint Details</h3>
            <p className="text-sm text-muted-foreground">
              Describe the data protection violation
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category">Complaint Category *</Label>
              <Select
                value={formData.category}
                onValueChange={value => handleChange('category', value)}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {complaintCategories.map(category => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dateOfIncident" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                Date of Incident *
              </Label>
              <Input
                id="dateOfIncident"
                type="date"
                value={formData.dateOfIncident}
                onChange={e => handleChange('dateOfIncident', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Detailed Description *</Label>
            <Textarea
              id="description"
              placeholder="Provide a detailed description of the data protection violation, including any evidence or documentation you may have..."
              rows={6}
              value={formData.description}
              onChange={e => handleChange('description', e.target.value)}
              required
            />
            <p className="text-xs text-muted-foreground">
              Include dates, actions taken, and any communication with the data controller
            </p>
          </div>
        </div>
      </div>

      {/* Supporting Documents */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Paperclip className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Supporting Documents (Optional)</h3>
            <p className="text-sm text-muted-foreground">
              Attach any evidence or relevant documentation
            </p>
          </div>
        </div>

        <FileUpload 
          files={files} 
          onFilesChange={setFiles} 
          disabled={isSubmitting} 
        />
      </div>

      {/* Consent & Legal Notice */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Consent & Declaration</h3>
            <p className="text-sm text-muted-foreground">
              Required under the Data Protection Act, 2019
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg border border-muted bg-muted/30 p-4">
            <p className="text-sm text-muted-foreground leading-relaxed">
              By submitting this complaint, your personal data will be processed by the Data Protection Officer 
              for the purpose of investigating and resolving your complaint. Your data will be handled in accordance 
              with our{' '}
              <Link to="/privacy" className="font-medium text-primary hover:underline">
                Privacy Notice
              </Link>{' '}
              and the Data Protection Act, 2019 (Kenya).
            </p>
          </div>

          <div className="flex items-start gap-3">
            <Checkbox
              id="consent"
              checked={consentGiven}
              onCheckedChange={(checked) => setConsentGiven(checked === true)}
              className="mt-1"
            />
            <Label htmlFor="consent" className="text-sm leading-relaxed cursor-pointer">
              I consent to the processing of my personal data for the purpose of handling this complaint. 
              I confirm that the information provided is true and accurate to the best of my knowledge, 
              and I understand that I may exercise my data subject rights as outlined in the{' '}
              <Link to="/privacy" className="font-medium text-primary hover:underline">
                Privacy Notice
              </Link>.
            </Label>
          </div>

          <p className="text-xs text-muted-foreground">
            You may withdraw your consent at any time by contacting our DPO at{' '}
            <a href="mailto:dataprotection@nyamirapoly.ac.ke" className="text-primary hover:underline">
              dataprotection@nyamirapoly.ac.ke
            </a>
          </p>
        </div>
      </div>

      <Button
        type="submit"
        variant="hero"
        size="xl"
        className="w-full"
        disabled={isSubmitting || !consentGiven}
      >
        {isSubmitting ? (
          'Submitting...'
        ) : (
          <>
            <Send className="h-5 w-5" />
            Submit Complaint
          </>
        )}
      </Button>

      {!consentGiven && (
        <p className="text-center text-sm text-muted-foreground">
          Please provide your consent above to submit this complaint.
        </p>
      )}
    </form>
  );
};
