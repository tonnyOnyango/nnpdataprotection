import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "@/hooks/use-toast";
import {
  FileText,
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle,
  User,
  Mail,
  Phone,
  Building,
} from "lucide-react";
import { departments } from "@/types/complaint";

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
  request_type: z.enum(["access", "rectification", "erasure", "restriction", "portability", "objection"], {
    required_error: "Please select a request type",
  }),
  full_name: z.string().min(2, "Full name must be at least 2 characters").max(100, "Full name must be less than 100 characters"),
  email: z.string().email("Please enter a valid email address").max(255, "Email must be less than 255 characters"),
  phone: z.string().optional(),
  id_number: z.string().optional(),
  relationship_to_data: z.string().min(1, "Please select your relationship"),
  department: z.string().optional(),
  description: z.string().min(20, "Please provide at least 20 characters describing your request").max(2000, "Description must be less than 2000 characters"),
  consent: z.boolean().refine((val) => val === true, {
    message: "You must consent to the processing of your request",
  }),
});

type FormData = z.infer<typeof formSchema>;

export default function DSARRequest() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [referenceId, setReferenceId] = useState<string>("");

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      request_type: undefined,
      full_name: "",
      email: "",
      phone: "",
      id_number: "",
      relationship_to_data: "",
      department: "",
      description: "",
      consent: false,
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const { data: result, error } = await supabase
        .from("dsar_requests")
        .insert({
          request_type: data.request_type,
          full_name: data.full_name,
          email: data.email,
          phone: data.phone || null,
          id_number: data.id_number || null,
          relationship_to_data: data.relationship_to_data,
          department: data.department || null,
          description: data.description,
        })
        .select("id")
        .single();

      if (error) throw error;

      setReferenceId(result.id.slice(0, 8).toUpperCase());
      setIsSubmitted(true);
      toast({
        title: "DSAR Request Submitted",
        description: "Your request has been received and will be processed within 30 days.",
      });
    } catch (error) {
      console.error("Error submitting DSAR request:", error);
      toast({
        title: "Submission Failed",
        description: "There was an error submitting your request. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSubmitted) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-grow container mx-auto px-4 py-12">
          <Card className="max-w-2xl mx-auto">
            <CardHeader className="text-center">
              <div className="mx-auto w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mb-4">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <CardTitle className="text-2xl text-green-700">Request Submitted Successfully</CardTitle>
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
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-grow container mx-auto px-4 py-12">
        <div className="max-w-4xl mx-auto">
          {/* Header Section */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Data Subject Access Request
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              Exercise your rights under the Kenya Data Protection Act 2019. Submit a request 
              to access, correct, delete, or manage your personal data held by Nyamira National Polytechnic.
            </p>
          </div>

          {/* Info Cards */}
          <div className="grid md:grid-cols-3 gap-4 mb-8">
            <Card>
              <CardContent className="pt-6">
                <Clock className="h-8 w-8 text-primary mb-3" />
                <h3 className="font-semibold mb-1">30-Day Response</h3>
                <p className="text-sm text-muted-foreground">
                  We will respond to your request within 30 days as required by law
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <Shield className="h-8 w-8 text-primary mb-3" />
                <h3 className="font-semibold mb-1">Identity Verification</h3>
                <p className="text-sm text-muted-foreground">
                  We may verify your identity to protect your data
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="pt-6">
                <AlertTriangle className="h-8 w-8 text-primary mb-3" />
                <h3 className="font-semibold mb-1">Free of Charge</h3>
                <p className="text-sm text-muted-foreground">
                  Most requests are processed free of charge under DPA 2019
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Form */}
          <Card>
            <CardHeader>
              <CardTitle>Submit Your Request</CardTitle>
              <CardDescription>
                Please fill in all required fields. Fields marked with * are mandatory.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                  {/* Request Type */}
                  <FormField
                    control={form.control}
                    name="request_type"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Type of Request *</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select your data right" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {dsarRequestTypes.map((type) => (
                              <SelectItem key={type.value} value={type.value}>
                                <div className="flex flex-col">
                                  <span>{type.label} ({type.section})</span>
                                </div>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormDescription>
                          {field.value && dsarRequestTypes.find(t => t.value === field.value)?.description}
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Personal Information */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium flex items-center gap-2">
                      <User className="h-5 w-5" />
                      Personal Information
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="full_name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Full Name *</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter your full legal name" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="email"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Email Address *</FormLabel>
                            <FormControl>
                              <Input type="email" placeholder="your.email@example.com" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input placeholder="+254 7XX XXX XXX" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="id_number"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>ID/Passport Number</FormLabel>
                            <FormControl>
                              <Input placeholder="For identity verification" {...field} />
                            </FormControl>
                            <FormDescription>
                              Optional but helps verify your identity
                            </FormDescription>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* Relationship to Data */}
                  <div className="space-y-4">
                    <h3 className="text-lg font-medium flex items-center gap-2">
                      <Building className="h-5 w-5" />
                      Relationship to Institution
                    </h3>
                    <div className="grid md:grid-cols-2 gap-4">
                      <FormField
                        control={form.control}
                        name="relationship_to_data"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Your Relationship *</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select relationship" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {relationshipTypes.map((type) => (
                                  <SelectItem key={type.value} value={type.value}>
                                    {type.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="department"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Department (if applicable)</FormLabel>
                            <Select onValueChange={field.onChange} defaultValue={field.value}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select department" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {departments.map((dept) => (
                                  <SelectItem key={dept} value={dept}>
                                    {dept}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>

                  {/* Request Details */}
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Request Details *</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Please describe your request in detail. Include specific information about what data you are requesting access to, what you want corrected, deleted, etc."
                            className="min-h-[150px]"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Be as specific as possible to help us process your request efficiently
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Consent */}
                  <FormField
                    control={form.control}
                    name="consent"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4 bg-muted/50">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <div className="space-y-1 leading-none">
                          <FormLabel>
                            I consent to the processing of this request *
                          </FormLabel>
                          <FormDescription>
                            By submitting this form, I confirm that the information provided is accurate 
                            and I consent to Nyamira National Polytechnic processing my personal data to 
                            fulfill this request in accordance with the{" "}
                            <Link to="/privacy" className="text-primary hover:underline">
                              Privacy Notice
                            </Link>{" "}
                            and the Data Protection Act 2019.
                          </FormDescription>
                          <FormMessage />
                        </div>
                      </FormItem>
                    )}
                  />

                  <Button type="submit" className="w-full" disabled={isSubmitting}>
                    {isSubmitting ? "Submitting Request..." : "Submit DSAR Request"}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <Card className="mt-6">
            <CardContent className="pt-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                <Mail className="h-6 w-6 text-primary shrink-0" />
                <div>
                  <h3 className="font-semibold">Need Help?</h3>
                  <p className="text-sm text-muted-foreground">
                    Contact the Data Protection Officer at{" "}
                    <a href="mailto:dataprotection@nyamirapoly.ac.ke" className="text-primary hover:underline">
                      dataprotection@nyamirapoly.ac.ke
                    </a>{" "}
                    or call{" "}
                    <a href="tel:+254704700699" className="text-primary hover:underline">
                      +254 704 700 699
                    </a>
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
}
