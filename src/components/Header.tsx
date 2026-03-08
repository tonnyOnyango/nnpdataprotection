import { LogOut, User, ChevronDown, FileText, Search, UserCheck, AlertTriangle } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from './ui/button';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from './ThemeToggle';
import logo from '@/assets/logo.jpg';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';

export const Header = () => {
  const location = useLocation();
  const isAdmin = location.pathname.startsWith('/admin');
  const { user, isDPO, signOut } = useAuth();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-navy/20 bg-navy text-navy-foreground shadow-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <img 
            src={logo} 
            alt="The Nyamira National Polytechnic Logo" 
            className="h-12 w-12 object-contain transition-transform group-hover:scale-105"
          />
          <div className="flex flex-col">
            <span className="font-serif text-lg font-semibold leading-tight text-white">
              The Nyamira National Polytechnic
            </span>
            <span className="text-xs text-white/70">
              Data Protection Portal
            </span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          {!isAdmin ? (
            <>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/">Home</Link>
              </Button>
              
              {/* Services Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-1 text-white/90 hover:text-white hover:bg-white/10">
                    Services
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-popover">
                  <DropdownMenuLabel className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-primary" />
                    Report Violations
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/submit" className="flex items-center gap-2 cursor-pointer">
                      <FileText className="h-4 w-4" />
                      Submit Complaint
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/track" className="flex items-center gap-2 cursor-pointer">
                      <Search className="h-4 w-4" />
                      Track Complaint
                    </Link>
                  </DropdownMenuItem>
                  
                  <DropdownMenuSeparator />
                  
                  <DropdownMenuLabel className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-primary" />
                    Data Subject Rights
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/dsar" className="flex items-center gap-2 cursor-pointer">
                      <FileText className="h-4 w-4" />
                      Submit DSAR Request
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/dsar/track" className="flex items-center gap-2 cursor-pointer">
                      <Search className="h-4 w-4" />
                      Track DSAR Status
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {user ? (
                <>
                  {isDPO && (
                    <Button variant="outline" asChild className="border-white/30 text-white hover:bg-white/10 hover:text-white">
                      <Link to="/admin">DPO Dashboard</Link>
                    </Button>
                  )}
              <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign Out" aria-label="Sign Out" className="text-white/90 hover:text-white hover:bg-white/10">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90 border-none transition-transform duration-200 hover:scale-105">
                  <Link to="/auth">
                    <User className="h-4 w-4" />
                    DPO Login
                  </Link>
                </Button>
              )}
              <ThemeToggle />
            </>
          ) : (
            <>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/">Public Portal</Link>
              </Button>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/admin">Dashboard</Link>
              </Button>
              {user && (
                <Button variant="ghost" size="icon" onClick={handleSignOut} title="Sign Out" aria-label="Sign Out" className="text-white/90 hover:text-white hover:bg-white/10">
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
              <ThemeToggle />
            </>
          )}
        </nav>
      </div>
    </header>
  );
};