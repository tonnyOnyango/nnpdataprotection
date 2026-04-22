import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Shield, Mail, Phone, MapPin } from 'lucide-react';

export const Footer = () => {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-navy/20 bg-gradient-to-b from-navy to-[hsl(210,65%,18%)] text-navy-foreground py-10">
      <div className="container">
        <div className="grid gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2 text-white mb-3">
              <Shield className="h-5 w-5 text-primary" />
              <span className="font-serif font-semibold">{t('common.appName')}</span>
            </div>
            <p className="text-sm text-white/70">{t('footer.tagline')}</p>
            <p className="mt-2 text-xs text-white/60">{t('footer.registered')}</p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-white">{t('footer.dpoTitle')}</h3>
            <div className="space-y-2 text-sm text-white/70">
              <a href="mailto:dpo@nyamirapoly.ac.ke" className="flex items-center gap-2 hover:text-primary transition-colors">
                <Mail className="h-4 w-4" />
                dpo@nyamirapoly.ac.ke
              </a>
              <a href="mailto:info@nyamirapoly.ac.ke" className="flex items-center gap-2 hover:text-primary transition-colors">
                <Mail className="h-4 w-4" />
                info@nyamirapoly.ac.ke
              </a>
              <a href="tel:+254794519220" className="flex items-center gap-2 hover:text-primary transition-colors">
                <Phone className="h-4 w-4" />
                +254 794 519 220
              </a>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                P.O. Box 382-40500, Nyamira
              </div>
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-semibold text-white">{t('footer.legalTitle')}</h3>
            <div className="space-y-2 text-sm">
              <Link to="/privacy" className="block text-white/70 hover:text-primary transition-colors">{t('footer.privacyNotice')}</Link>
              <a href="https://www.odpc.go.ke" target="_blank" rel="noopener noreferrer" className="block text-white/70 hover:text-primary transition-colors">{t('footer.odpcLink')}</a>
              <Link to="/submit" className="block text-white/70 hover:text-primary transition-colors">{t('footer.fileComplaint')}</Link>
              <Link to="/dsar" className="block text-white/70 hover:text-primary transition-colors">{t('footer.dsarLink')}</Link>
              <Link to="/dsar/track" className="block text-white/70 hover:text-primary transition-colors">{t('footer.trackDSARLink')}</Link>
              <Link to="/track" className="block text-white/70 hover:text-primary transition-colors">{t('footer.trackComplaintLink')}</Link>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-white/20 pt-6 flex flex-col items-center justify-between gap-4 md:flex-row">
          <p className="text-xs text-white/60">© {new Date().getFullYear()} {t('common.appName')}. {t('footer.copyright')}</p>
          <p className="text-xs text-white/60">{t('footer.compliance')}</p>
        </div>
      </div>
    </footer>
  );
};
