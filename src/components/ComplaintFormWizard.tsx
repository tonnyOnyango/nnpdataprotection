import { useState, useEffect, useCallback } from 'react';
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
import { Alert, AlertDescription } from './ui/alert';
import { complaintCategories, departments, complainantTypes } from '@/types/complaint';
import { addComplaint, uploadAttachment } from '@/lib/complaintStore';
import { supabase } from '@/integrations/supabase/client';
import { sendNotification, formatReferenceId } from '@/lib/notificationService';
import { useToast } from '@/hooks/use-toast';
import { 
  FileText, Send, User, Building, Calendar, IdCard, Paperclip, Shield,
  ChevronLeft, ChevronRight, Check, Save, Trash2, Info
} from 'lucide-react';
import { FileUpload } from './FileUpload';
import { cn } from '@/lib/utils';

const DRAFT_STORAGE_KEY = 'complaint_form_draft';
const DRAFT_STEP_KEY = 'complaint_form_step';

const STEPS = [
  { id: 1, title: 'Your Info', icon: User },
  { id: 2, title: 'Entity', icon: Building },
  { id: 3, title: 'Details', icon: FileText },
  { id: 4, title: 'Documents', icon: Paperclip },
  { id: 5, title: 'Submit', icon: Shield },
];

import { z as zod } from 'zod';

const draftSchema = zod.object({
  complainantName: zod.string().max(100).optional().default(''),
  complainantEmail: zod.string().max(255).optional().default(''),
  complainantPhone: zod.string().max(20).optional().default(''),
  complainantType: zod.string().max(50).optional().default(''),
  complainantId: zod.string().max(50).optional().default(''),
  department: zod.string().max(100).optional().default(''),
  dataController: zod.string().max(200).optional().default(''),
  category: zod.string().max(100).optional().default(''),
  description: zod.string().max(5000).optional().default(''),
  dateOfIncident: zod.string().max(20).optional().default(''),
});

const defaultDraft = {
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
};

const getInitialFormData = () => {
  try {
    // Clean up any legacy localStorage drafts that may contain PII (national ID, etc.)
    try { localStorage.removeItem(DRAFT_STORAGE_KEY); localStorage.removeItem(DRAFT_STEP_KEY); } catch {}
    const saved = sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      const result = draftSchema.safeParse(parsed);
      if (result.success) {
        return { ...defaultDraft, ...result.data };
      }
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    }
  } catch (e) {
    console.error('Error loading draft:', e);
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  }
  return defaultDraft;
};

const getInitialStep = () => {
  try {
    const saved = sessionStorage.getItem(DRAFT_STEP_KEY);
    if (saved) {
      const step = parseInt(saved, 10);
      if (step >= 1 && step <= STEPS.length) return step;
    }
  } catch (e) {
    console.error('Error loading step:', e);
  }
  return 1;
};

