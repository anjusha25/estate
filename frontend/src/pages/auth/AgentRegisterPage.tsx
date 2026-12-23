import { useState } from 'react';
import { ArrowLeft, Briefcase, Clock, Eye, EyeOff, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import {
  DEFAULT_COUNTRY,
  getDistrictsForState,
  INDIAN_STATE_LIST,
} from '@/constants/indianLocations';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { registerAgentAccount } from '@/services/authService';
import type { RegistrationApplicationRecord } from '@/types/auth';

export function AgentRegisterPage() {
  const { notify } = useNotifications();
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [application, setApplication] = useState<RegistrationApplicationRecord | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [yearsExperience, setYearsExperience] = useState('5');
  const [selectedCountry] = useState(DEFAULT_COUNTRY);
  const [selectedState, setSelectedState] = useState('Kerala');
  const [serviceLocations, setServiceLocations] = useState<string[]>([]);
  const [agentCategory, setAgentCategory] = useState<'independent_agent' | 'licensed_broker'>(
    'independent_agent'
  );
  const [idType, setIdType] = useState('RERA Registration ID');
  const [idNumber, setIdNumber] = useState('');
  const [profileImageName, setProfileImageName] = useState('');
  const [documentNames, setDocumentNames] = useState<string[]>([]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const availableDistricts = getDistrictsForState(selectedState);

  const toggleDistrictLocation = (district: string) => {
    const label = `${district}, ${selectedState}, ${selectedCountry}`;
    setServiceLocations((prev) =>
      prev.includes(label) ? prev.filter((item) => item !== label) : [...prev, label]
    );
  };

  const removeServiceLocation = (label: string) => {
    setServiceLocations((prev) => prev.filter((item) => item !== label));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !fullName.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !idNumber.trim() ||
      !username.trim()
    ) {
      setError('Please fill out all required personal, identification, and account fields.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address (e.g. name@example.com).');
      return;
    }
    if (serviceLocations.length === 0) {
      setError('Please select at least one service location.');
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
    try {
      const created = await registerAgentAccount({
        fullName,
        email,
        phone,
        address,
        yearsExperience: Number(yearsExperience) || 0,
        serviceLocations,
        agentCategory,
        identificationType: idType,
        identificationNumber: idNumber,
        documentNames: documentNames.length > 0 ? documentNames : ['agent-license-verification.pdf'],
        profileImageName,
        username,
        password,
      });
      setApplication(created);
      notify(
        'Agent Registration Submitted',
        `Reference ${created.referenceNumber} is Pending Verification.`,
        'info'
      );
    } catch (err) {
      const apiErr = err as { message?: string };
      setError(
        apiErr?.message ||
          'Unable to submit agent registration. Please check your details and try again.'
      );
    }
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
                  Agent / Broker Profile Submitted
                </h2>
                <p className="text-xs text-muted-foreground">Verification status: Pending</p>
              </div>
            </div>
            <StatusBadge label="Pending Verification" tone="warning" />
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-background p-4 text-sm">
            <p>
              Reference Number:{' '}
              <span className="font-mono font-bold text-primary">
                {application.referenceNumber}
              </span>
            </p>
            <p>
              Applicant:{' '}
              <span className="font-semibold text-foreground">{application.applicantName}</span>
            </p>
            <p className="text-xs text-muted-foreground">{application.notes}</p>
          </div>

          <p className="text-xs text-muted-foreground">
            Features requiring verification remain restricted until approval. Once approved, you may
            collaborate with multiple companies through authorized relationships.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <Button asChild>
              <Link
                to={`${ROUTE_PATHS.AUTH.REGISTRATION_STATUS}?ref=${encodeURIComponent(application.referenceNumber)}`}
              >
                Track Verification Status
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
          <StatusBadge label="Verification Required" tone="warning" />
        </div>
        <div className="flex items-center gap-2.5">
          <Briefcase className="h-5 w-5 text-primary" />
          <CardTitle className="text-xl">Independent Agent / Broker Registration</CardTitle>
        </div>
        <CardDescription>
          Register as an independent real estate agent or licensed broker. Approved agents can
          collaborate with multiple participating companies.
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
              <Label htmlFor="agent-name">Full Name *</Label>
              <Input id="agent-name" autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Arjun Nair" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-cat">Agent or Broker Category *</Label>
              <Select
                id="agent-cat"
                value={agentCategory}
                onChange={(e) =>
                  setAgentCategory(e.target.value as 'independent_agent' | 'licensed_broker')
                }
              >
                <option value="independent_agent">Independent Real Estate Agent</option>
                <option value="licensed_broker">Licensed Broker</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-email">Email *</Label>
              <Input id="agent-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="arjun.nair@example.in" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-phone">Phone Number *</Label>
              <Input id="agent-phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98765 43210" required />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="agent-address">Address *</Label>
            <Textarea id="agent-address" autoComplete="street-address" rows={2} value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Business or residential mailing address" required />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="agent-exp">Professional Experience (Years)</Label>
              <Input id="agent-exp" type="number" min={0} max={60} value={yearsExperience} onChange={(e) => setYearsExperience(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-id-type">Identification Type *</Label>
              <Select id="agent-id-type" value={idType} onChange={(e) => setIdType(e.target.value)}>
                <option value="RERA Registration ID">RERA Registration ID</option>
                <option value="Brokerage License">Brokerage License</option>
                <option value="Aadhaar / PAN / Passport">Aadhaar / PAN / Passport</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-id-num">Identification Number *</Label>
              <Input id="agent-id-num" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="RERA-KL-2026-001" required />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
            <div>
              <Label className="text-sm font-semibold">Service Locations (India) *</Label>
              <p className="text-xs text-muted-foreground">
                Select a State / Union Territory and choose one or more Districts where you operate.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="agent-country">Country *</Label>
                <Select id="agent-country" value={selectedCountry} disabled>
                  <option value={DEFAULT_COUNTRY}>India</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="agent-state">State / Union Territory *</Label>
                <Select
                  id="agent-state"
                  value={selectedState}
                  onChange={(e) => setSelectedState(e.target.value)}
                >
                  {INDIAN_STATE_LIST.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Districts in {selectedState} *</Label>
              <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto rounded-md border border-border bg-surface p-3 sm:grid-cols-3">
                {availableDistricts.map((district) => {
                  const fullLabel = `${district}, ${selectedState}, ${selectedCountry}`;
                  return (
                    <Checkbox
                      key={fullLabel}
                      label={district}
                      checked={serviceLocations.includes(fullLabel)}
                      onChange={() => toggleDistrictLocation(district)}
                    />
                  );
                })}
              </div>
            </div>

            {serviceLocations.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">
                  Selected Service Districts ({serviceLocations.length}):
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {serviceLocations.map((loc) => (
                    <span
                      key={loc}
                      className="inline-flex items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 text-xs font-medium text-primary"
                    >
                      {loc}
                      <button
                        type="button"
                        onClick={() => removeServiceLocation(loc)}
                        aria-label={`Remove ${loc}`}
                        className="cursor-pointer rounded-full p-0.5 hover:bg-primary/15"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="agent-photo">Profile Image</Label>
              <Input
                id="agent-photo"
                type="file"
                accept="image/*"
                onChange={(e) => setProfileImageName(e.target.files?.[0]?.name ?? '')}
              />
              {profileImageName && <p className="text-[11px] text-muted-foreground">Selected: {profileImageName}</p>}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-docs">Relevant Documents (License / ID)</Label>
              <Input
                id="agent-docs"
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

          <div className="grid grid-cols-1 gap-3 border-t border-border pt-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="agent-user">Username *</Label>
              <Input id="agent-user" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="arjun.nair" required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="agent-pass">Password *</Label>
              <div className="relative">
                <Input
                  id="agent-pass"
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
              <Label htmlFor="agent-cpass">Confirm Password *</Label>
              <Input
                id="agent-cpass"
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm password"
                required
              />
            </div>
          </div>

          <Button type="submit" size="lg" className="w-full sm:w-auto">
            Submit Agent Registration
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
