import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { requestPasswordResetDemo } from '@/services/authService';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ demoToken?: string; message: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      setError('Please enter a valid registered email address.');
      return;
    }
    setError(null);
    const res = await requestPasswordResetDemo(email);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setResult({ demoToken: res.demoToken, message: res.message });
  };

  return (
    <Card className="w-full max-w-md shadow-sm">
      <CardHeader>
        <CardTitle className="text-xl">Forgot Password</CardTitle>
        <CardDescription>
          Enter your registered email address to request a password reset link.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {result ? (
          <div className="space-y-4">
            <div className="rounded-lg border border-[#BAE6FD] bg-info-soft/60 p-4 text-xs text-foreground">
              <div className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-info" />
                <div className="space-y-2">
                  <p className="font-semibold">Reset Request Recorded (Demo Mode)</p>
                  <p className="text-muted-foreground">{result.message}</p>
                  {result.demoToken && (
                    <Button asChild size="sm" className="mt-2">
                      <Link
                        to={`${ROUTE_PATHS.AUTH.RESET_PASSWORD}?token=${encodeURIComponent(result.demoToken)}&email=${encodeURIComponent(email)}`}
                      >
                        Open Demo Reset Form
                      </Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link to={ROUTE_PATHS.AUTH.LOGIN}>
                <ArrowLeft className="h-4 w-4" />
                Back to Sign In
              </Link>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {error && (
              <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
                {error}
              </p>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="forgot-email">Registered Email Address</Label>
              <Input
                id="forgot-email"
                type="email"
                placeholder="name@company.demo"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              <Mail className="h-4 w-4" />
              Request Password Reset
            </Button>
            <div className="text-center">
              <Link
                to={ROUTE_PATHS.AUTH.LOGIN}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Return to Sign In
              </Link>
            </div>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
