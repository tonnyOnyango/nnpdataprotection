import { Link } from 'react-router-dom';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ComplaintFormWizard } from '@/components/ComplaintFormWizard';
import { AlertCircle, Shield, Info } from 'lucide-react';

const SubmitComplaint = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 py-12">
        <div className="container max-w-3xl">
          <div className="mb-8 text-center animate-fade-in">
            <h1 className="mb-3 font-serif text-3xl font-bold md:text-4xl">
              Submit a Data Protection Complaint
            </h1>
            <p className="text-muted-foreground">
              Report data protection concerns under the Kenya Data Protection Act, 2019. 
              All submissions are handled confidentially by our Data Protection Officer.
            </p>
          </div>

          {/* Your Rights Notice */}
          <div className="mb-6 rounded-lg border border-primary/20 bg-primary/5 p-4 animate-slide-up">
            <div className="flex items-start gap-3">
              <Shield className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="text-sm">
                <p className="mb-2 font-medium text-foreground">Your Data Subject Rights (DPA 2019)</p>
                <p className="text-muted-foreground">
                  Under the Data Protection Act, 2019, you have the right to be informed, access your data, 
                  request correction or deletion, object to processing, and lodge a complaint with the ODPC. 
                  Read our full{' '}
                  <Link to="/privacy" className="font-medium text-primary hover:underline">
                    Privacy Notice
                  </Link>{' '}
                  to learn more about how we protect your data.
                </p>
              </div>
            </div>
          </div>

          {/* Before You Submit Notice */}
          <div className="mb-6 flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 animate-slide-up" style={{ animationDelay: '0.05s' }}>
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="text-sm">
              <p className="mb-1 font-medium text-foreground">Before you submit:</p>
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                <li>Ensure you have first tried to resolve the matter informally if appropriate</li>
                <li>Gather any supporting documents, communications, or evidence</li>
                <li>Provide accurate contact information for follow-up</li>
              </ul>
            </div>
          </div>

          {/* Processing Info */}
          <div className="mb-8 flex items-start gap-3 rounded-lg border border-border bg-muted/30 p-4 animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <Info className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
            <div className="text-sm text-muted-foreground">
              <p>
                Your complaint will be reviewed by the Data Protection Officer (DPO) within 14 working days. 
                You will receive a reference number for tracking purposes. For urgent matters, contact the DPO directly at{' '}
                <a href="mailto:dataprotection@nyamirapoly.ac.ke" className="text-primary hover:underline">
                  dataprotection@nyamirapoly.ac.ke
                </a>
              </p>
            </div>
          </div>

          <div className="animate-slide-up" style={{ animationDelay: '0.15s' }}>
            <ComplaintFormWizard />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default SubmitComplaint;
