import { ShieldCheck } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function PlatformEmployeeDashboard() {
  const { auth } = useAuth();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Platform Operations • Assigned Scope
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Welcome, {auth.userName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {auth.designation || auth.role} — Access is limited to explicitly assigned platform responsibilities.
          </p>
        </div>
        <StatusBadge label="Platform Staff" tone="info" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Assigned Permissions
            </CardTitle>
            <CardDescription>Synced live from Django RBAC</CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            {auth.permissionCodes.length > 0
              ? `Active permission grants: ${auth.permissionCodes.join(', ')}`
              : 'No division permissions currently assigned. Contact the Platform Owner.'}
          </CardContent>
        </Card>
        <QuickActionsPanel
          actions={[
            { id: 'pe-11', label: 'Platform Administration (11.1)', description: 'Assigned platform operations', to: ROUTE_PATHS.DIVISIONS.OPERATIONS },
            { id: 'pe-prof', label: 'My Profile', description: 'Account details & password', to: ROUTE_PATHS.DASHBOARD_PROFILE },
          ]}
        />
      </div>
    </div>
  );
}
