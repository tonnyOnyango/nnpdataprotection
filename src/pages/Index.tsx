import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Shield, FileText, Scale, CheckCircle, ArrowRight } from 'lucide-react';

const Index = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      
      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-primary/5 to-background py-20 md:py-28">
          <div className="container">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary animate-fade-in">
                <Shield className="h-4 w-4" />
                Internal Portal
              </div>
              
              <h1 className="mb-6 font-serif text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl animate-slide-up" style={{ animationDelay: '0.1s' }}>
                Nyamira National{' '}
                <span className="text-primary">Polytechnic</span>
              </h1>
              
              <p className="mb-8 text-lg text-muted-foreground md:text-xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
                Submit and track institutional complaints. We're committed to addressing 
                your concerns promptly and fairly.
              </p>
              
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center animate-slide-up" style={{ animationDelay: '0.3s' }}>
                <Button variant="hero" size="xl" asChild>
                  <Link to="/submit">
                    <FileText className="h-5 w-5" />
                    Submit a Complaint
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="/admin">
                    View Admin Portal
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>
          
          {/* Decorative elements */}
          <div className="absolute -left-20 top-20 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />
          <div className="absolute -right-20 bottom-20 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        </section>

        {/* Features Section */}
        <section className="py-16 md:py-24">
          <div className="container">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="mb-4 font-serif text-3xl font-bold">
                Our Commitment to You
              </h2>
              <p className="text-muted-foreground">
                Nyamira National Polytechnic is committed to addressing all complaints 
                with transparency, fairness, and efficiency.
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Scale className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">Fair Process</h3>
                <p className="text-sm text-muted-foreground">
                  All complaints are reviewed impartially following established 
                  institutional policies and procedures.
                </p>
              </div>

              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Shield className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">Confidential Handling</h3>
                <p className="text-sm text-muted-foreground">
                  Your complaint details are handled with strict confidentiality 
                  and shared only with authorized personnel.
                </p>
              </div>

              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CheckCircle className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">Timely Resolution</h3>
                <p className="text-sm text-muted-foreground">
                  Our team investigates complaints promptly and works 
                  towards fair and timely resolution.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="border-t border-border bg-muted/30 py-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="mb-4 font-serif text-2xl font-bold">
                Ready to File a Complaint?
              </h2>
              <p className="mb-6 text-muted-foreground">
                Our online form makes it easy to submit your data protection complaint.
                You'll receive updates as your case progresses.
              </p>
              <Button variant="hero" size="lg" asChild>
                <Link to="/submit">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
};

export default Index;
