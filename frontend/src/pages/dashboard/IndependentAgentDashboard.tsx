import { useEffect, useState } from 'react';
import { Home, KeyRound } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';

export function IndependentAgentDashboard() {
  const { auth } = useAuth();
  const [counts, setCounts] = useState({ listings: 0, rentals: 0 });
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
      setCounts({
        listings: mpRes?.count ?? (Array.isArray(mpRes) ? mpRes.length : 0),
        rentals: rRes?.count ?? (Array.isArray(rRes) ? rRes.length : 0),
      });
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load agent portal data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading) return <LoadingIndicator label="Loading Agent / Broker Portal..." />;
  if (error) return <ErrorState title="Portal Unavailable" description={error} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Independent Agent / Broker Portal
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Welcome, {auth.userName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Submit property listings and track the status of your assigned properties and rentals.
          </p>
        </div>
        <StatusBadge label="Own / Assigned Scope" tone="info" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <KpiCard
          label="My Property Listings"
          value={counts.listings}
          sublabel="Submissions & assigned properties"
          icon={<Home className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.PROPERTIES}
        />
        <KpiCard
          label="Available Rentals"
          value={counts.rentals}
          sublabel="Properties open for rent"
          icon={<KeyRound className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.RENTALS}
        />
      </div>

      <QuickActionsPanel
        actions={[
          { id: 'ag-div01', label: 'Manage My Listings', description: 'Submit & track property listings', to: ROUTE_PATHS.DIVISIONS.PROPERTIES },
          { id: 'ag-mp', label: 'Browse Available Properties', description: 'Verified & published listings', to: ROUTE_PATHS.MARKETPLACE },
          { id: 'ag-prof', label: 'My Profile', description: 'Account & contact details', to: ROUTE_PATHS.DASHBOARD_PROFILE },
        ]}
      />
    </div>
  );
}
