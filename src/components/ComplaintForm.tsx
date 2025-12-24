import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Label } from './ui/label';
import { Textarea } from './ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { complaintCategories } from '@/types/complaint';
import { addComplaint } from '@/lib/complaintStore';
import { useToast } from '@/hooks/use-toast';
import { FileText, Send, User, Building, Calendar } from 'lucide-react';

export const ComplaintForm = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    complainantName: '',
    complainantEmail: '',
    complainantPhone: '',
    dataController: '',
    category: '',
    description: '',
    dateOfIncident: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    try {
      addComplaint(formData);
      toast({
        title: 'Complaint Submitted Successfully',
        description: 'Your complaint has been received and will be reviewed by a Data Protection Officer.',
      });
      navigate('/');
    } catch (error) {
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

          <div className="space-y-2 md:col-span-2">
            <Label htmlFor="phone">Phone Number *</Label>
            <Input
              id="phone"
              placeholder="+254 7XX XXX XXX"
              value={formData.complainantPhone}
              onChange={e => handleChange('complainantPhone', e.target.value)}
              required
            />
          </div>
        </div>
      </div>

      {/* Data Controller Information */}
      <div className="card-elevated p-6">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Building className="h-5 w-5" />
          </div>
          <div>
            <h3 className="font-serif text-lg font-semibold">Data Controller</h3>
            <p className="text-sm text-muted-foreground">
              The organization you are filing the complaint against
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dataController">Organization Name *</Label>
          <Input
            id="dataController"
            placeholder="Enter the organization name"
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

      {/* Legal Notice */}
      <div className="rounded-lg border border-primary/20 bg-primary/5 p-4">
        <p className="text-sm text-foreground">
          <strong>Declaration:</strong> By submitting this complaint, I confirm that the
          information provided is true and accurate to the best of my knowledge. I
          understand that this complaint will be processed under the provisions of the
          Data Protection Act, 2019.
        </p>
      </div>

      <Button
        type="submit"
        variant="hero"
        size="xl"
        className="w-full"
        disabled={isSubmitting}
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
    </form>
  );
};
