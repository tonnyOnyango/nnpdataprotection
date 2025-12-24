import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { ComplaintForm } from '@/components/ComplaintForm';
import { AlertCircle } from 'lucide-react';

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
              Complete the form below to file a complaint against a data controller 
              for violation of the Data Protection Act, 2019.
            </p>
          </div>

          {/* Important Notice */}
          <div className="mb-8 flex items-start gap-3 rounded-lg border border-warning/30 bg-warning/10 p-4 animate-slide-up">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
            <div className="text-sm">
              <p className="mb-1 font-medium text-foreground">Before you submit:</p>
              <ul className="list-disc space-y-1 pl-4 text-muted-foreground">
                <li>Ensure you have first tried to resolve the matter directly with the data controller</li>
                <li>Gather any supporting documents, emails, or evidence</li>
                <li>Complaints must be filed within 3 years of the incident</li>
              </ul>
            </div>
          </div>

          <div className="animate-slide-up" style={{ animationDelay: '0.1s' }}>
            <ComplaintForm />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default SubmitComplaint;
