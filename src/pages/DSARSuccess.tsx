import { useLocation, useNavigate, Navigate } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Copy, Search, Clock, Mail, Phone, ArrowRight, Home, FileText, Shield, Scale } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const dsarRequestTypeLabels: Record<string, string> = {
  access: "Right to Access",
  rectification: "Right to Rectification",
  erasure: "Right to Erasure",
  restriction: "Right to Restrict Processing",
  portability: "Right to Data Portability",
  objection: "Right to Object",
};

interface DSARSuccessState {
  requestId: string;
  requestType: string;
  fullName: string;
  email: string;
}

const DSARSuccess = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  
  const state = location.state as DSARSuccessState | null;
  
  // Redirect if no state (direct access)
  if (!state?.requestId) {
    return <Navigate to="/dsar" replace />;
  }

  const referenceNumber = `DSAR-${state.requestId.slice(0, 8).toUpperCase()}`;

  const copyReferenceNumber = () => {
    navigator.clipboard.writeText(referenceNumber);
    toast({
      title: "Copied!",
      description: "Reference number copied to clipboard",
    });
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />
      
      <main className="flex-1 container mx-auto px-4 py-8 max-w-3xl">
        {/* Success Animation */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full mb-4 animate-in zoom-in duration-300">
            <CheckCircle2 className="h-12 w-12 text-green-600 dark:text-green-400" />
          </div>
          <h1 className="text-3xl font-bold text-foreground mb-2">
            DSAR Request Submitted Successfully
          </h1>
          <p className="text-muted-foreground">
            Your Data Subject Access Request has been received and will be processed
          </p>
        </div>

        {/* Reference Number Card */}
        <Card className="mb-6 border-primary/20 bg-primary/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" />
              Your Reference Number
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 p-4 bg-background rounded-lg border">
              <code className="text-lg font-mono font-semibold text-primary break-all">
                {referenceNumber}
              </code>
              <Button
                variant="outline"
                size="sm"
                onClick={copyReferenceNumber}
                className="shrink-0"
              >
                <Copy className="h-4 w-4 mr-2" />
                Copy
              </Button>
            </div>
            <p className="text-sm text-muted-foreground mt-3">
              Please save this reference number. You will need it to track the status of your request.
            </p>
          </CardContent>
        </Card>

        {/* Submission Summary */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Request Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-muted-foreground">Requester</dt>
                <dd className="font-medium">{state.fullName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Email</dt>
                <dd className="font-medium">{state.email}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Request Type</dt>
                <dd className="font-medium">{dsarRequestTypeLabels[state.requestType] || state.requestType}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        {/* Legal Timeline */}
        <Card className="mb-6 border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 bg-amber-100 dark:bg-amber-900 rounded-full flex items-center justify-center">
                <Scale className="h-5 w-5 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="font-semibold mb-1">Legal Response Timeline</h3>
                <p className="text-sm text-muted-foreground">
                  Under the <strong>Data Protection Act, 2019</strong>, we are required to respond to your 
                  request within the legal deadline: <strong>7 days</strong> for a copy of your data, <strong>14 days</strong> for
                  correction, deletion, restriction or objection, and <strong>30 days</strong> for data transfer. Your exact due date is shown when you track your request.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* What's Next */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">What Happens Next?</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="space-y-4">
              <li className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary">1</span>
                </div>
                <div>
                  <h4 className="font-medium">Identity Verification</h4>
                  <p className="text-sm text-muted-foreground">
                    We may contact you to verify your identity before processing your request
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary">2</span>
                </div>
                <div>
                  <h4 className="font-medium">Request Processing</h4>
                  <p className="text-sm text-muted-foreground">
                    Our Data Protection Officer will review and process your request
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <div className="flex-shrink-0 w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-sm font-semibold text-primary">3</span>
                </div>
                <div>
                  <h4 className="font-medium">Response Delivery</h4>
                  <p className="text-sm text-muted-foreground">
                    You will receive a response by the due date via your registered email address
                  </p>
                </div>
              </li>
            </ol>
          </CardContent>
        </Card>

        {/* Track Your Request */}
        <Card className="mb-6 border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30">
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <div className="flex-shrink-0 w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                <Search className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              </div>
              <div className="flex-1">
                <h3 className="font-semibold mb-1">Track Your Request</h3>
                <p className="text-sm text-muted-foreground mb-3">
                  You can check the status of your DSAR request at any time using your reference number and email address.
                </p>
                <Button
                  onClick={() => navigate('/dsar/track')}
                  className="gap-2"
                >
                  Track Request Status
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Contact Information */}
        <Card className="mb-8">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              Data Protection Office
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-4">
              For questions about your request or urgent data protection matters, contact:
            </p>
            <div className="flex flex-wrap gap-4">
              <a
                href="mailto:dpo@nyandarua.go.ke"
                className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                <Mail className="h-4 w-4" />
                dpo@nyandarua.go.ke
              </a>
              <a
                href="tel:+254XXXXXXXXX"
                className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
              >
                <Phone className="h-4 w-4" />
                +254 XXX XXX XXX
              </a>
            </div>
          </CardContent>
        </Card>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <Button
            variant="outline"
            onClick={() => navigate('/')}
            className="gap-2"
          >
            <Home className="h-4 w-4" />
            Return Home
          </Button>
          <Button
            variant="outline"
            onClick={() => navigate('/dsar')}
            className="gap-2"
          >
            <FileText className="h-4 w-4" />
            Submit Another Request
          </Button>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default DSARSuccess;
