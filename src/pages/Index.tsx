import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { PublicStatsWidget } from '@/components/PublicStatsWidget';
import { Shield, FileText, Scale, CheckCircle, ArrowRight, UserCheck, Search } from 'lucide-react';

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
                Data Protection Portal
              </div>
              
              <h1 className="mb-6 font-serif text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl animate-slide-up" style={{ animationDelay: '0.1s' }}>
                The Nyamira National{' '}
                <span className="text-primary">Polytechnic</span>
              </h1>
              
              <p className="mb-8 text-lg text-muted-foreground md:text-xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
                Report data protection concerns under the Kenya Data Protection Act, 2019.
                Your privacy matters — we're committed to addressing violations promptly and fairly.
              </p>
              
              <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center animate-slide-up" style={{ animationDelay: '0.3s' }}>
                <Button variant="hero" size="xl" asChild>
                  <Link to="/submit">
                    <FileText className="h-5 w-5" />
                    Report a Privacy Violation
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
                Your Data Rights Under the DPA 2019
              </h2>
              <p className="text-muted-foreground">
                The Kenya Data Protection Act protects your right to privacy. As a data subject,
                you have rights including access, correction, and deletion of your personal data.{' '}
                <Link to="/privacy" className="text-primary hover:underline">
                  Read our Privacy Notice
                </Link>
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Scale className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">DPA Compliant Process</h3>
                <p className="text-sm text-muted-foreground">
                  All complaints are reviewed in accordance with the Data Protection Act, 2019
                  and ODPC guidelines.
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
                  Our DPO investigates complaints within 14 working days and works 
                  towards fair and timely resolution.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Stats Section */}
        <section className="border-t border-border py-12">
          <div className="container">
            <div className="mx-auto mb-8 max-w-2xl text-center">
              <h2 className="mb-2 font-serif text-2xl font-bold">Complaint Statistics</h2>
              <p className="text-sm text-muted-foreground">
                Transparency in how we handle data protection complaints
              </p>
            </div>
            <PublicStatsWidget />
          </div>
        </section>

        {/* DSAR Section */}
        <section className="border-t border-border bg-primary/5 py-16">
          <div className="container">
            <div className="mx-auto max-w-4xl">
              <div className="grid gap-8 md:grid-cols-2 items-center">
                <div>
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm text-primary">
                    <UserCheck className="h-4 w-4" />
                    Data Subject Rights
                  </div>
                  <h2 className="mb-4 font-serif text-2xl font-bold">
                    Exercise Your Data Rights
                  </h2>
                  <p className="mb-6 text-muted-foreground">
                    Under the Kenya Data Protection Act 2019, you have the right to access, 
                    correct, delete, or transfer your personal data. Submit a Data Subject 
                    Access Request (DSAR) to exercise these rights.
                  </p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button variant="hero" size="lg" asChild>
                      <Link to="/dsar">
                        <UserCheck className="h-5 w-5" />
                        Submit DSAR Request
                      </Link>
                    </Button>
                    <Button variant="outline" size="lg" asChild>
                      <Link to="/dsar/track">
                        <Search className="h-4 w-4" />
                        Track DSAR Status
                      </Link>
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">Access</div>
                    <p className="text-xs text-muted-foreground">Request a copy of your data</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">Rectify</div>
                    <p className="text-xs text-muted-foreground">Correct inaccurate data</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">Erase</div>
                    <p className="text-xs text-muted-foreground">Delete your personal data</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">Port</div>
                    <p className="text-xs text-muted-foreground">Transfer your data</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="border-t border-border bg-muted/30 py-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="mb-4 font-serif text-2xl font-bold">
                Ready to Report a Privacy Concern?
              </h2>
              <p className="mb-6 text-muted-foreground">
                Whether you're a student, staff, alumni, or external party — if your data rights
                have been violated, our DPO is here to help.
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
