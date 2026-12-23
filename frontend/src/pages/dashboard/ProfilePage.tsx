import { Building2, KeyRound, Mail, ShieldCheck, User } from 'lucide-react';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { getInitials } from '@/utils/format';

export function ProfilePage() {
  const { auth } = useAuth();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-foreground">My Profile</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Verified account identity, organizational affiliation, and assigned access profile.
        </p>
      </div>

      <Card>
        <CardContent className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary font-display text-xl font-bold text-primary-foreground">
              {getInitials(auth.userName ?? 'US')}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-xl font-bold text-foreground">{auth.userName}</h2>
                <StatusBadge label={auth.accountStatus ?? 'active'} tone="success" />
              </div>
              <p className="text-sm font-medium text-primary">{auth.role}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                {auth.email} • @{auth.username}
              </p>
            </div>
          </div>
          <Badge variant="outline" className="w-fit capitalize">
            {auth.userCategory?.replace(/_/g, ' ')}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              <CardTitle className="text-base">Organization & Role Details</CardTitle>
            </div>
            <CardDescription>Detected automatically from authentication state</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            <p>
              <span className="text-muted-foreground">Organization:</span>{' '}
              <span className="font-semibold text-foreground">
                {auth.organizationName ?? 'Independent / Personal Account'}
              </span>
            </p>
            <p>
              <span className="text-muted-foreground">Subcategory:</span>{' '}
              <span className="font-medium text-foreground">{auth.subcategory ?? '—'}</span>
            </p>
            {auth.department && (
              <p>
                <span className="text-muted-foreground">Department:</span>{' '}
                <span className="font-medium text-foreground">{auth.department}</span>
              </p>
            )}
            {auth.designation && (
              <p>
                <span className="text-muted-foreground">Designation:</span>{' '}
                <span className="font-medium text-foreground">{auth.designation}</span>
              </p>
            )}
            {auth.customerClassifications.length > 0 && (
              <div className="pt-1">
                <span className="text-xs text-muted-foreground">Customer Classifications:</span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {auth.customerClassifications.map((c) => (
                    <Badge key={c} variant="secondary" className="capitalize">
                      {c.replace('_', ' ')}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-secondary" />
              <CardTitle className="text-base">Assigned Divisions & Permissions</CardTitle>
            </div>
            <CardDescription>Controls both sidebar navigation and route access</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <p className="font-semibold text-muted-foreground">Divisions</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {auth.assignedDivisions.map((div) => (
                  <Badge key={div} variant="muted" className="capitalize">
                    {div}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <p className="font-semibold text-muted-foreground">Permission Rules</p>
              <div className="mt-1.5 space-y-1">
                {auth.permissions.map((rule, idx) => (
                  <p key={`${rule.division}-${idx}`} className="flex items-center gap-1.5">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                    <span className="font-semibold capitalize">{rule.division}</span>
                    <span className="text-muted-foreground">({rule.scope}):</span>
                    <span className="font-mono text-primary">{rule.actions.join(', ')}</span>
                  </p>
                ))}
              </div>
            </div>
            <p className="flex items-center gap-1.5 border-t border-border pt-2 text-[11px] text-muted-foreground">
              <User className="h-3.5 w-3.5" />
              Session persistence: {auth.rememberMe ? 'Remember Me (localStorage)' : 'Current Browser Session (sessionStorage)'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
