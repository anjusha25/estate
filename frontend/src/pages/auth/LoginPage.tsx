import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Clock,
  Eye,
  EyeOff,
  LogIn,
  ShieldCheck,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/useAuth';
import { ROUTE_PATHS } from '@/routes/routePaths';
import type { LoginResult } from '@/services/authService';

export function LoginPage() {
  const { login } = useAuth();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<LoginResult | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);

    if (!identifier.trim()) {
      setFieldError('Please enter your email address.');
      return;
    }
    if (!password) {
      setFieldError('Please enter your password.');
      return;
    }

    setFieldError(null);
    setSubmitting(true);
    try {
      const result = await login(identifier, password, rememberMe, redirectParam);
      if (!result.ok) {
        setLoginError(result);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const renderStatusAlert = (res: LoginResult) => {
    if (res.errorCode === 'pending') {
      return (
        <div
          role="alert"
          className="rounded-lg border border-[#FDE68A] bg-warning-soft p-3.5 text-xs text-warning-foreground"
        >
          <div className="flex items-start gap-2.5">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <div className="space-y-1.5">
              <p className="font-semibold">Account Pending Approval</p>
              <p>{res.errorMessage}</p>
              {res.referenceNumber && (
                <p>
                  Reference: <span className="font-mono font-semibold">{res.referenceNumber}</span>{' '}
                  •{' '}
                  <Link
                    to={`${ROUTE_PATHS.AUTH.REGISTRATION_STATUS}?ref=${encodeURIComponent(res.referenceNumber)}`}
                    className="font-semibold underline"
                  >
                    Check Application Status
                  </Link>
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    if (res.errorCode === 'suspended' || res.errorCode === 'disabled' || res.errorCode === 'rejected') {
      const Icon = res.errorCode === 'suspended' ? AlertTriangle : Ban;
      const heading =
        res.errorCode === 'suspended'
          ? 'Account Suspended'
          : res.errorCode === 'disabled'
            ? 'Account Disabled'
            : 'Application Rejected';
      return (
        <div
          role="alert"
          className="rounded-lg border border-[#FECACA] bg-destructive-soft p-3.5 text-xs text-destructive"
        >
          <div className="flex items-start gap-2.5">
            <Icon className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1">
              <p className="font-semibold">{heading}</p>
              <p>{res.errorMessage}</p>
              {res.referenceNumber && (
                <p>
                  Reference: <span className="font-mono font-semibold">{res.referenceNumber}</span>
                </p>
              )}
            </div>
          </div>
        </div>
      );
    }

    return (
      <div
        role="alert"
        className="flex items-start gap-2.5 rounded-lg border border-[#FECACA] bg-destructive-soft p-3.5 text-xs text-destructive"
      >
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
        <p>{res.errorMessage}</p>
      </div>
    );
  };

  return (
    <div className="w-full max-w-md space-y-5">
      <Card className="shadow-sm">
        <CardHeader className="space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
            <ShieldCheck className="h-4 w-4" />
            Unified Platform Sign In
          </div>
          <CardTitle className="text-xl">Sign in to Keystone</CardTitle>
          <CardDescription>
            One common login for Platform, Company, Agent/Broker, and Customer/Owner accounts. Your
            role, organization, and permissions are detected automatically.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {redirectParam && (
            <div className="mb-4 rounded-md border border-[#BAE6FD] bg-info-soft/60 px-3 py-2 text-xs text-info-foreground">
              Sign in to continue to your requested page.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {fieldError && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-destructive-soft px-3 py-2.5 text-xs font-medium text-destructive"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{fieldError}</span>
              </div>
            )}

            {loginError && renderStatusAlert(loginError)}

            <div className="space-y-1.5">
              <Label htmlFor="login-identifier">Email or Username</Label>
              <Input
                id="login-identifier"
                type="text"
                autoComplete="username"
                placeholder="name@company.demo or username"
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <Link
                  to={ROUTE_PATHS.AUTH.FORGOT_PASSWORD}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer rounded p-1 text-muted-foreground hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Checkbox
                label="Remember me on this device"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={submitting}>
              <LogIn className="h-4 w-4" />
              {submitting ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          <div className="mt-6 space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            <p>
              New to Keystone?{' '}
              <Link
                to={ROUTE_PATHS.AUTH.REGISTER}
                className="font-semibold text-primary hover:underline"
              >
                Register an account
              </Link>
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
