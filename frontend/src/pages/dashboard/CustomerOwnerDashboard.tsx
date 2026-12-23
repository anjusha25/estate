import { useEffect, useState } from 'react';
import { Heart, Home, KeyRound } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { useAppSelector } from '@/store/hooks';

export function CustomerOwnerDashboard() {
  const { auth } = useAuth();
  const favCount = useAppSelector((state) => state.marketplace.favouritePropertyIds.length);
  const [listingsCount, setListingsCount] = useState(0);
  const [rentalsCount, setRentalsCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mpRes, rRes] = await Promise.all([
        platformApi.marketplace.listManagedListings({ scope: 'manage' }).catch(() => ({ count: 0 })),
        platformApi.rentals.listProperties({ status: 'available' }).catch(() => ({ count: 0 })),
      ]);
      setListingsCount(mpRes?.count ?? (Array.isArray(mpRes) ? mpRes.length : 0));
      setRentalsCount(rRes?.count ?? (Array.isArray(rRes) ? rRes.length : 0));
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load customer portal summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading) return <LoadingIndicator label="Loading Customer & Property Owner Portal..." />;
  if (error) return <ErrorState title="Portal Unavailable" description={error} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Customer & Property Owner Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Welcome, {auth.userName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Track your own property listings, available rentals, and saved marketplace properties.
          </p>
        </div>
        <StatusBadge label="Own Records Only" tone="success" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <KpiCard
          label="My Property Listings"
          value={listingsCount}
          sublabel="Submissions & owned properties"
          icon={<Home className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.PROPERTIES}
        />
        <KpiCard
          label="Available Rentals"
          value={rentalsCount}
          sublabel="Properties open for rent"
          icon={<KeyRound className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.RENTALS}
        />
        <KpiCard
          label="Saved Properties"
          value={favCount}
          sublabel="Marketplace favourites"
          icon={<Heart className="h-4 w-4" />}
          to={ROUTE_PATHS.FAVOURITES}
        />
      </div>

      <QuickActionsPanel
        actions={[
          { id: 'cu-mp', label: 'Explore Marketplace', description: 'Browse approved properties', to: ROUTE_PATHS.MARKETPLACE },
          { id: 'cu-01', label: 'My Property Listings', description: 'Submit & track your listings', to: ROUTE_PATHS.DIVISIONS.PROPERTIES },
          { id: 'cu-04', label: 'Rental Properties', description: 'Browse available rentals', to: ROUTE_PATHS.DIVISIONS.RENTALS },
          { id: 'cu-prof', label: 'My Profile', description: 'Account & contact preferences', to: ROUTE_PATHS.DASHBOARD_PROFILE },
        ]}
      />
    </div>
  );
}
