import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ROUTE_PATHS } from '@/routes/routePaths';
import {
  getAllRegistrationApplications,
  lookupRegistrationApplication,
} from '@/services/authService';
import type { AccountStatus, RegistrationApplicationRecord } from '@/types/auth';
import type { StatusTone } from '@/types/common';
import { formatDate } from '@/utils/format';

const STATUS_TONE_MAP: Record<AccountStatus, StatusTone> = {
  active: 'success',
  pending: 'warning',
  rejected: 'danger',
  suspended: 'danger',
  disabled: 'neutral',
};

export function RegistrationStatusPage() {
  const [searchParams] = useSearchParams();
  const initialRef = searchParams.get('ref') ?? '';

  const [query, setQuery] = useState(initialRef);
  const [searched, setSearched] = useState(Boolean(initialRef));
  const [record, setRecord] = useState<RegistrationApplicationRecord | null>(() =>
    initialRef ? lookupRegistrationApplication(initialRef) : null
  );

  useEffect(() => {
    if (initialRef) {
      setQuery(initialRef);
      setRecord(lookupRegistrationApplication(initialRef));
      setSearched(true);
    }
  }, [initialRef]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    setRecord(lookupRegistrationApplication(query));
    setSearched(true);
  };

  const recentApps = getAllRegistrationApplications().slice(0, 5);

  return (
    <div className="w-full max-w-2xl space-y-6">
      <Card className="shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">Registration Application Status</CardTitle>
          <CardDescription>
            Track company or independent agent verification using your application reference number,
            email, or username.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form onSubmit={handleLookup} className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. APP-COMP-2026-0412 or email"
                className="pl-9"
              />
            </div>
            <Button type="submit">Check Status</Button>
          </form>

          {searched && !record && (
            <div className="rounded-lg border border-border bg-muted/50 p-4 text-sm text-muted-foreground">
              No registration application matched <span className="font-semibold text-foreground">{query}</span>.
            </div>
          )}

          {record && (
            <div className="space-y-3 rounded-xl border border-border bg-background p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs font-semibold text-secondary">
                    {record.referenceNumber}
                  </p>
                  <h3 className="font-display text-lg font-bold text-foreground">
                    {record.organizationName ?? record.applicantName}
                  </h3>
                </div>
                <StatusBadge
                  label={record.status.toUpperCase()}
                  tone={STATUS_TONE_MAP[record.status]}
                />
              </div>
              <div className="grid grid-cols-1 gap-2 text-xs text-muted-foreground sm:grid-cols-2">
                <p>
                  Applicant: <span className="font-medium text-foreground">{record.applicantName}</span>
                </p>
                <p>
                  Category: <span className="font-medium capitalize text-foreground">{record.type}</span>
                </p>
                <p>
                  Email: <span className="font-medium text-foreground">{record.email}</span>
                </p>
                <p>
                  Submitted: <span className="font-medium text-foreground">{formatDate(record.submittedAt)}</span>
                </p>
              </div>
              <p className="rounded-md bg-surface p-3 text-xs text-muted-foreground">
                {record.notes}
              </p>
            </div>
          )}

          <div className="border-t border-border pt-4">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Demo Reference Numbers
            </p>
            <div className="flex flex-wrap gap-2">
              {recentApps.map((app) => (
                <button
                  key={app.referenceNumber}
                  type="button"
                  onClick={() => {
                    setQuery(app.referenceNumber);
                    setRecord(app);
                    setSearched(true);
                  }}
                  className="cursor-pointer rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs text-primary hover:bg-primary-soft"
                >
                  {app.referenceNumber} ({app.status})
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button asChild variant="outline" size="sm">
              <Link to={ROUTE_PATHS.AUTH.LOGIN}>Sign In</Link>
            </Button>
            <Button asChild variant="ghost" size="sm">
              <Link to={ROUTE_PATHS.AUTH.REGISTER}>New Registration</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
