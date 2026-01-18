import { Link } from 'react-router-dom';
import { Shield, Mail, Phone, MapPin } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="border-t border-border bg-muted/30 py-10">
      <div className="container">
        <div className="grid gap-8 md:grid-cols-3">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 text-foreground mb-3">
              <Shield className="h-5 w-5 text-primary" />
              <span className="font-serif font-semibold">
                Nyamira National Polytechnic
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Data Protection Complaints Portal
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Registered Data Controller with ODPC
            </p>
          </div>

          {/* DPO Contact */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              Data Protection Officer
            </h3>
            <div className="space-y-2 text-sm text-muted-foreground">
              <a 
                href="mailto:dpo@nyamirapoly.ac.ke" 
                className="flex items-center gap-2 hover:text-primary transition-colors"
              >
                <Mail className="h-4 w-4" />
                dpo@nyamirapoly.ac.ke
              </a>
              <a 
                href="mailto:info@nyamirapoly.ac.ke" 
                className="flex items-center gap-2 hover:text-primary transition-colors"
              >
                <Mail className="h-4 w-4" />
                info@nyamirapoly.ac.ke
              </a>
              <a 
                href="tel:+254794519220" 
                className="flex items-center gap-2 hover:text-primary transition-colors"
              >
                <Phone className="h-4 w-4" />
                +254 794 519 220
              </a>
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4" />
                P.O. Box 382-40500, Nyamira
              </div>
            </div>
          </div>

          {/* Links */}
          <div>
            <h3 className="mb-3 text-sm font-semibold text-foreground">
              Legal & Compliance
            </h3>
            <div className="space-y-2 text-sm">
              <Link 
                to="/privacy" 
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                Privacy Notice
              </Link>
              <a 
                href="https://www.odpc.go.ke" 
                target="_blank" 
                rel="noopener noreferrer"
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                Office of Data Protection Commissioner
              </a>
              <Link 
                to="/submit" 
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                File a Complaint
              </Link>
              <Link 
                to="/dsar" 
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                Data Subject Access Request
              </Link>
              <Link 
                to="/dsar/track" 
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                Track DSAR Request
              </Link>
              <Link 
                to="/track" 
                className="block text-muted-foreground hover:text-primary transition-colors"
              >
                Track Your Complaint
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-border pt-6 flex flex-col items-center justify-between gap-4 md:flex-row">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Nyamira National Polytechnic. All rights reserved.
          </p>
          <p className="text-xs text-muted-foreground">
            Compliant with the Data Protection Act, 2019 (Kenya)
          </p>
        </div>
      </div>
    </footer>
  );
};
