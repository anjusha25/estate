import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { EmptyState } from '@/components/common/EmptyState';
import { AgentCard } from '@/components/marketplace/AgentCard';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { MARKETPLACE_LOCATIONS } from '@/constants/marketplace';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import {
  getActiveMarketplaceProperties,
  getPublicApprovedAgents,
  getPublicApprovedCompanies,
} from '@/utils/marketplace';

export function AgentDirectoryPage() {
  const [search, setSearch] = useState('');
  const [serviceArea, setServiceArea] = useState('all');

  const approvedAgents = useMemo(() => getPublicApprovedAgents(), []);
  const approvedCompanies = useMemo(() => getPublicApprovedCompanies(), []);
  const activeProperties = useMemo(() => getActiveMarketplaceProperties(MOCK_PROPERTIES), []);

  const filteredAgents = useMemo(() => {
    return approvedAgents.filter((agent) => {
      if (serviceArea !== 'all' && !agent.serviceAreas.includes(serviceArea)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const text = [agent.name, agent.title, agent.bio, ...agent.specialties, ...agent.serviceAreas]
          .join(' ')
          .toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  }, [approvedAgents, search, serviceArea]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Breadcrumbs
        items={[
          { label: 'Home', path: ROUTE_PATHS.HOME },
          { label: 'Agents & Brokers' },
        ]}
      />

      <div>
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          Independent Agents & Brokers
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Discover authorized real estate professionals approved for public marketplace profiles.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-7">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search agent name, title, or specialty..."
            className="pl-9"
          />
        </div>
        <div className="sm:col-span-3">
          <Select value={serviceArea} onChange={(e) => setServiceArea(e.target.value)}>
            <option value="all">All Service Areas</option>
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
              setServiceArea('all');
            }}
          >
            Reset
          </Button>
        </div>
      </div>

      {filteredAgents.length === 0 ? (
        <EmptyState
          title="No matching agents found"
          description="Try clearing your search or selecting another service area."
          action={
            <Button
              variant="outline"
              onClick={() => {
                setSearch('');
                setServiceArea('all');
              }}
            >
              Show All Agents
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filteredAgents.map((agent) => {
            const associated = approvedCompanies.filter((c) =>
              agent.associatedCompanyIds.includes(c.id)
            );
            const count = activeProperties.filter((p) => p.agentId === agent.id).length;
            return (
              <AgentCard
                key={agent.id}
                agent={agent}
                associatedCompanies={associated}
                activeListingsCount={count}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
