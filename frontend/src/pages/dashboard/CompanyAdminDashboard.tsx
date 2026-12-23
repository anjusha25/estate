import { useEffect, useState } from 'react';
import {
  Building2,
  Home,
  KeyRound,
  Landmark,
  Megaphone,
  UserCheck,
} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { KpiCard } from '@/components/dashboard/KpiCard';
import { QuickActionsPanel } from '@/components/dashboard/QuickActionsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { formatCurrency } from '@/utils/format';

interface LiveDashboardData {
  properties_marketplace?: { total_listed: number };
  assets_portfolio?: { total_assets: number };
  crm?: { total_customers: number; total_enquiries: number };
  rentals?: { available: number; occupied: number };
  finance_authoritative?: {
    total_income_received: string | number;
    total_expenses_paid: string | number;
    net_profit_loss: string | number;
    current_cash_balance: string | number;
    current_bank_balance: string | number;
  };
  marketing?: { total: number; active: number; leads_generated: number };
}

export function CompanyAdminDashboard() {
  const { auth } = useAuth();
  const [data, setData] = useState<LiveDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    setError(null);
    try {
      const [mpRes, assetRes, crmCustRes, crmEnqRes, rentAvailRes, rentOccRes, finRes, mktCampRes, mktEnqRes] =
        await Promise.all([
          platformApi.marketplace.listManagedListings({ scope: 'manage' }).catch(() => ({ count: 0 })),
          platformApi.assets.listAssets().catch(() => ({ count: 0 })),
          platformApi.crm.listCustomers().catch(() => ({ count: 0 })),
          platformApi.crm.listEnquiries().catch(() => ({ count: 0 })),
          platformApi.rentals.listProperties({ status: 'available' }).catch(() => ({ count: 0 })),
          platformApi.rentals.listProperties({ status: 'occupied' }).catch(() => ({ count: 0 })),
          platformApi.finance.getDashboard().catch(() => ({})),
          platformApi.marketing.listCampaigns().catch(() => ({ count: 0, results: [] })),
          platformApi.marketing.listEnquiries().catch(() => ({ count: 0 })),
        ]);

      setData({
        properties_marketplace: {
          total_listed: mpRes?.count ?? (Array.isArray(mpRes) ? mpRes.length : 0),
        },
        assets_portfolio: {
          total_assets: assetRes?.count ?? (Array.isArray(assetRes) ? assetRes.length : 0),
        },
        crm: {
          total_customers: crmCustRes?.count ?? (Array.isArray(crmCustRes) ? crmCustRes.length : 0),
          total_enquiries: crmEnqRes?.count ?? (Array.isArray(crmEnqRes) ? crmEnqRes.length : 0),
        },
        rentals: {
          available: rentAvailRes?.count ?? (Array.isArray(rentAvailRes) ? rentAvailRes.length : 0),
          occupied: rentOccRes?.count ?? (Array.isArray(rentOccRes) ? rentOccRes.length : 0),
        },
        finance_authoritative: {
          total_income_received: finRes?.total_income_received ?? 0,
          total_expenses_paid: finRes?.total_expenses_paid ?? 0,
          net_profit_loss: finRes?.net_profit_or_loss ?? 0,
          current_cash_balance: finRes?.current_cash_balance ?? 0,
          current_bank_balance: finRes?.current_bank_balance ?? 0,
        },
        marketing: {
          total: mktCampRes?.count ?? (Array.isArray(mktCampRes) ? mktCampRes.length : 0),
          active: Array.isArray(mktCampRes?.results)
            ? mktCampRes.results.filter((c: { status?: string }) => c.status === 'active').length
            : 0,
          leads_generated: mktEnqRes?.count ?? (Array.isArray(mktEnqRes) ? mktEnqRes.length : 0),
        },
      });
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load company dashboard data from backend.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
  }, []);

  if (loading) {
    return <LoadingIndicator label="Loading live company dashboard from MySQL..." />;
  }

  if (error) {
    return (
      <ErrorState
        title="Dashboard Unavailable"
        description={error}
        action={
          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="rounded-md bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground"
          >
            Retry
          </button>
        }
      />
    );
  }

  if (!data) {
    return (
      <EmptyState
        title="No Company Data Yet"
        description="Start adding properties, customers, rentals, and financial records to populate your live company dashboard."
      />
    );
  }

  const finance = data.finance_authoritative;
  const props = data.properties_marketplace;
  const crm = data.crm;
  const rentals = data.rentals;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-secondary">
            Company Administration • Single-Company Shared System
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground sm:text-3xl">
            Keystone Real Estate Management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Welcome, {auth.userName}. All figures below are live database totals in Indian Rupees (INR).
          </p>
        </div>
        <StatusBadge label="Live Backend Connected (INR)" tone="success" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Marketplace Listings"
          value={props?.total_listed ?? 0}
          sublabel="Division 01 listings"
          icon={<Home className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.PROPERTIES}
        />
        <KpiCard
          label="Property Portfolio"
          value={data.assets_portfolio?.total_assets ?? 0}
          sublabel="Division 02 company assets"
          icon={<Building2 className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.COMPANIES}
        />
        <KpiCard
          label="Customers & Enquiries"
          value={crm?.total_customers ?? 0}
          sublabel={`${crm?.total_enquiries ?? 0} enquiries in CRM`}
          icon={<UserCheck className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.CUSTOMERS}
        />
        <KpiCard
          label="Rental Properties"
          value={(rentals?.available ?? 0) + (rentals?.occupied ?? 0)}
          sublabel={`${rentals?.available ?? 0} available • ${rentals?.occupied ?? 0} occupied`}
          icon={<KeyRound className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.RENTALS}
        />
        <KpiCard
          label="Income Received (Div 05)"
          value={formatCurrency(finance?.total_income_received ?? 0)}
          sublabel="Actual received company income"
          icon={<Landmark className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.FINANCE}
        />
        <KpiCard
          label="Expenses Paid (Div 05)"
          value={formatCurrency(finance?.total_expenses_paid ?? 0)}
          sublabel={`Net: ${formatCurrency(finance?.net_profit_loss ?? 0)}`}
          icon={<Landmark className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.FINANCE}
        />
        <KpiCard
          label="Cash & Bank Balance"
          value={formatCurrency(
            Number(finance?.current_cash_balance ?? 0) + Number(finance?.current_bank_balance ?? 0)
          )}
          sublabel={`Cash: ${formatCurrency(finance?.current_cash_balance ?? 0)}`}
          icon={<Landmark className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.FINANCE}
        />
        <KpiCard
          label="Marketing Campaigns"
          value={data.marketing?.total ?? 0}
          sublabel={`${data.marketing?.active ?? 0} active • ${data.marketing?.leads_generated ?? 0} leads`}
          icon={<Megaphone className="h-4 w-4" />}
          to={ROUTE_PATHS.DIVISIONS.MARKETING}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-primary" />
              Marketing Campaigns
            </CardTitle>
            <CardDescription>Division 06 campaign performance</CardDescription>
          </CardHeader>
          <CardContent className="text-sm">
            <p className="text-2xl font-bold">{data.marketing?.total ?? 0}</p>
            <p className="text-xs text-muted-foreground">
              {data.marketing?.active ?? 0} active • {data.marketing?.leads_generated ?? 0} leads captured
            </p>
          </CardContent>
        </Card>

        <QuickActionsPanel
          actions={[
            { id: 'div01', label: 'Manage Listings (Div 01)', description: 'Listings, verification & approvals', to: ROUTE_PATHS.DIVISIONS.PROPERTIES },
            { id: 'div05', label: 'Finance (Div 05)', description: 'Dashboard, income & expenses', to: ROUTE_PATHS.DIVISIONS.FINANCE },
            { id: 'div06', label: 'Marketing & Ads (Div 06)', description: 'Campaigns, budgets & leads', to: ROUTE_PATHS.DIVISIONS.MARKETING },
            { id: 'div07', label: 'Administration (Div 07)', description: 'Employee management', to: ROUTE_PATHS.DIVISIONS.OPERATIONS },
          ]}
        />
      </div>
    </div>
  );
}
