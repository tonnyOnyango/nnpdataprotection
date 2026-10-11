import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { DSARFormWizard } from "@/components/DSARFormWizard";
import { Card, CardContent } from "@/components/ui/card";
import { FileText, Clock, Shield, AlertTriangle } from "lucide-react";

export default function DSARRequest() {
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
                  We respond within the legal deadline: 7 days for a copy of your data, 14 days for corrections, deletion and objections, 30 days for data transfer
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

          {/* Wizard Form */}
          <DSARFormWizard />
        </div>
      </main>
      <Footer />
    </div>
  );
}