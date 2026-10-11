import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Shield, Mail, Phone, MapPin, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';

const PrivacyPolicy = () => {
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1 py-12">
        <div className="container max-w-4xl">
          {/* Header */}
          <div className="mb-10 text-center animate-fade-in">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary">
              <Shield className="h-4 w-4" />
              Document Reference: TNNP/ODPO/001
            </div>
            <h1 className="mb-3 font-serif text-3xl font-bold md:text-4xl">
              Privacy Notice
            </h1>
            <p className="text-muted-foreground">
              The Nyamira National Polytechnic
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              Effective Date: 13th November 2025 | Last Updated: 13th November 2025
            </p>
          </div>

          {/* Content */}
          <div className="prose prose-slate dark:prose-invert max-w-none space-y-8">
            {/* Introduction */}
            <section className="card-elevated p-6 animate-slide-up">
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Introduction</h2>
              <p className="text-muted-foreground leading-relaxed">
                We, The Nyamira National Polytechnic, respect your right to privacy and are committed to protecting 
                the personal data we collect, use, and store. This Privacy Notice explains how we handle personal 
                information in accordance with the <strong className="text-foreground">Data Protection Act, 2019 (Kenya)</strong> and 
                the <strong className="text-foreground">Data Protection (General) Regulations, 2021</strong>.
              </p>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                Using this website does not by itself mean you consent to anything. Each form explains why we need your
                information and the legal reason for using it. Where we rely on consent, we ask for it separately and you may withdraw it at any time.
              </p>
            </section>

            {/* Data We Collect */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.1s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Data We Collect</h2>
              <p className="mb-4 text-muted-foreground">
                We may collect the following categories of personal data through our portal or other interactions with you:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Personal identification information:</strong> Full name, ID/passport number, date of birth, gender, nationality.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Contact information:</strong> Phone number, email address, postal address, physical address.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Academic and professional information:</strong> Student or staff ID, qualifications, enrollment or employment details, transcripts.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Technical information:</strong> IP address, browser type, operating system, and website usage data collected via cookies.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Other information:</strong> Any data voluntarily submitted through forms, surveys, or inquiries.</span>
                </li>
              </ul>
            </section>

            {/* How We Use Your Data */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.2s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">How We Use Your Data</h2>
              <p className="mb-4 text-muted-foreground">
                We collect and process your personal data for the following purposes:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To process applications for admission, employment, or partnerships.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To manage student and staff records.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To provide educational and administrative services.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To communicate important updates, events, or notices.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To comply with legal and regulatory obligations.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>To improve our website and user experience.</span>
                </li>
              </ul>
            </section>

            {/* Lawful Basis */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.3s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Lawful Basis for Processing</h2>
              <p className="mb-4 text-muted-foreground">
                We process personal data based on one or more of the following lawful bases under the Data Protection Act, 2019:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Consent</strong> – where you have given us explicit permission.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Contract</strong> – where processing is necessary to perform a contract with you.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Legal obligation</strong> – where required by law or regulation.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Public interest</strong> – where processing is necessary for the performance of a task carried out in the public interest.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span><strong className="text-foreground">Legitimate interests</strong> – where processing is necessary for our legitimate educational or administrative interests.</span>
                </li>
              </ul>
            </section>

            {/* Data Sharing */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.4s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Data Sharing and Disclosure</h2>
              <p className="mb-4 text-muted-foreground">
                We do not sell or rent personal data to third parties. However, we may share your data:
              </p>
              <ul className="space-y-2 text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>With government regulators such as the Ministry of Education or TVET Authority, as required by law.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>With service providers (e.g., IT, hosting, or payment processors) who process data on our behalf under strict confidentiality and data protection terms.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary">•</span>
                  <span>When required by law enforcement or to comply with a legal obligation.</span>
                </li>
              </ul>
            </section>

            {/* Data Retention */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.5s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Data Retention</h2>
              <p className="text-muted-foreground leading-relaxed">
                We operate this portal on a strict <strong className="text-foreground">data-minimization</strong> basis:
                it is a workflow queue for the Data Protection Officer, not a long-term store of citizens' personal data.
                Once a case is closed we export it to an offline archive and delete the live record.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-muted-foreground">
                <li>• <strong className="text-foreground">Complaints:</strong> deleted 30 days after resolution or rejection.</li>
                <li>• <strong className="text-foreground">DSAR requests:</strong> deleted 30 days after fulfilment.</li>
                <li>• <strong className="text-foreground">Consent records:</strong> retained for the duration of the consent, then deleted 12 months after withdrawal.</li>
                <li>• <strong className="text-foreground">Breach records:</strong> retained for 5 years to meet ODPC statutory reporting obligations; reporter PII is redacted after 1 year.</li>
                <li>• <strong className="text-foreground">Activity log:</strong> rolling 2-year window.</li>
              </ul>
              <p className="mt-4 text-muted-foreground leading-relaxed">
                You may request <strong className="text-foreground">immediate erasure</strong> at any time from our public tracking pages
                (<a className="text-primary underline" href="/track-complaint">Track a complaint</a> or
                <a className="text-primary underline ml-1" href="/track-dsar">Track a DSAR</a>) without waiting for the retention window to expire.
              </p>
            </section>

            {/* Data Security */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.6s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Data Security</h2>
              <p className="text-muted-foreground leading-relaxed">
                We implement appropriate technical and organizational measures to protect your personal data from 
                unauthorized access, loss, misuse, or alteration. This includes secure servers, access controls, 
                and encryption where applicable.
              </p>
            </section>

            {/* Your Rights */}
            <section className="card-elevated p-6 border-2 border-primary/20 animate-slide-up" style={{ animationDelay: '0.7s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Your Data Protection Rights</h2>
              <p className="mb-4 text-muted-foreground">
                Under the Data Protection Act, 2019, you have the right to:
              </p>
              <ul className="space-y-3 text-muted-foreground">
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">1</span>
                  <span><strong className="text-foreground">Be informed</strong> about how your data is used.</span>
                </li>
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">2</span>
                  <span><strong className="text-foreground">Access</strong> your personal data.</span>
                </li>
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">3</span>
                  <span><strong className="text-foreground">Request correction</strong> or deletion of your data.</span>
                </li>
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">4</span>
                  <span><strong className="text-foreground">Object to processing</strong> of your data.</span>
                </li>
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">5</span>
                  <span><strong className="text-foreground">Withdraw consent</strong> (where processing is based on consent).</span>
                </li>
                <li className="flex gap-3 items-start">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-medium text-primary">6</span>
                  <span><strong className="text-foreground">Lodge a complaint</strong> with the Office of the Data Protection Commissioner (ODPC).</span>
                </li>
              </ul>
              <p className="mt-4 text-sm text-muted-foreground">
                Requests to exercise these rights can be made through the contact details below.
              </p>
            </section>

            {/* Cookies */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.8s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Use of Cookies</h2>
              <p className="text-muted-foreground leading-relaxed">
                Our website uses cookies to enhance your browsing experience. Cookies help us understand site usage 
                and improve functionality. You can manage or disable cookies through your browser settings.
              </p>
            </section>

            {/* International Transfers */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '0.9s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Where Your Data Is Processed</h2>
              <p className="text-muted-foreground leading-relaxed">
                This portal is hosted on <strong className="text-foreground">Lovable Cloud</strong> (built on Supabase and Amazon Web Services)
                in a data centre located outside Kenya. Cross-border transfers are governed by <strong className="text-foreground">sections 48–50 of the
                Data Protection Act 2019</strong> and Part VI of the Data Protection (General) Regulations 2021. We rely on the following:
              </p>
              <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li>• The processing is <strong className="text-foreground">necessary for the performance of the Polytechnic's institutional duties</strong>.</li>
                <li>• <strong className="text-foreground">Safeguards we apply</strong>: encryption in transit and at rest, role-based access controls and audit logging. Contract terms with the hosting provider are held by the Data Protection Officer and are available on request.</li>
              </ul>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                To further reduce cross-border exposure we <strong className="text-foreground">minimize what is collected</strong>, <strong className="text-foreground">purge closed cases quickly</strong>
                (see Data Retention above), and export the DPO's authoritative archive to storage under the direct control of the
                Polytechnic. We keep under review whether any processing is covered by the data localisation rules in s.50 of the Act and
                Regulation 26 of the General Regulations, and will keep a copy in Kenya where those rules apply.
              </p>
              <p className="mt-3 text-muted-foreground leading-relaxed">
                If you prefer not to use this online portal, please contact the Data Protection Officer to submit your
                complaint or DSAR through an alternative channel (email, phone or in person).
              </p>
            </section>

            {/* Changes */}
            <section className="card-elevated p-6 animate-slide-up" style={{ animationDelay: '1s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Changes to This Notice</h2>
              <p className="text-muted-foreground leading-relaxed">
                We may update this Privacy Notice from time to time to reflect changes in legal, technical, or 
                operational requirements. The latest version will always be available on our website, with the 
                effective date indicated at the top.
              </p>
            </section>

            {/* Contact DPO */}
            <section className="card-elevated p-6 bg-primary/5 border-primary/20 animate-slide-up" style={{ animationDelay: '1.1s' }}>
              <h2 className="mb-4 font-serif text-xl font-semibold text-foreground">Contact Us</h2>
              <p className="mb-6 text-muted-foreground">
                If you have any questions, concerns, or wish to exercise your data protection rights, please contact:
              </p>
              
              <div className="rounded-lg border border-border bg-background p-6">
                <h3 className="mb-4 font-serif font-semibold text-foreground">Data Protection Officer (DPO)</h3>
                <p className="mb-4 text-muted-foreground">The Nyamira National Polytechnic</p>
                
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <Mail className="h-4 w-4 text-primary" />
                    <a href="mailto:dpo@nyamirapoly.ac.ke" className="hover:text-primary transition-colors">
                      dpo@nyamirapoly.ac.ke
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <Mail className="h-4 w-4 text-primary" />
                    <a href="mailto:info@nyamirapoly.ac.ke" className="hover:text-primary transition-colors">
                      info@nyamirapoly.ac.ke
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <Phone className="h-4 w-4 text-primary" />
                    <a href="tel:+254794519220" className="hover:text-primary transition-colors">
                      +254 794 519 220
                    </a>
                  </div>
                  <div className="flex items-center gap-3 text-muted-foreground">
                    <MapPin className="h-4 w-4 text-primary" />
                    <span>P.O. Box 382-40500, Nyamira</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 rounded-lg border border-border bg-muted/50 p-4">
                <p className="text-sm text-muted-foreground">
                  <strong className="text-foreground">ODPC Complaints:</strong> If you are not satisfied with our response, 
                  you have the right to lodge a complaint with the Office of the Data Protection Commissioner (ODPC).
                </p>
                <Button variant="outline" size="sm" className="mt-3" asChild>
                  <a href="https://www.odpc.go.ke" target="_blank" rel="noopener noreferrer">
                    Visit ODPC Website
                    <ExternalLink className="ml-2 h-3 w-3" />
                  </a>
                </Button>
              </div>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default PrivacyPolicy;
