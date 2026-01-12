import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { z } from 'zod';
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Alert, AlertDescription } from './ui/alert';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  FileText, User, Building, Shield, ChevronLeft, ChevronRight, Check,
  CheckCircle, Clock, Mail, Save, Trash2, Info
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { departments } from '@/types/complaint';

const DRAFT_STORAGE_KEY = 'dsar_form_draft';
const DRAFT_STEP_KEY = 'dsar_form_step';

const STEPS = [
  { id: 1, title: 'Request Type', icon: FileText },
  { id: 2, title: 'Your Info', icon: User },
  { id: 3, title: 'Relationship', icon: Building },
  { id: 4, title: 'Submit', icon: Shield },
];

const dsarRequestTypes = [
  {
    value: "access",
    label: "Right to Access",
    description: "Request a copy of your personal data held by the institution",
    section: "Section 26",
  },
  {
    value: "rectification",
    label: "Right to Rectification",
    description: "Request correction of inaccurate or incomplete personal data",
    section: "Section 27",
  },
  {
    value: "erasure",
    label: "Right to Erasure",
    description: "Request deletion of your personal data (right to be forgotten)",
    section: "Section 28",
  },
  {
    value: "restriction",
    label: "Right to Restrict Processing",
    description: "Request limitation on how your data is processed",
    section: "Section 29",
  },
  {
    value: "portability",
    label: "Right to Data Portability",
    description: "Request your data in a structured, machine-readable format",
    section: "Section 30",
  },
  {
    value: "objection",
    label: "Right to Object",
    description: "Object to processing of your personal data",
    section: "Section 31",
  },
];

const relationshipTypes = [
  { value: "student", label: "Current Student" },
  { value: "staff", label: "Staff Member" },
  { value: "alumni", label: "Alumni/Former Student" },
  { value: "external", label: "External Party" },
];

const formSchema = z.object({
  request_type: z.enum(["access", "rectification", "erasure", "restriction", "portability", "objection"]),
  full_name: z.string().min(2).max(100),
  email: z.string().email().max(255),
  phone: z.string().optional(),
  id_number: z.string().optional(),
  relationship_to_data: z.string().min(1),
  department: z.string().optional(),
  description: z.string().min(20).max(2000),
  consent: z.boolean().refine((val) => val === true),
});

type FormData = z.infer<typeof formSchema>;

const getInitialFormData = () => {
  try {
    const saved = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error('Error loading draft:', e);
  }
  return {
    request_type: '',
    full_name: '',
    email: '',
    phone: '',
    id_number: '',
    relationship_to_data: '',
    department: '',
    description: '',
  };
};

const getInitialStep = () => {
  try {
    const saved = localStorage.getItem(DRAFT_STEP_KEY);
    if (saved) {
      const step = parseInt(saved, 10);
      if (step >= 1 && step <= STEPS.length) return step;
    }
  } catch (e) {
    console.error('Error loading step:', e);
  }
  return 1;
};

