import { Briefcase, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function CompanyEmployeeDashboard() {
  const { auth } = useAuth();
  const assignedDivisionMeta = BUSINESS_DIVISIONS.filter((d) =>
    auth.assignedDivisions.includes(d.id)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Company Employee Workspace • {auth.department || 'Operations'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Welcome, {auth.userName}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {auth.designation || auth.role}. Only your authorized divisions and records are accessible.
          </p>
        </div>
        <StatusBadge label={`${assignedDivisionMeta.length} Assigned Division(s)`} tone="success" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Authorized Divisions
            </CardTitle>
            <CardDescription>Enforced by backend RBAC</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {assignedDivisionMeta.length === 0 ? (
              <p className="text-muted-foreground">No divisions assigned yet. Contact your Company Admin.</p>
            ) : (
              assignedDivisionMeta.map((div) => (
                <div key={div.id} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <span className="font-medium text-foreground">
                    {String(div.order).padStart(2, '0')}. {div.name}
                  </span>
                  <Briefcase className="h-4 w-4 text-muted-foreground" />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <QuickActionsPanel
          actions={[
            ...assignedDivisionMeta.slice(0, 4).map((d) => ({
              id: `ce-${d.id}`,
              label: d.shortName,
              description: d.name,
              to: d.path,
            })),
            { id: 'ce-prof', label: 'My Profile', description: 'Account details & password', to: ROUTE_PATHS.DASHBOARD_PROFILE },
          ]}
        />
      </div>
    </div>
  );
}
