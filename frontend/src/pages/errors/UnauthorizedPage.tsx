import { ArrowLeft, Home, ShieldAlert } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function UnauthorizedPage() {
  const { auth, dashboardPath } = useAuth();
  const location = useLocation();
  const state = location.state as { from?: string; reason?: string } | null;

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-destructive-soft text-destructive">
        <ShieldAlert className="h-8 w-8" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-destructive">
        Access Restricted (403)
      </p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground sm:text-4xl">
        Unauthorized Access
      </h1>
      <p className="mt-2 max-w-lg text-sm text-muted-foreground">
        {state?.reason ??
          'Your current role, organization, or assigned permissions do not grant access to this page.'}
      </p>
      {state?.from && (
        <p className="mt-2 text-xs text-muted-foreground">
          Requested route: <code className="rounded bg-muted px-1.5 py-0.5 text-foreground">{state.from}</code>
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {auth.isAuthenticated && (
          <Button asChild>
            <Link to={dashboardPath}>
              <ArrowLeft className="h-4 w-4" />
              Return to My Dashboard
            </Link>
          </Button>
        )}
        <Button asChild variant="outline">
          <Link to={ROUTE_PATHS.HOME}>
            <Home className="h-4 w-4" />
            Public Website
          </Link>
        </Button>
      </div>
    </div>
  );
}