export const ComplaintFormWizard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(getInitialStep);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [consentGiven, setConsentGiven] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [formData, setFormData] = useState(getInitialFormData);
  const [hasDraft, setHasDraft] = useState(() => !!sessionStorage.getItem(DRAFT_STORAGE_KEY));
  const [lastSaved, setLastSaved] = useState<Date | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(false);

  // Auto-save to sessionStorage when formData or step changes
  useEffect(() => {
    try {
      sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formData));
      sessionStorage.setItem(DRAFT_STEP_KEY, currentStep.toString());
      setLastSaved(new Date());
      setHasDraft(true);
    } catch (e) {
      console.error('Error saving draft:', e);
    }
  }, [formData, currentStep]);

  const clearDraft = useCallback(() => {
    sessionStorage.removeItem(DRAFT_STORAGE_KEY);
    sessionStorage.removeItem(DRAFT_STEP_KEY);
    setHasDraft(false);
    setFormData({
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
    setCurrentStep(1);
    setConsentGiven(false);
    setFiles([]);
    toast({
      title: 'Draft Cleared',
      description: 'Your saved progress has been removed.',
    });
  }, [toast]);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const validateStep = (step: number): boolean => {
    switch (step) {
      case 1:
        if (isAnonymous) {
          // Anonymous mode: no identifiers collected. Nothing to validate on step 1.
          return true;
        }
        if (!formData.complainantName || !formData.complainantEmail || !formData.complainantPhone || !formData.complainantType) {
          toast({
            title: 'Missing Information',
            description: 'Please fill in all required fields.',
            variant: 'destructive',
          });
          return false;
        }
        if (formData.complainantType !== 'external' && formData.complainantType !== 'other') {
          if (!formData.complainantId || !formData.department) {
            toast({
              title: 'Missing Information',
              description: 'Please provide your ID and department.',
              variant: 'destructive',
            });
            return false;
          }
        }
        return true;
      case 2:
        if (!formData.dataController) {
          toast({
            title: 'Missing Information',
            description: 'Please specify the department/office involved.',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      case 3:
        if (!formData.category || !formData.dateOfIncident || !formData.description) {
          toast({
            title: 'Missing Information',
            description: 'Please fill in all complaint details.',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      case 4:
        return true; // Documents are optional
      case 5:
        if (!consentGiven) {
          toast({
            title: 'Consent Required',
            description: 'Please provide your consent to proceed.',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      default:
        return true;
    }
  };

  const handleNext = () => {
    if (validateStep(currentStep)) {
      setCurrentStep(prev => Math.min(prev + 1, STEPS.length));
    }
  };

  const handleBack = () => {
    setCurrentStep(prev => Math.max(prev - 1, 1));
  };

  const handleSubmit = async () => {
    if (!validateStep(5)) return;
    
    setIsSubmitting(true);

    try {
      let newComplaint: { id: string };
      if (isAnonymous) {
        // Route anonymous submissions through a rate-limited edge function so
        // no client can bypass server-side throttling by hitting the DB directly.
        const { data, error } = await supabase.functions.invoke('submit-anonymous-complaint', {
          body: {
            dataController: formData.dataController,
            category: formData.category,
            description: formData.description,
            dateOfIncident: formData.dateOfIncident,
          },
        });
        if (error) {
          const details = (error as any)?.context && typeof (error as any).context.text === 'function'
            ? await (error as any).context.text()
            : error.message;
          let msg = 'Failed to submit complaint. Please try again.';
          try {
            const parsed = JSON.parse(details);
            if (parsed?.error) msg = typeof parsed.error === 'string' ? parsed.error : msg;
          } catch { /* keep default */ }
          throw new Error(msg);
        }
        newComplaint = { id: (data as { id: string }).id };
      } else {
        newComplaint = await addComplaint({
          ...formData,
          complainantType: formData.complainantType as 'student' | 'staff' | 'alumni' | 'other',
          isAnonymous: false,
        });
      }
      
      if (files.length > 0) {
        for (const file of files) {
          try {
            await uploadAttachment(newComplaint.id, file);
          } catch (error) {
            console.error('Error uploading file:', error);
          }
        }
      }
      
      // Send email notification only when we have an identifiable submitter.
      if (!isAnonymous && formData.complainantEmail) {
        sendNotification(
          'complaint_submitted',
          formData.complainantEmail,
          formData.complainantName,
          {
            referenceId: formatReferenceId(newComplaint.id),
            category: formData.category,
          }
        ).catch((err) => console.error('Failed to send notification:', err));
      }
      
      // Clear draft after successful submission
      sessionStorage.removeItem(DRAFT_STORAGE_KEY);
      sessionStorage.removeItem(DRAFT_STEP_KEY);
      setHasDraft(false);
      
      // Navigate to success page with complaint details
      navigate('/submit/success', {
        state: {
          complaintId: newComplaint.id,
          category: formData.category,
          dataController: formData.dataController,
          complainantName: isAnonymous ? '' : formData.complainantName,
          complainantEmail: isAnonymous ? '' : formData.complainantEmail,
          isAnonymous,
        }
      });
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

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Your Information</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Provide your contact details for case updates
              </p>
            </div>

            <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="anonymous"
                  checked={isAnonymous}
                  onCheckedChange={(v) => setIsAnonymous(v === true)}
                  className="mt-0.5"
                />
                <div className="flex-1">
                  <Label htmlFor="anonymous" className="cursor-pointer font-medium">
                    Submit this complaint anonymously
                  </Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    We will not collect your name, email, phone or ID. You will only be able to track this
                    complaint using the <strong>reference number</strong> shown on the confirmation page —
                    save it, we cannot recover it for you.
                  </p>
                </div>
              </div>
            </div>

            {isAnonymous ? (
              <Alert>
                <Info className="h-4 w-4" />
                <AlertDescription className="text-sm">
                  Anonymous mode is on. Skip ahead — no identifiers will be stored with this complaint.
                  Under the Kenya Data Protection Act, 2019 we may not be able to follow up with you
                  directly, but the complaint will still be reviewed by the DPO.
                </AlertDescription>
              </Alert>
            ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Full Name *</Label>
                <Input
                  id="name"
                  placeholder="Enter your full name"
                  value={formData.complainantName}
                  onChange={e => handleChange('complainantName', e.target.value)}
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
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number *</Label>
                <Input
                  id="phone"
                  placeholder="+254 7XX XXX XXX"
                  value={formData.complainantPhone}
                  onChange={e => handleChange('complainantPhone', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="complainantType">I am a *</Label>
                <Select
                  value={formData.complainantType}
                  onValueChange={value => handleChange('complainantType', value)}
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
                  />
                </div>
              )}

              {formData.complainantType && formData.complainantType !== 'external' && (
                <div className="space-y-2">
                  <Label htmlFor="department">Department {formData.complainantType !== 'other' && '*'}</Label>
                  <Select
                    value={formData.department}
                    onValueChange={value => handleChange('department', value)}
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
            )}
          </div>
        );

      case 2:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Entity Involved</h3>
              <p className="text-sm text-muted-foreground mt-1">
                The department or office you are filing the complaint against
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dataController">Department/Office Name *</Label>
              <Input
                id="dataController"
                placeholder="e.g., Examinations, Student Affairs, Administration"
                value={formData.dataController}
                onChange={e => handleChange('dataController', e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-2">
                Specify the department, office, or entity that you believe has violated your data protection rights.
              </p>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Complaint Details</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Describe the data protection violation
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="category">Complaint Category *</Label>
                <Select
                  value={formData.category}
                  onValueChange={value => handleChange('category', value)}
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
              />
              <p className="text-xs text-muted-foreground">
                Include dates, actions taken, and any communication with the data controller
              </p>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Supporting Documents</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Attach any evidence or relevant documentation (optional)
              </p>
            </div>

            <FileUpload 
              files={files} 
              onFilesChange={setFiles} 
              disabled={isSubmitting} 
            />

            <p className="text-xs text-muted-foreground text-center">
              You can upload up to 5 files (PDF, images, or documents). Max 10MB each.
            </p>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Consent & Declaration</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Required under the Data Protection Act, 2019
              </p>
            </div>

            {/* Summary */}
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <h4 className="font-medium text-sm">Review Your Submission</h4>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name:</span>
                  <span className="font-medium">{formData.complainantName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email:</span>
                  <span className="font-medium">{formData.complainantEmail}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Entity:</span>
                  <span className="font-medium">{formData.dataController}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Category:</span>
                  <span className="font-medium">{formData.category}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Documents:</span>
                  <span className="font-medium">{files.length} file(s)</span>
                </div>
              </div>
            </div>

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
                I confirm that the information provided is true and accurate to the best of my knowledge.
              </Label>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Auto-save Info Alert */}
      <Alert className="border-primary/20 bg-primary/5">
        <Info className="h-4 w-4 text-primary" />
        <AlertDescription className="text-sm">
          <strong>Auto-Save Enabled:</strong> Your progress is automatically saved. You can leave and return to continue where you left off. Use your reference number to track your complaint after submission.
        </AlertDescription>
      </Alert>

      {/* Draft Status Bar */}
      {hasDraft && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Save className="h-4 w-4" />
            <span>
              {lastSaved 
                ? `Draft saved at ${lastSaved.toLocaleTimeString()}`
                : 'Draft saved'
              }
            </span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={clearDraft}
            className="h-8 gap-1 text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Draft
          </Button>
        </div>
      )}
      {/* Progress Indicator */}
      <div className="relative">
        <div className="flex justify-between">
          {STEPS.map((step, index) => {
            const StepIcon = step.icon;
            const isCompleted = currentStep > step.id;
            const isCurrent = currentStep === step.id;
            
            return (
              <div key={step.id} className="flex flex-col items-center relative z-10">
                <div
                  className={cn(
                    "w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300",
                    isCompleted && "bg-primary text-primary-foreground",
                    isCurrent && "bg-primary text-primary-foreground ring-4 ring-primary/20",
                    !isCompleted && !isCurrent && "bg-muted text-muted-foreground"
                  )}
                >
                  {isCompleted ? (
                    <Check className="h-5 w-5" />
                  ) : (
                    <StepIcon className="h-5 w-5" />
                  )}
                </div>
                <span className={cn(
                  "mt-2 text-xs font-medium hidden sm:block",
                  isCurrent ? "text-primary" : "text-muted-foreground"
                )}>
                  {step.title}
                </span>
              </div>
            );
          })}
        </div>
        
        {/* Progress Line */}
        <div className="absolute top-5 left-0 right-0 h-0.5 bg-muted -z-0">
          <div 
            className="h-full bg-primary transition-all duration-500"
            style={{ width: `${((currentStep - 1) / (STEPS.length - 1)) * 100}%` }}
          />
        </div>
      </div>

      {/* Step Content */}
      <div className="card-elevated p-6 min-h-[400px]">
        {renderStepContent()}
      </div>

      {/* Navigation */}
      <div className="flex justify-between gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={handleBack}
          disabled={currentStep === 1 || isSubmitting}
          className="gap-2"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>

        {currentStep < STEPS.length ? (
          <Button
            type="button"
            onClick={handleNext}
            disabled={isSubmitting}
            className="gap-2"
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="hero"
            onClick={handleSubmit}
            disabled={isSubmitting || !consentGiven}
            className="gap-2"
          >
            {isSubmitting ? (
              'Submitting...'
            ) : (
              <>
                <Send className="h-4 w-4" />
                Submit Complaint
              </>
            )}
          </Button>
        )}
      </div>

      {/* Step Counter (Mobile) */}
      <p className="text-center text-sm text-muted-foreground sm:hidden">
        Step {currentStep} of {STEPS.length}
      </p>
    </div>
  );
};
