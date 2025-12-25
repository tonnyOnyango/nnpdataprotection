import { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from './ui/button';
import { Link } from 'react-router-dom';

interface ProtectedRouteProps {
  children: ReactNode;
  requireDPO?: boolean;
  requireAdmin?: boolean;
}

export const ProtectedRoute = ({
  children,
  requireDPO = false,
  requireAdmin = false,
}: ProtectedRouteProps) => {
  const { user, isLoading, isDPO, isAdmin } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-center">
          <Loader2 className="mx-auto h-12 w-12 animate-spin text-primary" />
          <p className="mt-4 text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  // Check role requirements
  if (requireAdmin && !isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="card-elevated mx-4 max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h2 className="mb-2 font-serif text-xl font-bold">Access Denied</h2>
          <p className="mb-6 text-muted-foreground">
            You don't have admin privileges to access this page.
          </p>
          <Button asChild>
            <Link to="/">Return Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  if (requireDPO && !isDPO) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="card-elevated mx-4 max-w-md p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10 text-destructive">
            <ShieldAlert className="h-8 w-8" />
          </div>
          <h2 className="mb-2 font-serif text-xl font-bold">Access Denied</h2>
          <p className="mb-6 text-muted-foreground">
            This page is only accessible to Data Protection Officers. If you believe
            you should have access, please contact the system administrator.
          </p>
          <Button asChild>
            <Link to="/">Return Home</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
