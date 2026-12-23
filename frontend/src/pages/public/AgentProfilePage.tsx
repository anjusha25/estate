import { useMemo } from 'react';
import { ArrowLeft, Award, Building2, Mail, MapPin, Phone } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { Breadcrumbs } from '@/components/common/Breadcrumbs';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { StatusBadge } from '@/components/common/StatusBadge';
import { EnquiryForm } from '@/components/marketplace/EnquiryForm';
import { PropertyCard } from '@/components/marketplace/PropertyCard';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MOCK_PROPERTIES } from '@/mock/mockProperties';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { getInitials } from '@/utils/format';
import {
  getActiveMarketplaceProperties,
  getPublicApprovedAgents,
  getPublicApprovedCompanies,
} from '@/utils/marketplace';

export function AgentProfilePage() {
  const { agentId } = useParams<{ agentId: string }>();

  const agent = useMemo(() => {
    return getPublicApprovedAgents().find((a) => a.id === agentId || a.slug === agentId) ?? null;
  }, [agentId]);

  const associatedCompanies = useMemo(() => {
    if (!agent) return [];
    return getPublicApprovedCompanies().filter((c) => agent.associatedCompanyIds.includes(c.id));
  }, [agent]);

  const agentProperties = useMemo(() => {
    if (!agent) return [];
    return getActiveMarketplaceProperties(MOCK_PROPERTIES).filter((p) => p.agentId === agent.id);
  }, [agent]);

  if (!agent) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Agent profile not found"
          description="This agent profile does not exist or is not marked as public."
          action={
            <Button asChild>
              <Link to={ROUTE_PATHS.AGENTS}>
                <ArrowLeft className="h-4 w-4" />
                Back to Agent Directory
              </Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Breadcrumbs
          items={[
            { label: 'Home', path: ROUTE_PATHS.HOME },
            { label: 'Agents & Brokers', path: ROUTE_PATHS.AGENTS },
            { label: agent.name },
          ]}
        />
        <Button asChild variant="outline" size="sm">
          <Link to={ROUTE_PATHS.AGENTS}>
            <ArrowLeft className="h-4 w-4" />
            All Agents
          </Link>
        </Button>
      </div>

      {/* Agent Profile Header */}
      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {agent.avatarUrl ? (
                <img
                  src={agent.avatarUrl}
                  alt={agent.name}
                  className="h-20 w-20 shrink-0 rounded-full object-cover ring-2 ring-border"
                />
              ) : (
                <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-primary font-display text-xl font-bold text-primary-foreground">
                  {getInitials(agent.name)}
                </div>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                    {agent.name}
                  </h1>
                  <StatusBadge label="Verified Agent" tone="success" />
                </div>
                <p className="text-sm font-medium text-primary">{agent.title}</p>
                <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">{agent.bio}</p>

                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1.5">
                    <Award className="h-4 w-4 text-secondary" />
                    {agent.yearsExperience} Years Experience • License {agent.licenseNumber}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-secondary" />
                    Service Areas: {agent.serviceAreas.join(', ')}
                  </span>
                </div>

                {associatedCompanies.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
                    <Building2 className="h-4 w-4 text-primary" />
                    <span className="text-muted-foreground">Associated Companies:</span>
                    {associatedCompanies.map((comp) => (
                      <Link
                        key={comp.id}
                        to={ROUTE_PATHS.companyProfile(comp.id)}
                        className="font-semibold text-primary hover:underline"
                      >
                        {comp.name}
                      </Link>
                    ))}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-1">
                  {agent.specialties.map((sp) => (
                    <Badge key={sp} variant="muted">
                      {sp}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-background p-4 text-sm lg:w-72 lg:shrink-0">
              <p className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Public Contact
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <Mail className="h-4 w-4 text-primary" />
                <span className="truncate">{agent.email}</span>
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <Phone className="h-4 w-4 text-primary" />
                <span>{agent.phone}</span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <h2 className="font-display text-xl font-bold text-foreground">
            Available Property Listings ({agentProperties.length})
          </h2>
          {agentProperties.length === 0 ? (
            <EmptyState
              title="No active listings"
              description="This agent currently has no active public listings available."
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {agentProperties.map((property) => (
                <PropertyCard key={property.id} property={property} />
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Contact {agent.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <EnquiryForm
                interactionType="agent_enquiry"
                targetId={agent.id}
                targetName={agent.name}
                sourceLabel={`${agent.name} (${agent.title})`}
                submitLabel="Send Agent Enquiry"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
