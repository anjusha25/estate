import { useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, UserCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { CUSTOMER_CLASSIFICATION_OPTIONS } from '@/constants/roles';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { registerCustomerOwnerAccount } from '@/services/authService';
import type { CustomerClassification } from '@/types/user';

export function CustomerRegisterPage() {
  const { notify } = useNotifications();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdInfo, setCreatedInfo] = useState<{
    name: string;
    email: string;
    referenceNumber: string;
    classifications: CustomerClassification[];
  } | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [classifications, setClassifications] = useState<CustomerClassification[]>(['buyer']);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const toggleClassification = (val: CustomerClassification) => {
    setClassifications((prev) =>
      prev.includes(val) ? prev.filter((item) => item !== val) : [...prev, val]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim() || !phone.trim() || !address.trim() || !username.trim()) {
      setError('Please complete all required customer details and username.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address (e.g. name@example.com).');
      return;
    }
    if (classifications.length === 0) {
      setError('Please select at least one applicable activity classification.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setError(null);
    const res = await registerCustomerOwnerAccount({
      fullName,
      email,
      phone,
      address,
      classifications,
      username,
      password,
    });
    if (!res.ok || !res.user) {
      setError(res.error || 'Unable to register customer account.');
      return;
    }

    setCreatedInfo({
      name: res.user.userName,
      email: res.user.email,
      referenceNumber: `CUST-${res.user.userId}`,
      classifications,
    });
    notify('Customer Account Created', 'You can now sign in via the common login page.', 'success');
  };

  if (createdInfo) {
    return (
      <Card className="w-full max-w-xl shadow-sm">
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-success-soft text-success">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  Account Created Successfully
                </h2>
                <p className="text-xs text-muted-foreground">
                  Active Customer / Property Owner Account
                </p>
              </div>
            </div>
            <StatusBadge label="Active" tone="success" />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background p-4 text-sm">
            <p>
              Reference:{' '}
              <span className="font-mono font-bold text-primary">
                {createdInfo.referenceNumber}
              </span>
            </p>
            <p>
              Account Holder: <span className="font-semibold">{createdInfo.name}</span> (
              {createdInfo.email})
            </p>
            <p>
              Classifications:{' '}
              <span className="font-medium capitalize">
                {createdInfo.classifications.map((c) => c.replace('_', ' ')).join(', ')}
              </span>
            </p>
          </div>

          <Button asChild className="w-full sm:w-auto">
            <Link to={ROUTE_PATHS.AUTH.LOGIN}>Sign In Now</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-2xl shadow-sm">
      <CardHeader>
        <div className="mb-2 flex items-center justify-between">
          <Link
            to={ROUTE_PATHS.AUTH.REGISTER}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Registration Options
          </Link>
          <StatusBadge label="Unified Account" tone="success" />
        </div>
        <div className="flex items-center gap-2.5">
          <UserCheck className="h-5 w-5 text-primary" />
          <CardTitle className="text-xl">Customer / Property Owner Registration</CardTitle>
        </div>
        <CardDescription>
          One account supports buying, selling, renting, leasing, and property ownership
          simultaneously.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          {error && (
            <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-name">Full Name *</Label>
              <Input id="cust-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Ananya Sharma" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-email">Email Address *</Label>
              <Input id="cust-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ananya.sharma@example.in" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-phone">Phone Number *</Label>
              <Input id="cust-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-user">Username *</Label>
              <Input id="cust-user" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="ananya.sharma" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="cust-address">Address *</Label>
            <Textarea id="cust-address" autoComplete="street-address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street address, city, state" required />
          </div>

          <div className="space-y-2.5 rounded-xl border border-border bg-background p-4">
            <Label>Applicable Real Estate Classifications (Select one or more) *</Label>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {CUSTOMER_CLASSIFICATION_OPTIONS.map((opt) => (
                <div key={opt.value} className="space-y-0.5">
                  <Checkbox
                    label={opt.label}
                    checked={classifications.includes(opt.value)}
                    onChange={() => toggleClassification(opt.value)}
                  />
                  <p className="pl-6 text-[11px] text-muted-foreground">{opt.description}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="cust-pass">Password *</Label>
              <div className="relative">
                <Input
                  id="cust-pass"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 characters"
                  className="pr-9"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-muted-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="cust-cpass">Confirm Password *</Label>
              <Input
                id="cust-cpass"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                required
              />
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto">
            Create Customer Account
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
