import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { PublicStatsWidget } from '@/components/PublicStatsWidget';
import { Shield, FileText, Scale, CheckCircle, ArrowRight, UserCheck, Search } from 'lucide-react';

const Index = () => {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-col">
      <Header />

      <main className="flex-1">
        <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-primary/5 to-background py-20 md:py-28">
          <div className="container">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-4 py-1.5 text-sm text-primary animate-fade-in">
                <Shield className="h-4 w-4" />
                {t('home.heroTagline')}
              </div>

              <h1 className="mb-6 font-serif text-4xl font-bold tracking-tight md:text-5xl lg:text-6xl animate-slide-up" style={{ animationDelay: '0.1s' }}>
                {t('home.heroTitle1')}{' '}
                <span className="text-primary">{t('home.heroTitle2')}</span>
              </h1>

              <p className="mb-8 text-lg text-muted-foreground md:text-xl animate-slide-up" style={{ animationDelay: '0.2s' }}>
                {t('home.heroSubtitle')}
              </p>

              <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center animate-slide-up" style={{ animationDelay: '0.3s' }}>
                <Button variant="hero" size="xl" asChild>
                  <Link to="/submit">
                    <FileText className="h-5 w-5" />
                    {t('home.ctaReport')}
                  </Link>
                </Button>
                <Button variant="outline" size="lg" asChild>
                  <Link to="/admin">
                    {t('home.ctaAdmin')}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
          </div>

          <div className="absolute -left-20 top-20 h-64 w-64 rounded-full bg-primary/5 blur-3xl" />
          <div className="absolute -right-20 bottom-20 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        </section>

        <section className="py-16 md:py-24">
          <div className="container">
            <div className="mx-auto mb-12 max-w-2xl text-center">
              <h2 className="mb-4 font-serif text-3xl font-bold">{t('home.rightsTitle')}</h2>
              <p className="text-muted-foreground">
                {t('home.rightsSubtitle')}{' '}
                <Link to="/privacy" className="text-primary hover:underline">{t('home.readPrivacyNotice')}</Link>
              </p>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Scale className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">{t('home.feature1Title')}</h3>
                <p className="text-sm text-muted-foreground">{t('home.feature1Body')}</p>
              </div>

              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Shield className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">{t('home.feature2Title')}</h3>
                <p className="text-sm text-muted-foreground">{t('home.feature2Body')}</p>
              </div>

              <div className="card-elevated p-6 text-center">
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CheckCircle className="h-7 w-7" />
                </div>
                <h3 className="mb-2 font-serif text-lg font-semibold">{t('home.feature3Title')}</h3>
                <p className="text-sm text-muted-foreground">{t('home.feature3Body')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border py-12">
          <div className="container">
            <div className="mx-auto mb-8 max-w-2xl text-center">
              <h2 className="mb-2 font-serif text-2xl font-bold">{t('home.statsTitle')}</h2>
              <p className="text-sm text-muted-foreground">{t('home.statsSubtitle')}</p>
            </div>
            <PublicStatsWidget />
          </div>
        </section>

        <section className="border-t border-border bg-primary/5 py-16">
          <div className="container">
            <div className="mx-auto max-w-4xl">
              <div className="grid gap-8 md:grid-cols-2 items-center">
                <div>
                  <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-sm text-primary">
                    <UserCheck className="h-4 w-4" />
                    {t('home.dsarTagline')}
                  </div>
                  <h2 className="mb-4 font-serif text-2xl font-bold">{t('home.dsarTitle')}</h2>
                  <p className="mb-6 text-muted-foreground">{t('home.dsarBody')}</p>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button variant="hero" size="lg" asChild>
                      <Link to="/dsar">
                        <UserCheck className="h-5 w-5" />
                        {t('home.submitDSAR')}
                      </Link>
                    </Button>
                    <Button variant="outline" size="lg" asChild>
                      <Link to="/dsar/track">
                        <Search className="h-4 w-4" />
                        {t('home.trackDSAR')}
                      </Link>
                    </Button>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">{t('home.rightAccess')}</div>
                    <p className="text-xs text-muted-foreground">{t('home.rightAccessDesc')}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">{t('home.rightRectify')}</div>
                    <p className="text-xs text-muted-foreground">{t('home.rightRectifyDesc')}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">{t('home.rightErase')}</div>
                    <p className="text-xs text-muted-foreground">{t('home.rightEraseDesc')}</p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-4 text-center">
                    <div className="mb-2 text-2xl font-bold text-primary">{t('home.rightPort')}</div>
                    <p className="text-xs text-muted-foreground">{t('home.rightPortDesc')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="border-t border-border bg-muted/30 py-16">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="mb-4 font-serif text-2xl font-bold">{t('home.ctaTitle')}</h2>
              <p className="mb-6 text-muted-foreground">{t('home.ctaBody')}</p>
              <Button variant="hero" size="lg" asChild>
                <Link to="/submit">
                  {t('home.getStarted')}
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
