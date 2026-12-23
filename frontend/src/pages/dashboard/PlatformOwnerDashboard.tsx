import { useEffect, useState } from 'react';
import { Settings, ShieldCheck, Users } from 'lucide-react';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { apiClient } from '@/services/apiClient';
import type { ApiError } from '@/services/types';

export function PlatformOwnerDashboard() {
  const { auth } = useAuth();
  const [settingsCount, setSettingsCount] = useState(0);
  const [platformStaffCount, setPlatformStaffCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, staffRes] = await Promise.all([
        apiClient.get('/administration/platform/settings/'),
        apiClient.get('/administration/platform/employees/'),
      ]);
      setSettingsCount(settingsRes.data?.count ?? (Array.isArray(settingsRes.data) ? settingsRes.data.length : 0));
      setPlatformStaffCount(staffRes.data?.count ?? (Array.isArray(staffRes.data) ? staffRes.data.length : 0));
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load platform administration metrics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading) return <LoadingIndicator label="Loading Platform Administration..." />;
  if (error) return <ErrorState title="Platform Dashboard Error" description={error} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Division 11.1 • Platform Administration
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Platform Owner Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome, {auth.userName}. Platform-level settings and platform employees are isolated from private company operational data.
          </p>
        </div>
        <StatusBadge label="Platform Scope" tone="info" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiCard
          label="Platform Settings"
          value={settingsCount}
          sublabel="Configured system keys"
          icon={<Settings className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.OPERATIONS}
        />
        <KpiCard
          label="Platform Employees"
          value={platformStaffCount}
          sublabel="Platform-scoped staff"
          icon={<Users className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.OPERATIONS}
        />
        <KpiCard
          label="RBAC & Access Control"
          value="Active"
          sublabel="Single-company shared architecture"
          icon={<ShieldCheck className="h-4 w-4" />}
          to={ROUTE_PATHS.DASHBOARD_PERMISSIONS}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Organization Boundary Policy</CardTitle>
            <CardDescription>Enforced on every backend endpoint</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Platform Owner and Platform Employees manage system configuration and platform staff only.
            Private company financials, CRM, rentals, construction, and HR records remain strictly restricted to authorized company accounts.
          </CardContent>
        </Card>
        <QuickActionsPanel
          actions={[
            { id: 'p-11', label: 'Platform Settings & Audit (11.1)', description: 'System configuration & platform staff', to: ROUTE_PATHS.DIVISIONS.OPERATIONS },
            { id: 'p-rbac', label: 'Roles & Permissions', description: 'Manage platform RBAC rules', to: ROUTE_PATHS.DASHBOARD_PERMISSIONS },
            { id: 'p-prof', label: 'My Profile', description: 'Account settings & security', to: ROUTE_PATHS.DASHBOARD_PROFILE },
          ]}
        />
      </div>
    </div>
  );
}