export const DSARFormWizard = () => {
  const { toast } = useToast();
  const [currentStep, setCurrentStep] = useState(getInitialStep);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [referenceId, setReferenceId] = useState<string>("");
  const [consentGiven, setConsentGiven] = useState(false);
  const [formData, setFormData] = useState(getInitialFormData);
  const [hasDraft, setHasDraft] = useState(() => !!localStorage.getItem(DRAFT_STORAGE_KEY));
  const [lastSaved, setLastSaved] = useState<Date | null>(null);

  // Auto-save to localStorage when formData or step changes
  useEffect(() => {
    if (!isSubmitted) {
      try {
        localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(formData));
        localStorage.setItem(DRAFT_STEP_KEY, currentStep.toString());
        setLastSaved(new Date());
        setHasDraft(true);
      } catch (e) {
        console.error('Error saving draft:', e);
      }
    }
  }, [formData, currentStep, isSubmitted]);

  const clearDraft = useCallback(() => {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
    localStorage.removeItem(DRAFT_STEP_KEY);
    setHasDraft(false);
    setFormData({
      request_type: '',
      full_name: '',
      email: '',
      phone: '',
      id_number: '',
      relationship_to_data: '',
      department: '',
      description: '',
    });
    setCurrentStep(1);
    setConsentGiven(false);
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
        if (!formData.request_type || !formData.description || formData.description.length < 20) {
          toast({
            title: 'Missing Information',
            description: 'Please select a request type and provide a detailed description (at least 20 characters).',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      case 2:
        if (!formData.full_name || !formData.email) {
          toast({
            title: 'Missing Information',
            description: 'Please provide your full name and email address.',
            variant: 'destructive',
          });
          return false;
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(formData.email)) {
          toast({
            title: 'Invalid Email',
            description: 'Please enter a valid email address.',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      case 3:
        if (!formData.relationship_to_data) {
          toast({
            title: 'Missing Information',
            description: 'Please select your relationship to the institution.',
            variant: 'destructive',
          });
          return false;
        }
        return true;
      case 4:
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
    if (!validateStep(4)) return;
    
    setIsSubmitting(true);

    try {
      const { data: result, error } = await supabase
        .from("dsar_requests")
        .insert({
          request_type: formData.request_type as FormData['request_type'],
          full_name: formData.full_name,
          email: formData.email,
          phone: formData.phone || null,
          id_number: formData.id_number || null,
          relationship_to_data: formData.relationship_to_data,
          department: formData.department || null,
          description: formData.description,
        })
        .select("id")
        .single();

      if (error) throw error;

      setReferenceId(result.id.slice(0, 8).toUpperCase());
      setIsSubmitted(true);
      // Clear draft after successful submission
      localStorage.removeItem(DRAFT_STORAGE_KEY);
      localStorage.removeItem(DRAFT_STEP_KEY);
      setHasDraft(false);
      toast({
        title: 'DSAR Request Submitted',
        description: 'Your request has been received and will be processed within 30 days.',
      });
    } catch (error) {
      console.error('Error submitting DSAR request:', error);
      toast({
        title: 'Error',
        description: 'Failed to submit request. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <Card className="max-w-2xl mx-auto animate-fade-in">
        <CardHeader className="text-center">
          <div className="mx-auto w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-4">
            <CheckCircle className="h-8 w-8 text-green-600 dark:text-green-400" />
          </div>
          <CardTitle className="text-2xl text-green-700 dark:text-green-400">Request Submitted Successfully</CardTitle>
          <CardDescription>
            Your Data Subject Access Request has been received
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted p-4 rounded-lg text-center">
            <p className="text-sm text-muted-foreground mb-1">Reference Number</p>
            <p className="text-2xl font-mono font-bold text-primary">DSAR-{referenceId}</p>
          </div>
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3">
              <Clock className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <p>
                <strong>Response Timeline:</strong> Under the DPA 2019, we will respond to your 
                request within 30 days of receipt.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Mail className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <p>
                <strong>Confirmation:</strong> A confirmation email has been sent to your 
                registered email address.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <Shield className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <p>
                <strong>Identity Verification:</strong> We may contact you to verify your 
                identity before processing your request.
              </p>
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 pt-4">
            <Button asChild className="flex-1">
              <Link to="/dsar/track">Track Your Request</Link>
            </Button>
            <Button variant="outline" asChild className="flex-1">
              <Link to="/">Return to Home</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Select Your Data Right</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Choose which right under DPA 2019 you wish to exercise
              </p>
            </div>

            <div className="space-y-3">
              {dsarRequestTypes.map((type) => (
                <div
                  key={type.value}
                  className={cn(
                    "p-4 rounded-lg border cursor-pointer transition-all",
                    formData.request_type === type.value
                      ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                      : "border-border hover:border-primary/50 hover:bg-muted/50"
                  )}
                  onClick={() => handleChange('request_type', type.value)}
                >
                  <div className="flex items-start gap-3">
                    <div className={cn(
                      "w-5 h-5 rounded-full border-2 flex items-center justify-center mt-0.5 transition-colors",
                      formData.request_type === type.value
                        ? "border-primary bg-primary"
                        : "border-muted-foreground"
                    )}>
                      {formData.request_type === type.value && (
                        <Check className="h-3 w-3 text-primary-foreground" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">{type.label}</span>
                        <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                          {type.section}
                        </span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">{type.description}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-2 pt-4">
              <Label htmlFor="description">Describe Your Request *</Label>
              <Textarea
                id="description"
                placeholder="Please provide details about what data you're requesting access to, corrections needed, or reasons for erasure..."
                rows={4}
                value={formData.description}
                onChange={e => handleChange('description', e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                Minimum 20 characters. Be specific about the data you're referring to.
              </p>
            </div>
          </div>
        );

      case 2:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Your Information</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Provide your contact details for identity verification
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="full_name">Full Name *</Label>
                <Input
                  id="full_name"
                  placeholder="Enter your full legal name"
                  value={formData.full_name}
                  onChange={e => handleChange('full_name', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="your.email@example.com"
                  value={formData.email}
                  onChange={e => handleChange('email', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  placeholder="+254 7XX XXX XXX"
                  value={formData.phone}
                  onChange={e => handleChange('phone', e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="id_number">ID/Passport Number</Label>
                <Input
                  id="id_number"
                  placeholder="For identity verification"
                  value={formData.id_number}
                  onChange={e => handleChange('id_number', e.target.value)}
                />
                <p className="text-xs text-muted-foreground">
                  Optional but helps verify your identity faster
                </p>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Relationship to Institution</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Help us understand your connection to the institution
              </p>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="relationship">Your Relationship *</Label>
                <Select
                  value={formData.relationship_to_data}
                  onValueChange={value => handleChange('relationship_to_data', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select relationship" />
                  </SelectTrigger>
                  <SelectContent>
                    {relationshipTypes.map(type => (
                      <SelectItem key={type.value} value={type.value}>
                        {type.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="department">Department (if applicable)</Label>
                <Select
                  value={formData.department}
                  onValueChange={value => handleChange('department', value)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select department" />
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
            </div>

            <div className="rounded-lg border border-muted bg-muted/30 p-4 mt-4">
              <p className="text-sm text-muted-foreground">
                <strong>Note:</strong> Your relationship to the institution helps us locate your personal 
                data in our systems and verify your identity more efficiently.
              </p>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="space-y-6 animate-fade-in">
            <div className="text-center mb-6">
              <h3 className="font-serif text-xl font-semibold">Review & Submit</h3>
              <p className="text-sm text-muted-foreground mt-1">
                Confirm your request details before submission
              </p>
            </div>

            {/* Summary */}
            <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
              <h4 className="font-medium text-sm">Request Summary</h4>
              <div className="grid gap-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Request Type:</span>
                  <span className="font-medium">
                    {dsarRequestTypes.find(t => t.value === formData.request_type)?.label}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Name:</span>
                  <span className="font-medium">{formData.full_name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email:</span>
                  <span className="font-medium">{formData.email}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Relationship:</span>
                  <span className="font-medium">
                    {relationshipTypes.find(t => t.value === formData.relationship_to_data)?.label}
                  </span>
                </div>
                {formData.department && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Department:</span>
                    <span className="font-medium">{formData.department}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-muted bg-muted/30 p-4">
              <p className="text-sm text-muted-foreground leading-relaxed">
                By submitting this request, your personal data will be processed by the Data Protection Officer 
                for the purpose of fulfilling your data subject rights. Your data will be handled in accordance 
                with our{' '}
                <Link to="/privacy" className="font-medium text-primary hover:underline">
                  Privacy Notice
                </Link>{' '}
                and the Data Protection Act, 2019 (Kenya). We may contact you for identity verification.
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
                I confirm that the information provided is true and accurate. I consent to being contacted 
                for identity verification purposes.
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
      {/* Auto-save & Tracking Notice */}
      <Alert className="border-primary/20 bg-primary/5">
        <Info className="h-4 w-4 text-primary" />
        <AlertDescription className="text-sm">
          <span className="font-medium">Your progress is auto-saved</span> — You can leave and return anytime without losing your data.
          After submission, <Link to="/dsar/track" className="font-medium text-primary underline underline-offset-2 hover:text-primary/80">track your request status</Link> using your email and reference ID.
        </AlertDescription>
      </Alert>

      {/* Draft Status Bar */}
      {hasDraft && (
        <div className="flex items-center justify-between bg-muted/50 rounded-lg px-4 py-2 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Save className="h-4 w-4 text-green-600" />
            <span>
              Draft saved
              {lastSaved && (
                <span className="text-xs ml-1">
                  ({lastSaved.toLocaleTimeString()})
                </span>
              )}
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearDraft}
            className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1 h-7"
          >
            <Trash2 className="h-3 w-3" />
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
                  "text-xs mt-2 font-medium hidden sm:block",
                  (isCompleted || isCurrent) ? "text-primary" : "text-muted-foreground"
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
      <Card className="border-border">
        <CardContent className="pt-6">
          {renderStepContent()}
        </CardContent>
      </Card>

      {/* Navigation Buttons */}
      <div className="flex justify-between gap-4">
        <Button
          variant="outline"
          onClick={handleBack}
          disabled={currentStep === 1}
          className="gap-2"
        >
          <ChevronLeft className="h-4 w-4" />
          Back
        </Button>

        {currentStep < STEPS.length ? (
          <Button onClick={handleNext} className="gap-2">
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        ) : (
          <Button 
            onClick={handleSubmit} 
            disabled={isSubmitting}
            className="gap-2"
          >
            {isSubmitting ? (
              <>Submitting...</>
            ) : (
              <>
                Submit Request
                <Check className="h-4 w-4" />
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};