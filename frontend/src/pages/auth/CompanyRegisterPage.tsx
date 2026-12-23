import { useState } from 'react';
import { ArrowLeft, Building2, CheckCircle2, Clock, Eye, EyeOff } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { registerCompanyAccount } from '@/services/authService';
import type { RegistrationApplicationRecord } from '@/types/auth';

export function CompanyRegisterPage() {
  const { notify } = useNotifications();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [application, setApplication] = useState<RegistrationApplicationRecord | null>(null);

  const [companyName, setCompanyName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [companyType, setCompanyType] = useState('Real Estate Brokerage');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [stateName, setStateName] = useState('');
  const [district, setDistrict] = useState('');
  const [website, setWebsite] = useState('');
  const [logoFileName, setLogoFileName] = useState('');
  const [repName, setRepName] = useState('');
  const [repTitle, setRepTitle] = useState('Managing Director');
  const [repEmail, setRepEmail] = useState('');
  const [repPhone, setRepPhone] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [documentNames, setDocumentNames] = useState<string[]>([]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !companyName.trim() ||
      !registrationNumber.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !officeAddress.trim() ||
      !stateName.trim() ||
      !district.trim() ||
      !repName.trim() ||
      !username.trim()
    ) {
      setError('Please complete all required company, representative, and account fields.');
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
    const created = registerCompanyAccount({
      companyName,
      registrationNumber,
      companyType,
      email,
      phone,
      officeAddress,
      state: stateName,
      district,
      website,
      logoFileName,
      representativeName: repName,
      representativeTitle: repTitle,
      representativeEmail: repEmail || email,
      representativePhone: repPhone || phone,
      username,
      password,
      documentNames:
        documentNames.length > 0 ? documentNames : ['company-registration-certificate.pdf'],
    });

    setApplication(created);
    notify(
      'Company Registration Submitted',
      `Application ${created.referenceNumber} is Pending Approval.`,
      'info'
    );
  };

  if (application) {
    return (
      <Card className="w-full max-w-xl shadow-sm">
        <CardContent className="space-y-5 p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-warning-soft text-warning">
                <Clock className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-foreground">
                  Company Registration Received
                </h2>
                <p className="text-xs text-muted-foreground">
                  Awaiting Platform Owner verification in Division 11
                </p>
              </div>
            </div>
            <StatusBadge label="Pending Approval" tone="warning" />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background p-4 text-sm">
            <p>
              Application Reference:{' '}
              <span className="font-mono font-bold text-primary">
                {application.referenceNumber}
              </span>
            </p>
            <p>
              Company:{' '}
              <span className="font-semibold text-foreground">{application.organizationName}</span>
            </p>
            <p>
              Representative:{' '}
              <span className="font-medium text-foreground">{application.applicantName}</span>
            </p>
            <p>
              Status: <span className="font-semibold text-warning-foreground">Pending Approval</span>
            </p>
          </div>

          <div className="flex items-start gap-2 rounded-lg border border-[#FDE68A] bg-warning-soft/60 p-3.5 text-xs text-warning-foreground">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>
              Dashboard access is restricted until the Platform Owner verifies your submitted
              company registration documents. You can track this application anytime using your
              reference number.
            </span>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Button asChild>
              <Link
                to={`${ROUTE_PATHS.AUTH.REGISTRATION_STATUS}?ref=${encodeURIComponent(application.referenceNumber)}`}
              >
                View Application Status
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to={ROUTE_PATHS.AUTH.LOGIN}>Go to Sign In</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full max-w-3xl shadow-sm">
      <CardHeader>
        <div className="mb-2 flex items-center justify-between">
          <Link
            to={ROUTE_PATHS.AUTH.REGISTER}
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All Registration Options
          </Link>
          <StatusBadge label="Approval Required" tone="warning" />
        </div>
        <div className="flex items-center gap-2.5">
          <Building2 className="h-5 w-5 text-primary" />
          <CardTitle className="text-xl">Real Estate Company Registration</CardTitle>
        </div>
        <CardDescription>
          Submit company details and supporting documents for Platform Owner verification.
        </CardDescription>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-6" noValidate>
          {error && (
            <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          {/* Company Details */}
          <div className="space-y-3">
            <h3 className="font-display text-sm font-semibold text-foreground">
              1. Company Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="comp-name">Company Name *</Label>
                <Input id="comp-name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Apex Realty Group LLC" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-reg">Company Registration Number *</Label>
                <Input id="comp-reg" value={registrationNumber} onChange={(e) => setRegistrationNumber(e.target.value)} placeholder="RE-2026-90124" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-type">Company Type *</Label>
                <Select id="comp-type" value={companyType} onChange={(e) => setCompanyType(e.target.value)}>
                  <option value="Real Estate Brokerage">Real Estate Brokerage</option>
                  <option value="Property Management Firm">Property Management Firm</option>
                  <option value="Real Estate Developer">Real Estate Developer</option>
                  <option value="Commercial Advisory Firm">Commercial Advisory Firm</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-website">Website (Optional)</Label>
                <Input id="comp-website" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://apexrealty.example" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-email">Company Email *</Label>
                <Input id="comp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="admin@apexrealty.example" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-phone">Company Phone *</Label>
                <Input id="comp-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (512) 555-0188" required />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="comp-address">Office Address *</Label>
              <Textarea id="comp-address" rows={2} value={officeAddress} onChange={(e) => setOfficeAddress(e.target.value)} placeholder="Street address, suite, and postal code" required />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="comp-state">State *</Label>
                <Input id="comp-state" value={stateName} onChange={(e) => setStateName(e.target.value)} placeholder="Texas" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-district">District / County *</Label>
                <Input id="comp-district" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Travis County" required />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="comp-logo">Company Logo</Label>
                <Input
                  id="comp-logo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogoFileName(e.target.files?.[0]?.name ?? '')}
                />
                {logoFileName && <p className="text-[11px] text-muted-foreground">Selected: {logoFileName}</p>}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-docs">Required Company Documents (License / Tax / Reg)</Label>
                <Input
                  id="comp-docs"
                  type="file"
                  multiple
                  onChange={(e) =>
                    setDocumentNames(Array.from(e.target.files ?? []).map((f) => f.name))
                  }
                />
                {documentNames.length > 0 && (
                  <p className="text-[11px] text-muted-foreground">
                    Attached: {documentNames.join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Authorized Representative */}
          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="font-display text-sm font-semibold text-foreground">
              2. Authorized Representative Details
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="rep-name">Representative Full Name *</Label>
                <Input id="rep-name" value={repName} onChange={(e) => setRepName(e.target.value)} placeholder="Morgan Vance" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-title">Designation / Title</Label>
                <Input id="rep-title" value={repTitle} onChange={(e) => setRepTitle(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-email">Representative Email</Label>
                <Input id="rep-email" type="email" value={repEmail} onChange={(e) => setRepEmail(e.target.value)} placeholder="morgan@apexrealty.example" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="rep-phone">Representative Phone</Label>
                <Input id="rep-phone" type="tel" value={repPhone} onChange={(e) => setRepPhone(e.target.value)} placeholder="+1 (512) 555-0190" />
              </div>
            </div>
          </div>

          {/* Account Credentials */}
          <div className="space-y-3 border-t border-border pt-5">
            <h3 className="font-display text-sm font-semibold text-foreground">
              3. Account Credentials
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="comp-user">Username *</Label>
                <Input id="comp-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="apex.admin" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="comp-pass">Password *</Label>
                <div className="relative">
                  <Input
                    id="comp-pass"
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
                <Label htmlFor="comp-cpass">Confirm Password *</Label>
                <Input
                  id="comp-cpass"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Confirm password"
                  required
                />
              </div>
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto">
            Submit Company Registration
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
