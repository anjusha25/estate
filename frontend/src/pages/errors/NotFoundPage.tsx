import { ArrowLeft, Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-primary">
        <Compass className="h-8 w-8" />
      </div>
      <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-secondary">
        Error 404
      </p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-foreground sm:text-4xl">
        Page Not Found
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        The page or property route you requested could not be found. Return to the home page or
        browse active listings in the marketplace.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button asChild>
          <Link to={ROUTE_PATHS.HOME}>
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to={ROUTE_PATHS.MARKETPLACE}>Explore Marketplace</Link>
        </Button>
      </div>
    </div>
  );
}
