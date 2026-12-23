import { ArrowRight, Info, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ROUTE_PATHS } from '@/routes/routePaths';

export function RegisterHubPage() {
  const options = [
    {
      icon: UserCheck,
      badge: 'Instant Activation',
      badgeVariant: 'success' as const,
      title: 'Customer / Property Owner',
      description:
        'Create one unified account for buyers, sellers, tenants, landlords, and property owners with multiple applicable classifications.',
      path: ROUTE_PATHS.AUTH.REGISTER_CUSTOMER,
      cta: 'Register Customer Account',
    },
  ];

  return (
    <div className="w-full max-w-4xl space-y-6">
      <div className="text-center">
        <h1 className="font-display text-2xl font-bold text-foreground sm:text-3xl">
          Create Your Keystone Account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Select the registration workflow that matches your account type. All approved accounts
          sign in through one common login page.
        </p>
      </div>

      <div className="mx-auto grid max-w-md grid-cols-1 gap-5">
        {options.map((opt) => {
          const Icon = opt.icon;
          return (
            <Card key={opt.title} className="flex flex-col justify-between shadow-xs">
              <CardHeader>
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant={opt.badgeVariant}>{opt.badge}</Badge>
                </div>
                <CardTitle className="text-base">{opt.title}</CardTitle>
                <CardDescription className="text-xs leading-relaxed">
                  {opt.description}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button asChild className="w-full" size="sm">
                  <Link to={opt.path}>
                    {opt.cta}
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="flex items-start gap-3 rounded-xl border border-border bg-surface p-4 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <div className="space-y-1">
          <p className="font-semibold text-foreground">
            Company Employees do not use public self-registration
          </p>
          <p>
            Company Employee accounts are created by the Company Administrator. Once invited,
            employees sign in using the{' '}
            <Link to={ROUTE_PATHS.AUTH.LOGIN} className="font-semibold text-primary hover:underline">
              common login page
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
        <span>
          Already registered?{' '}
          <Link to={ROUTE_PATHS.AUTH.LOGIN} className="font-semibold text-primary hover:underline">
            Sign In
          </Link>
        </span>
        <span>•</span>
        <Link
          to={ROUTE_PATHS.AUTH.REGISTRATION_STATUS}
          className="font-semibold text-primary hover:underline"
        >
          Check Registration Status
        </Link>
      </div>
    </div>
  );
}
