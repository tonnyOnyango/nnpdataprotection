import { Shield, LogOut, User } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { useAuth } from '@/hooks/useAuth';

export const Header = () => {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const { user, isDPO, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-transform group-hover:scale-105">
            <Shield className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-serif text-lg font-semibold leading-tight">
              Nyamira Polytechnic
            </span>
            <span className="text-xs text-muted-foreground">
              Data Protection Portal
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          {!isAdmin ? (
            <>
              <Button variant="ghost" asChild>
                <Link to="/">Home</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/submit">Report Violation</Link>
              </Button>
              {user ? (
                <>
                  {isDPO && (
                    <Button variant="outline" asChild>
                      <Link to="/admin">DPO Dashboard</Link>
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign Out">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button variant="outline" asChild>
                  <Link to="/auth">
                    <User className="h-4 w-4" />
                    DPO Login
                  </Link>
                </Button>
              )}
            </>
          ) : (
            <>
              <Button variant="ghost" asChild>
                <Link to="/">Public Portal</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/admin">Dashboard</Link>
              </Button>
              {user && (
                <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign Out">
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
