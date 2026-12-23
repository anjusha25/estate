import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Compass,
  Landmark,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AgentCard } from '@/components/marketplace/AgentCard';
import { CompanyCard } from '@/components/marketplace/CompanyCard';
import { EnquiryForm } from '@/components/marketplace/EnquiryForm';
import { PropertyCard } from '@/components/marketplace/PropertyCard';
import { PropertyCategorySelector } from '@/components/marketplace/PropertyCategorySelector';
import { PropertySearchBar } from '@/components/marketplace/PropertySearchBar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import type { ListingPurpose, PropertyCategory } from '@/types/property';
import {
  getActiveMarketplaceProperties,
  getPublicApprovedAgents,
  getPublicApprovedCompanies,
} from '@/utils/marketplace';

export function HomePage() {
  const navigate = useNavigate();

  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('all');
  const [category, setCategory] = useState<PropertyCategory | 'all'>('all');
  const [purpose, setPurpose] = useState<ListingPurpose | 'all'>('all');

  const activeProperties = useMemo(() => getActiveMarketplaceProperties(MOCK_PROPERTIES), []);
  const approvedCompanies = useMemo(() => getPublicApprovedCompanies(), []);
  const approvedAgents = useMemo(() => getPublicApprovedAgents(), []);

  const categoryCounts = useMemo(() => {
    const counts: Partial<Record<PropertyCategory, number>> = {};
    activeProperties.forEach((p) => {
      counts[p.category] = (counts[p.category] ?? 0) + 1;
    });
    return counts;
  }, [activeProperties]);

  const featuredProperties = useMemo(
    () => activeProperties.filter((p) => p.featured).slice(0, 3),
    [activeProperties]
  );

  const recentProperties = useMemo(
    () =>
      [...activeProperties]
        .sort((a, b) => new Date(b.listingDate).getTime() - new Date(a.listingDate).getTime())
        .slice(0, 3),
    [activeProperties]
  );

  const saleProperties = useMemo(
    () => activeProperties.filter((p) => p.purpose === 'sale').slice(0, 3),
    [activeProperties]
  );

  const rentProperties = useMemo(
    () => activeProperties.filter((p) => p.purpose === 'rent').slice(0, 3),
    [activeProperties]
  );

  const commercialProperties = useMemo(
    () => activeProperties.filter((p) => p.category === 'commercial').slice(0, 3),
    [activeProperties]
  );

  const handleHeroSearch = () => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('keyword', keyword.trim());
    if (location !== 'all') params.set('location', location);
    if (category !== 'all') params.set('category', category);
    if (purpose !== 'all') params.set('purpose', purpose);
    const query = params.toString();
    navigate(query ? `${ROUTE_PATHS.MARKETPLACE}?${query}` : ROUTE_PATHS.MARKETPLACE);
  };

  const handleCategoryCardSelect = (cat: PropertyCategory | 'all') => {
    if (cat === 'all') {
      navigate(ROUTE_PATHS.MARKETPLACE);
      return;
    }
    navigate(`${ROUTE_PATHS.MARKETPLACE}?category=${cat}`);
  };

  const platformServices = [
    {
      icon: Building2,
      title: 'Multi-Company Marketplace',
      description:
        'Explore approved listings aggregated from registered real estate firms while preserving each company’s identity and records.',
    },
    {
      icon: Users,
      title: 'Verified Independent Agents',
      description:
        'Connect directly with licensed independent brokers and specialists across residential, commercial, and land sectors.',
    },
    {
      icon: ShieldCheck,
      title: 'Approval-Gated Transparency',
      description:
        'Only reviewed and approved public listings appear in search results, with clear source attribution and status indicators.',
    },
    {
      icon: Compass,
      title: 'Location & Asset Intelligence',
      description:
        'Compare residential homes, Class-A offices, development plots, industrial hubs, and agricultural estates with interactive maps.',
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Hero & Platform Introduction */}
      <section className="relative overflow-hidden border-b border-border bg-[#0C2136] text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, #B47B38 0%, transparent 45%), radial-gradient(circle at 80% 30%, #2563EB 0%, transparent 50%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
          <div className="max-w-3xl">
            <Badge variant="secondary" className="bg-[#B47B38]/20 text-[#F3D5A8]">
              Unified Real Estate Marketplace
            </Badge>
            <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Discover Verified Properties Across Companies, Agents & Owners
            </h1>
            <p className="mt-4 text-base leading-relaxed text-slate-300 sm:text-lg">
              Keystone brings together approved residential, commercial, land, industrial, and
              agricultural listings into one centralized, transparent real estate platform.
            </p>
          </div>

          <div className="mt-8 text-foreground">
            <PropertySearchBar
              keyword={keyword}
              location={location}
              category={category}
              purpose={purpose}
              onKeywordChange={setKeyword}
              onLocationChange={setLocation}
              onCategoryChange={setCategory}
              onPurposeChange={setPurpose}
              onSubmit={handleHeroSearch}
            />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
              <p className="font-display text-2xl font-bold text-white tabular-nums">
                {activeProperties.length}
              </p>
              <p className="text-xs text-slate-300">Active Approved Listings</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
              <p className="font-display text-2xl font-bold text-white tabular-nums">
                {approvedCompanies.length}
              </p>
              <p className="text-xs text-slate-300">Registered Companies</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
              <p className="font-display text-2xl font-bold text-white tabular-nums">
                {approvedAgents.length}
              </p>
              <p className="text-xs text-slate-300">Authorized Agents</p>
            </div>
            <div className="rounded-lg border border-white/10 bg-white/5 px-4 py-3">
              <p className="font-display text-2xl font-bold text-white tabular-nums">5</p>
              <p className="text-xs text-slate-300">Property Asset Categories</p>
            </div>
          </div>
        </div>
      </section>

      {/* Property Categories */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Browse by Property Category
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Explore specialized asset classes with category-appropriate details and filters.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={ROUTE_PATHS.MARKETPLACE}>
              Open Full Marketplace <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <PropertyCategorySelector
          value="all"
          onChange={handleCategoryCardSelect}
          includeAll={false}
          variant="cards"
          counts={categoryCounts}
        />
      </section>

      {/* Featured Properties */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">Featured Properties</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Highlighted approved listings from participating brokerages, agents, and owners.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to={ROUTE_PATHS.MARKETPLACE}>
              View All <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {featuredProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      {/* Recently Added Properties */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Recently Added Properties
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Newest approved listings published to the Keystone marketplace.
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to={ROUTE_PATHS.MARKETPLACE}>
              Explore Latest <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {recentProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      {/* Properties For Sale & For Rent */}
      <section className="border-y border-border bg-surface py-14">
        <div className="mx-auto max-w-7xl space-y-14 px-4 sm:px-6 lg:px-8">
          <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Properties Available for Sale
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Acquisition-ready residences, plots, commercial buildings, and estates.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to={`${ROUTE_PATHS.MARKETPLACE}?purpose=sale`}>
                  All For Sale <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {saleProperties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          </div>

          <div>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-foreground">
                  Properties Available for Rent
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Move-in ready apartments, lofts, and commercial suites available for rent.
                </p>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link to={`${ROUTE_PATHS.MARKETPLACE}?purpose=rent`}>
                  All For Rent <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rentProperties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Commercial Properties */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Commercial Properties
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Office floors, retail plazas, and enterprise spaces for sale, rent, or lease.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={`${ROUTE_PATHS.MARKETPLACE}?category=commercial`}>
              All Commercial <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {commercialProperties.map((property) => (
            <PropertyCard key={property.id} property={property} />
          ))}
        </div>
      </section>

      {/* Registered Real Estate Companies */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Registered Real Estate Companies
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Approved participating firms managing portfolios on Keystone.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={ROUTE_PATHS.COMPANIES}>
              Company Directory <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {approvedCompanies.map((company) => {
            const count = activeProperties.filter((p) => p.companyId === company.id).length;
            return <CompanyCard key={company.id} company={company} activeListingsCount={count} />;
          })}
        </div>
      </section>

      {/* Featured Agents */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-foreground">
              Featured Independent Agents & Brokers
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Verified professionals offering specialized local advisory.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to={ROUTE_PATHS.AGENTS}>
              Agent Directory <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {approvedAgents.slice(0, 3).map((agent) => {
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
      </section>

      {/* Platform Services Overview */}
      <section className="border-y border-border bg-surface py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <Badge variant="secondary">Platform Capabilities</Badge>
            <h2 className="mt-2 font-display text-2xl font-bold text-foreground">
              Built for Modern Real Estate Operations
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Keystone unifies public property discovery with multi-company governance and
              end-to-end real estate management workflows.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {platformServices.map((svc) => {
              const Icon = svc.icon;
              return (
                <Card key={svc.title}>
                  <CardContent className="p-5">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-4 font-display text-base font-semibold text-foreground">
                      {svc.title}
                    </h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">{svc.description}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* Customer Enquiry Section */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 rounded-2xl border border-border bg-surface p-6 shadow-sm sm:p-10 lg:grid-cols-12 lg:items-center">
          <div className="space-y-4 lg:col-span-6">
            <Badge variant="info">Customer Advisory</Badge>
            <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
              Looking for a Specific Property or Portfolio Opportunity?
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Submit a general enquiry and our platform specialists will route your requirements to
              the appropriate verified real estate company or independent broker.
            </p>
            <ul className="space-y-2.5 text-sm text-foreground">
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Verified listings from companies, agents, and owners
              </li>
              <li className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-success" />
                Residential, commercial, land, industrial, and agricultural coverage
              </li>
              <li className="flex items-center gap-2">
                <Landmark className="h-4 w-4 text-secondary" />
                Transparent source attribution on every enquiry
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-border bg-background p-5 lg:col-span-6">
            <h3 className="mb-4 font-display text-base font-semibold text-foreground">
              Send a General Property Enquiry
            </h3>
            <EnquiryForm
              interactionType="general_contact"
              targetName="Keystone Marketplace Advisory"
              sourceLabel="Platform Advisory Desk"
              submitLabel="Submit General Enquiry"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
