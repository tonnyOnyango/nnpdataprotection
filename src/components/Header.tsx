import { LogOut, User, ChevronDown, FileText, Search, UserCheck, AlertTriangle, ClipboardList } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from './ui/button';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from './ThemeToggle';
import { LanguageToggle } from './LanguageToggle';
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
  const { t } = useTranslation();

  const handleSignOut = async () => {
    await signOut();
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-navy/20 bg-navy text-navy-foreground shadow-md">
      <div className="container flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-3 group">
          <img
            src={logo}
            alt={t('common.appName')}
            className="h-12 w-12 object-contain transition-transform group-hover:scale-105"
          />
          <div className="flex flex-col">
            <span className="font-serif text-lg font-semibold leading-tight text-white">
              {t('common.appName')}
            </span>
            <span className="text-xs text-white/70">{t('common.portalName')}</span>
          </div>
        </Link>

        <nav className="flex items-center gap-2">
          {!isAdmin ? (
            <>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/">{t('nav.home')}</Link>
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="gap-1 text-white/90 hover:text-white hover:bg-white/10">
                    {t('nav.services')}
                    <ChevronDown className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56 bg-popover">
                  <DropdownMenuLabel className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-primary" />
                    {t('nav.reportViolations')}
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/submit" className="flex items-center gap-2 cursor-pointer">
                      <FileText className="h-4 w-4" />
                      {t('nav.submitComplaint')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/track" className="flex items-center gap-2 cursor-pointer">
                      <Search className="h-4 w-4" />
                      {t('nav.trackComplaint')}
                    </Link>
                  </DropdownMenuItem>

                  <DropdownMenuSeparator />

                  <DropdownMenuLabel className="flex items-center gap-2">
                    <UserCheck className="h-4 w-4 text-primary" />
                    {t('nav.dataSubjectRights')}
                  </DropdownMenuLabel>
                  <DropdownMenuItem asChild>
                    <Link to="/dsar" className="flex items-center gap-2 cursor-pointer">
                      <FileText className="h-4 w-4" />
                      {t('nav.submitDSAR')}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link to="/dsar/track" className="flex items-center gap-2 cursor-pointer">
                      <Search className="h-4 w-4" />
                      {t('nav.trackDSAR')}
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {user ? (
                <>
                  <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                    <Link to="/my-requests" className="flex items-center gap-1.5">
                      <ClipboardList className="h-4 w-4" />
                      {t('nav.myRequests')}
                    </Link>
                  </Button>
                  {isDPO && (
                    <Button variant="outline" asChild className="border-white/30 text-white hover:bg-white/10 hover:text-white">
                      <Link to="/admin">{t('nav.dpoDashboard')}</Link>
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={handleSignOut} title={t('nav.signOut')} aria-label={t('nav.signOut')} className="text-white/90 hover:text-white hover:bg-white/10">
                    <LogOut className="h-4 w-4" />
                  </Button>
                </>
              ) : (
                <Button asChild className="bg-primary text-primary-foreground hover:bg-primary/90 border-none transition-transform duration-200 hover:scale-105">
                  <Link to="/auth">
                    <User className="h-4 w-4" />
                    {t('nav.dpoLogin')}
                  </Link>
                </Button>
              )}
              <LanguageToggle />
              <ThemeToggle />
            </>
          ) : (
            <>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/">{t('nav.publicPortal')}</Link>
              </Button>
              <Button variant="ghost" asChild className="text-white/90 hover:text-white hover:bg-white/10">
                <Link to="/admin">{t('nav.dashboard')}</Link>
              </Button>
              {user && (
                <Button variant="ghost" size="icon" onClick={handleSignOut} title={t('nav.signOut')} aria-label={t('nav.signOut')} className="text-white/90 hover:text-white hover:bg-white/10">
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
              <LanguageToggle />
              <ThemeToggle />
            </>
          )}
        </nav>
      </div>
    </header>
  );
};
