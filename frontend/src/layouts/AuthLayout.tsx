import { ArrowLeft } from 'lucide-react';
import { Link, Outlet } from 'react-router-dom';
import { BrandLogo } from '@/components/common/BrandLogo';
import { ToastContainer } from '@/components/common/ToastContainer';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to={ROUTE_PATHS.HOME}>
            <BrandLogo showTagline />
          </Link>
          <Link
            to={ROUTE_PATHS.HOME}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Public Website
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 py-10 sm:px-6">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface py-4 text-center text-xs text-muted-foreground">
        Keystone Real Estate Platform • Phase 3 Unified Authentication & Registration (Frontend Demo)
      </footer>
      <ToastContainer />
    </div>
  );
}
