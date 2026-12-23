import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { EmptyState } from '@/components/common/EmptyState';
import { CompanyCard } from '@/components/marketplace/CompanyCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { MARKETPLACE_LOCATIONS } from '@/constants/marketplace';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { getActiveMarketplaceProperties, getPublicApprovedCompanies } from '@/utils/marketplace';

export function CompanyDirectoryPage() {
  const [search, setSearch] = useState('');
  const [location, setLocation] = useState('all');

  const approvedCompanies = useMemo(() => getPublicApprovedCompanies(), []);
  const activeProperties = useMemo(() => getActiveMarketplaceProperties(MOCK_PROPERTIES), []);

  const filteredCompanies = useMemo(() => {
    return approvedCompanies.filter((company) => {
      if (location !== 'all' && company.location !== location) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const text = [company.name, company.description, company.location, ...company.specialties]
          .join(' ')
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [approvedCompanies, location, search]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'Company Directory' },
        ]}
      />

      <div>
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          Registered Real Estate Companies
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Only approved and publicly visible participating real estate companies are displayed.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search company name, specialty, or description..."
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-3">
          <Select value={location} onChange={(e) => setLocation(e.target.value)}>
            <option value="all">All Headquarters</option>
            {MARKETPLACE_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:col-span-2">
          <Button
            variant="outline"
            className="w-full"
            onClick={() => {
              setSearch('');
              setLocation('all');
            }}
          >
            Reset
          </Button>
        </div>
      </div>

      {filteredCompanies.length === 0 ? (
        <EmptyState
          title="No matching companies found"
          description="Try clearing your search or selecting a different headquarters location."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('');
                setLocation('all');
              }}
            >
              Show All Companies
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredCompanies.map((company) => {
            const count = activeProperties.filter((p) => p.companyId === company.id).length;
            return <CompanyCard key={company.id} company={company} activeListingsCount={count} />;
          })}
        </div>
      )}
    </div>
  );
}
