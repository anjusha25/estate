import { useMemo } from 'react';
import { Heart, Info, LogIn } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { EmptyState } from '@/components/common/EmptyState';
import { PropertyCard } from '@/components/marketplace/PropertyCard';
import { Button } from '@/components/ui/button';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppSelector } from '@/store/hooks';
import { getPublicApprovedProperties } from '@/utils/marketplace';

export function FavouritesPage() {
  const favouriteIds = useAppSelector((state) => state.marketplace.favouritePropertyIds);
  const auth = useAppSelector((state) => state.auth);

  const savedProperties = useMemo(() => {
    const approved = getPublicApprovedProperties(MOCK_PROPERTIES);
    return approved.filter((p) => favouriteIds.includes(p.id));
  }, [favouriteIds]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'Saved Favourites' },
        ]}
      />

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
            Saved Favourite Properties
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Properties you have bookmarked locally during your browsing session.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to={ROUTE_PATHS.MARKETPLACE}>Browse Marketplace</Link>
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BAE6FD] bg-info-soft/50 p-3.5 text-xs text-muted-foreground">
        <div className="flex items-start gap-2.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
          <span>
            {auth.isAuthenticated
              ? `Signed in as ${auth.userName} (${auth.role}). Favourites are stored locally in this frontend demo and ready for backend account sync.`
              : 'Sign in as a Customer / Property Owner to associate favourites with your account and return directly to this list.'}
          </span>
        </div>
        {!auth.isAuthenticated && (
          <Button asChild size="sm" variant="outline">
            <Link to={`${ROUTE_PATHS.AUTH.LOGIN}?redirect=${encodeURIComponent(ROUTE_PATHS.FAVOURITES)}`}>
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </Link>
          </Button>
        )}
      </div>

      {savedProperties.length === 0 ? (
        <EmptyState
          icon={<Heart className="h-6 w-6" />}
          title="No saved properties yet"
          description="Click the heart icon on any property card or detail page to save listings for quick comparison."
          action={
            <Button asChild>
              <Link to={ROUTE_PATHS.MARKETPLACE}>Explore Properties</Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {savedProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      )}
    </div>
  );
}
