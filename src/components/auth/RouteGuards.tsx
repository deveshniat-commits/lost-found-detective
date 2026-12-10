import { Loader2, ShieldAlert } from 'lucide-react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { buttonClassNames } from '../ui/Button';
import { Card } from '../ui/Card';

function SessionLoadingScreen({ message = 'Restoring your session...' }: { message?: string }) {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16"
      role="status"
      aria-live="polite"
    >
      <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <SessionLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <SessionLoadingScreen message="Checking session..." />;
  }

  if (isAuthenticated) {
    const destination =
      (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ||
      '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}

export function AdminRoute() {
  const { isAuthenticated, isAdmin, isLoading, isProfileLoading } = useAuth();
  const location = useLocation();

  if (isLoading || (isAuthenticated && isProfileLoading)) {
    return <SessionLoadingScreen message="Verifying administrator privileges..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-[55vh] items-center justify-center px-4 py-12">
        <Card className="max-w-md text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <p className="mt-4 text-xs font-bold tracking-widest text-rose-600 uppercase">
            403 — Unauthorized
          </p>
          <h1 className="mt-1 text-2xl font-bold text-[#0B1437]">
            Administrator Access Required
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Your account does not have verified administrator privileges. Role elevation
            is restricted to trusted server-side administration.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <Link
              to="/dashboard"
              className={buttonClassNames({ variant: 'primary', size: 'sm' })}
            >
              Return to Dashboard
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <Outlet />;
}
