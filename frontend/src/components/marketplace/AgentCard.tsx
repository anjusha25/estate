import { Building2, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROUTE_PATHS } from '@/routes/routePaths';
import type { PublicAgent, PublicCompany } from '@/types/marketplace';
import { getInitials } from '@/utils/format';

interface AgentCardProps {
  agent: PublicAgent;
  associatedCompanies: PublicCompany[];
  activeListingsCount: number;
}

export function AgentCard({ agent, associatedCompanies, activeListingsCount }: AgentCardProps) {
  return (
    <article className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 shadow-xs transition-all hover:border-primary/30 hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            {agent.avatarUrl ? (
              <img
                src={agent.avatarUrl}
                alt={agent.name}
                className="h-12 w-12 shrink-0 rounded-full object-cover ring-2 ring-border"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                {getInitials(agent.name)}
              </div>
            )}
            <div>
              <Link
                to={ROUTE_PATHS.agentProfile(agent.id)}
                className="font-display text-base font-semibold text-foreground transition-colors hover:text-primary"
              >
                {agent.name}
              </Link>
              <p className="text-xs text-muted-foreground">{agent.title}</p>
            </div>
          </div>
          <StatusBadge
            label={agent.verificationStatus === 'verified' ? 'Verified' : 'Pending'}
            tone={agent.verificationStatus === 'verified' ? 'success' : 'warning'}
          />
        </div>

        <p className="mt-3.5 line-clamp-3 text-sm text-muted-foreground">{agent.bio}</p>

        <div className="mt-3.5 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 text-secondary" />
            <span>{agent.serviceAreas.join(' • ')}</span>
          </div>

          {associatedCompanies.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-primary" />
              {associatedCompanies.map((comp) => (
                <Link
                  key={comp.id}
                  to={ROUTE_PATHS.companyProfile(comp.id)}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {comp.name}
                </Link>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-1.5 pt-1">
            {agent.specialties.slice(0, 3).map((sp) => (
              <Badge key={sp} variant="muted">
                {sp}
              </Badge>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-1.5 border-t border-border pt-3.5 text-xs text-muted-foreground">
          <p className="flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span className="truncate">{agent.email}</span>
          </p>
          <p className="flex items-center gap-2">
            <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
            <span>{agent.phone}</span>
          </p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3.5">
        <span className="text-xs font-semibold text-primary tabular-nums">
          {activeListingsCount} Active {activeListingsCount === 1 ? 'Listing' : 'Listings'}
        </span>
        <Button asChild size="sm" variant="subtle">
          <Link to={ROUTE_PATHS.agentProfile(agent.id)}>
            <ShieldCheck className="h-3.5 w-3.5" />
            View Profile
          </Link>
        </Button>
      </div>
    </article>
  );
}
