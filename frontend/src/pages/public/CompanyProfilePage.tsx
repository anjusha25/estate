import { useMemo } from 'react';
import { ArrowLeft, Building2, Globe, Mail, MapPin, Phone } from 'lucide-react';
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
import { getActiveMarketplaceProperties, getPublicApprovedCompanies } from '@/utils/marketplace';

export function CompanyProfilePage() {
  const { companyId } = useParams<{ companyId: string }>();

  const company = useMemo(() => {
    return (
      getPublicApprovedCompanies().find((c) => c.id === companyId || c.slug === companyId) ?? null
    );
  }, [companyId]);

  const companyProperties = useMemo(() => {
    if (!company) return [];
    return getActiveMarketplaceProperties(MOCK_PROPERTIES).filter(
      (p) => p.companyId === company.id
    );
  }, [company]);

  if (!company) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Company profile not found"
          description="This company does not exist or is not publicly approved."
          action={
            <Button asChild>
              <Link to={ROUTE_PATHS.COMPANIES}>
                <ArrowLeft className="h-4 w-4" />
                Back to Company Directory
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
            { label: 'Companies', path: ROUTE_PATHS.COMPANIES },
            { label: company.name },
          ]}
        />
        <Button asChild variant="outline" size="sm">
          <Link to={ROUTE_PATHS.COMPANIES}>
            <ArrowLeft className="h-4 w-4" />
            All Companies
          </Link>
        </Button>
      </div>

      {/* Company Overview Header */}
      <Card>
        <CardContent className="p-6 sm:p-8">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-start gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl font-display text-xl font-bold text-white shadow-sm"
                style={{ backgroundColor: company.accentColor }}
              >
                {company.logoInitials}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
                    {company.name}
                  </h1>
                  <StatusBadge label="Verified Company" tone="success" />
                </div>
                <p className="text-sm text-muted-foreground">
                  Established {company.establishedYear} • Headquarters: {company.headquarters}
                </p>
                <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
                  {company.description}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {company.specialties.map((sp) => (
                    <Badge key={sp} variant="muted">
                      {sp}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-background p-4 text-sm lg:w-72 lg:shrink-0">
              <p className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Public Contact Details
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <Mail className="h-4 w-4 text-primary" />
                <span className="truncate">{company.email}</span>
              </p>
              <p className="flex items-center gap-2 text-foreground">
                <Phone className="h-4 w-4 text-primary" />
                <span>{company.phone}</span>
              </p>
              <p className="flex items-center gap-2 text-muted-foreground">
                <Globe className="h-4 w-4 text-primary" />
                <span className="truncate">{company.website}</span>
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Listings & Branches */}
        <div className="space-y-8 lg:col-span-8">
          <section className="space-y-4">
            <h2 className="font-display text-xl font-bold text-foreground">
              Available Properties ({companyProperties.length})
            </h2>
            {companyProperties.length === 0 ? (
              <EmptyState
                title="No active public listings"
                description="This company currently has no active public listings in the marketplace."
              />
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {companyProperties.map((property) => (
                  <PropertyCard key={property.id} property={property} />
                ))}
              </div>
            )}
          </section>

          {company.branches.length > 0 && (
            <section className="space-y-4">
              <h2 className="font-display text-xl font-bold text-foreground">Company Branches</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {company.branches.map((branch) => (
                  <Card key={branch.id}>
                    <CardContent className="space-y-2 p-5">
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-primary" />
                        <h3 className="font-display text-sm font-semibold text-foreground">
                          {branch.name}
                        </h3>
                      </div>
                      <p className="flex items-start gap-2 text-xs text-muted-foreground">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-secondary" />
                        <span>{branch.address}</span>
                      </p>
                      <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{branch.phone}</span>
                      </p>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* Company Enquiry Form */}
        <div className="lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Contact {company.name}</CardTitle>
            </CardHeader>
            <CardContent>
              <EnquiryForm
                interactionType="company_enquiry"
                targetId={company.id}
                targetName={company.name}
                sourceLabel={company.name}
                submitLabel="Send Company Enquiry"
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
