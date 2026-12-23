import { Building2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROUTE_PATHS } from '@/routes/routePaths';
import type { PublicCompany } from '@/types/marketplace';

interface CompanyCardProps {
  company: PublicCompany;
  activeListingsCount: number;
}

export function CompanyCard({ company, activeListingsCount }: CompanyCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-xs transition-all hover:border-primary/30 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl font-display text-base font-bold text-white shadow-xs"
              style={{ backgroundColor: company.accentColor }}
            >
              {company.logoInitials}
            </div>
            <div>
              <Link
                to={ROUTE_PATHS.companyProfile(company.id)}
                className="font-display text-base font-semibold text-foreground transition-colors hover:text-primary"
              >
                {company.name}
              </Link>
              <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted-foreground">
                <MapPin className="h-3.5 w-3.5 text-secondary" />
                {company.location}
              </p>
            </div>
          </div>
          <StatusBadge
            label={company.verificationStatus === 'verified' ? 'Verified' : 'Pending'}
            tone={company.verificationStatus === 'verified' ? 'success' : 'warning'}
          />
        </div>

        <p className="mt-3.5 line-clamp-3 text-sm text-muted-foreground">{company.description}</p>

        <div className="mt-3.5 flex flex-wrap gap-1.5">
          {company.specialties.map((sp) => (
            <Badge key={sp} variant="muted">
              {sp}
            </Badge>
          ))}
        </div>

        <div className="mt-4 space-y-1.5 border-t border-border pt-3.5 text-xs text-muted-foreground">
          <p className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{company.email}</span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{company.phone}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary tabular-nums">
          <Building2 className="h-3.5 w-3.5 text-secondary" />
          {activeListingsCount} Active {activeListingsCount === 1 ? 'Listing' : 'Listings'}
        </span>
        <Button asChild size="sm" variant="subtle">
          <Link to={ROUTE_PATHS.companyProfile(company.id)}>
            <ShieldCheck className="h-3.5 w-3.5" />
            View Profile
          </Link>
        </Button>
      </div>
    </article>
  );
}
