import { LogOut, User, UserCheck } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { useAuth } from '@/hooks/useAuth';
import logo from '@/assets/logo.jpg';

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
          <img 
            src={logo} 
            alt="The Nyamira National Polytechnic Logo" 
            className="h-12 w-12 object-contain transition-transform group-hover:scale-105"
          />
          <div className="flex flex-col">
            <span className="font-serif text-lg font-semibold leading-tight">
              The Nyamira National Polytechnic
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
              <Button variant="ghost" asChild>
                <Link to="/track">Track Complaint</Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link to="/dsar">
                  <UserCheck className="h-4 w-4 mr-1" />
                  DSAR
                </Link>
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
