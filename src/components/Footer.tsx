import { Shield } from 'lucide-react';

export const Footer = () => {
  return (
    <footer className="border-t border-border bg-muted/30 py-8">
      <div className="container">
        <div className="flex flex-col items-center justify-between gap-4 md:flex-row">
          <div className="flex items-center gap-2 text-muted-foreground">
            <Shield className="h-4 w-4" />
            <span className="text-sm">
              Nyamira National Polytechnic
            </span>
          </div>
          <div className="flex flex-col items-center gap-2 text-center md:items-end md:text-right">
            <p className="text-xs text-muted-foreground">
              Internal Complaints Management System
            </p>
            <p className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} Nyamira National Polytechnic
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};
