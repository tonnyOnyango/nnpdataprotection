import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getDSARDetails } from "@/lib/dsarTrackingService";
import { toast } from "@/hooks/use-toast";
import {
  Search,
  FileText,
  Clock,
  CheckCircle,
  XCircle,
  AlertCircle,
  Loader2,
  Calendar,
  User,
  Mail,
} from "lucide-react";
import { format } from "date-fns";
import RightToErasureButton from "@/components/RightToErasureButton";

const formSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  reference_id: z.string().min(1, "Please enter your reference ID"),
});

type FormData = z.infer<typeof formSchema>;

const dsarRequestTypes: Record<string, { label: string; section: string }> = {
  access: { label: "Right to Access", section: "Section 26" },
  rectification: { label: "Right to Rectification", section: "Section 27" },
  erasure: { label: "Right to Erasure", section: "Section 28" },
  restriction: { label: "Right to Restrict Processing", section: "Section 29" },
  portability: { label: "Right to Data Portability", section: "Section 30" },
  objection: { label: "Right to Object", section: "Section 31" },
};

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode }> = {
  pending: { label: "Pending Review", color: "bg-yellow-100 text-yellow-800", icon: <Clock className="h-4 w-4" /> },
  in_progress: { label: "In Progress", color: "bg-blue-100 text-blue-800", icon: <AlertCircle className="h-4 w-4" /> },
  completed: { label: "Completed", color: "bg-green-100 text-green-800", icon: <CheckCircle className="h-4 w-4" /> },
  rejected: { label: "Rejected", color: "bg-red-100 text-red-800", icon: <XCircle className="h-4 w-4" /> },
};

interface DSARRequest {
  id: string;
  request_type: string;
  full_name: string;
  status: string;
  created_at: string;
  updated_at: string;
  description: string;
  relationship_to_data: string;
  department: string | null;
  deadline_at?: string | null;
}

export default function TrackDSAR() {
  const [isSearching, setIsSearching] = useState(false);
  const [searchPerformed, setSearchPerformed] = useState(false);
  const [request, setRequest] = useState<DSARRequest | null>(null);
  const [searchEmail, setSearchEmail] = useState("");

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      reference_id: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsSearching(true);
    setSearchPerformed(false);
    setRequest(null);

    try {
      // Clean up the reference ID - remove "DSAR-" prefix if present
      const cleanId = data.reference_id.replace(/^DSAR-/i, "").toLowerCase();
      const email = data.email.toLowerCase().trim();
      setSearchEmail(email);
      
      // Use the secure edge function to fetch DSAR details
      const result = await getDSARDetails(cleanId, email);
      
      setSearchPerformed(true);
      
      if (result) {
        setRequest(result as DSARRequest);
      } else {
        toast({
          title: "No Request Found",
          description: "No DSAR request matches the provided email and reference ID.",
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("Error searching for DSAR request:", error);
      setSearchPerformed(true);
      toast({
        title: "Search Failed",
        description: error instanceof Error ? error.message : "There was an error searching for your request. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      <main className="flex-grow container mx-auto px-4 py-12">
        <div className="max-w-2xl mx-auto">
          {/* Header Section */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-primary/10 rounded-full mb-4">
              <Search className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">
              Track DSAR Request
            </h1>
            <p className="text-muted-foreground">
              Enter your email address and reference ID to check the status of your Data Subject Access Request.
            </p>
          </div>

          {/* Search Form */}
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Find Your Request</CardTitle>
              <CardDescription>
                Use the reference number provided when you submitted your request.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email Address</FormLabel>
                        <FormControl>
                          <Input 
                            type="email" 
                            placeholder="Enter the email used in your request" 
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="reference_id"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Reference ID</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., DSAR-A1B2C3D4" 
                            {...field}
                            className="font-mono"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={isSearching}>
                    {isSearching ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Searching...
                      </>
                    ) : (
                      <>
                        <Search className="mr-2 h-4 w-4" />
                        Track Request
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </CardContent>
          </Card>

          {/* Results */}
          {searchPerformed && request && (
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      DSAR-{request.id.slice(0, 8).toUpperCase()}
                    </CardTitle>
                    <CardDescription>
                      {dsarRequestTypes[request.request_type]?.label} ({dsarRequestTypes[request.request_type]?.section})
                    </CardDescription>
                  </div>
                  <Badge className={statusConfig[request.status]?.color || "bg-gray-100 text-gray-800"}>
                    <span className="mr-1">{statusConfig[request.status]?.icon}</span>
                    {statusConfig[request.status]?.label || request.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Status Timeline */}
                <div className="bg-muted p-4 rounded-lg">
                  <h4 className="font-medium mb-3">Request Timeline</h4>
                  <div className="space-y-3 text-sm">
                    <div className="flex items-center gap-3">
                      <Calendar className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Submitted:</span>
                      <span className="font-medium">
                        {format(new Date(request.created_at), "PPP 'at' p")}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Clock className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Last Updated:</span>
                      <span className="font-medium">
                        {format(new Date(request.updated_at), "PPP 'at' p")}
                      </span>
                    </div>
                    {request.deadline_at && (() => {
                      const days = Math.ceil((new Date(request.deadline_at).getTime() - Date.now()) / 86400000);
                      const open = request.status === "pending" || request.status === "in_progress";
                      return (
                        <div className="flex items-center gap-3">
                          <AlertCircle className="h-4 w-4 text-muted-foreground" />
                          <span className="text-muted-foreground">Response due by:</span>
                          <span className="font-medium">{format(new Date(request.deadline_at), "PPP")}</span>
                          {open && (
                            <Badge variant={days < 0 ? "destructive" : "secondary"}>
                              {days < 0 ? `${Math.abs(days)} day(s) overdue` : `${days} day(s) left`}
                            </Badge>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {/* Request Details */}
                <div className="space-y-3">
                  <h4 className="font-medium">Request Details</h4>
                  <div className="grid gap-3 text-sm">
                    <div className="flex items-center gap-3">
                      <User className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Name:</span>
                      <span>{request.full_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Mail className="h-4 w-4 text-muted-foreground" />
                      <span className="text-muted-foreground">Email:</span>
                      <span>{searchEmail}</span>
                    </div>
                    <div>
                      <p className="text-muted-foreground mb-1">Description:</p>
                      <p className="text-sm bg-muted p-3 rounded">{request.description}</p>
                    </div>
                  </div>
                </div>

                {/* Info Box */}
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-4">
                  <p className="text-sm text-foreground">
                    <strong>Note:</strong> Under the Kenya Data Protection Act 2019, we are required to respond to your request within 30 days. 
                    If you have any questions, please contact the Data Protection Officer.
                  </p>
                </div>

                <div className="flex flex-col items-start gap-2 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-xs text-muted-foreground">
                    Want us to forget this request? You can trigger immediate erasure at any time.
                  </p>
                  <RightToErasureButton
                    entity="dsar"
                    reference={request.id}
                    email={searchEmail}
                    onErased={() => setRequest(null)}
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {searchPerformed && !request && (
            <Card>
              <CardContent className="py-12 text-center">
                <XCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium mb-2">No Request Found</h3>
                <p className="text-muted-foreground mb-4">
                  We couldn't find a DSAR request matching your email and reference ID.
                </p>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Please check that:</p>
                  <ul className="list-disc list-inside">
                    <li>You entered the correct email address</li>
                    <li>The reference ID matches the one provided upon submission</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Links */}
          <div className="mt-8 text-center space-y-4">
            <p className="text-muted-foreground">
              Haven't submitted a request yet?
            </p>
            <Button asChild variant="outline">
              <Link to="/dsar">Submit a DSAR Request</Link>
            </Button>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
