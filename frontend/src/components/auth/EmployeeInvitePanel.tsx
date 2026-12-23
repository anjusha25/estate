import { useState } from 'react';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { useNotifications } from '@/hooks/useNotifications';
import { createInvitedEmployeeAccount } from '@/services/authService';
import type { AccountStatus, PermissionAction } from '@/types/auth';
import type { DivisionId } from '@/types/division';

const PERMISSION_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'export',
];

interface EmployeeInvitePanelProps {
  scope: 'platform' | 'company';
  organizationId: string | null;
  organizationName: string | null;
}

export function EmployeeInvitePanel({
  scope,
  organizationId,
  organizationName,
}: EmployeeInvitePanelProps) {
  const { notify } = useNotifications();
  const isPlatform = scope === 'platform';

  const [employeeName, setEmployeeName] = useState('');
  const [employeeId, setEmployeeId] = useState(isPlatform ? 'PLT-204' : 'CMP-308');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [department, setDepartment] = useState(isPlatform ? 'Compliance & Onboarding' : 'Rentals & Leasing');
  const [designation, setDesignation] = useState(isPlatform ? 'Verification Analyst' : 'Leasing Specialist');
  const [role, setRole] = useState(isPlatform ? 'Platform Verification Officer' : 'Rental Coordinator');
  const [responsibilities, setResponsibilities] = useState('');
  const [assignedDivision, setAssignedDivision] = useState<DivisionId>(
    isPlatform ? 'operations' : 'rentals'
  );
  const [assignedSubsection, setAssignedSubsection] = useState(
    isPlatform ? 'company_approvals' : 'lease_agreements'
  );
  const [actions, setActions] = useState<PermissionAction[]>(['view', 'create', 'edit']);
  const [accountStatus, setAccountStatus] = useState<AccountStatus>('active');
  const [error, setError] = useState<string | null>(null);
  const [createdRecord, setCreatedRecord] = useState<{
    email: string;
    username: string;
    tempPass: string;
    org: string;
  } | null>(null);

  const toggleAction = (act: PermissionAction) => {
    setActions((prev) => (prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act]));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeName.trim() || !employeeId.trim() || !email.trim()) {
      setError('Employee name, ID, and email are required.');
      return;
    }
    if (actions.length === 0) {
      setError('Select at least one permission action.');
      return;
    }
    setError(null);

    const res = await createInvitedEmployeeAccount({
      scope,
      employeeName,
      employeeId,
      email,
      phone,
      department,
      designation,
      role,
      responsibilities,
      assignedDivision,
      assignedSubsection,
      actions,
      accountStatus,
      organizationId,
      organizationName,
    });
    if (!res.ok || !res.user) {
      setError(res.error || 'Unable to create employee account.');
      return;
    }
    const user = res.user;
    const tempDemoPassword = res.temporaryPassword || '';

    setCreatedRecord({
      email: user.email,
      username: user.username,
      tempPass: tempDemoPassword,
      org: user.organizationName ?? 'Platform Operations',
    });
    notify(
      isPlatform ? 'Platform Employee Created' : 'Company Employee Created',
      `${user.userName} (${user.role}) can now sign in via the common login page.`,
      'success'
    );
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-primary" />
          <CardTitle className="text-base">
            {isPlatform
              ? 'Create / Invite Platform Employee (Platform Owner Only)'
              : `Create / Invite Company Employee (${organizationName ?? 'Company'})`}
          </CardTitle>
        </div>
        <CardDescription>
          {isPlatform
            ? 'Platform Employees belong to Keystone Platform Operations and cannot self-register.'
            : 'Company Employees belong exclusively to your company record and never receive platform-level access.'}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {createdRecord && (
          <div className="rounded-lg border border-[#A7F3D0] bg-success-soft p-3.5 text-xs text-success-foreground">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
              <div className="space-y-1">
                <p className="font-semibold">Employee Account Provisioned</p>
                <p>
                  Email: <span className="font-mono font-semibold">{createdRecord.email}</span> •
                  Username: <span className="font-mono font-semibold">{createdRecord.username}</span>{' '}
                  • Demo Password:{' '}
                  <span className="font-mono font-semibold">{createdRecord.tempPass}</span>
                </p>
                <p>Organization: {createdRecord.org}</p>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleCreate} className="space-y-4" noValidate>
          {error && (
            <p role="alert" className="rounded-md bg-destructive-soft px-3 py-2 text-xs font-medium text-destructive">
              {error}
            </p>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <Label htmlFor={`emp-name-${scope}`}>Employee Name *</Label>
              <Input id={`emp-name-${scope}`} value={employeeName} onChange={(e) => setEmployeeName(e.target.value)} placeholder="Priya Deshmukh" />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-id-${scope}`}>Employee ID *</Label>
              <Input id={`emp-id-${scope}`} value={employeeId} onChange={(e) => setEmployeeId(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-email-${scope}`}>Email *</Label>
              <Input id={`emp-email-${scope}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@org.demo" />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-phone-${scope}`}>Phone</Label>
              <Input id={`emp-phone-${scope}`} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+1 (512) 555-0199" />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor={`emp-dept-${scope}`}>Department</Label>
              <Input id={`emp-dept-${scope}`} value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-desig-${scope}`}>Designation</Label>
              <Input id={`emp-desig-${scope}`} value={designation} onChange={(e) => setDesignation(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-role-${scope}`}>Role</Label>
              <Input id={`emp-role-${scope}`} value={role} onChange={(e) => setRole(e.target.value)} />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1">
              <Label htmlFor={`emp-div-${scope}`}>Assigned Division</Label>
              <Select
                id={`emp-div-${scope}`}
                value={assignedDivision}
                onChange={(e) => setAssignedDivision(e.target.value as DivisionId)}
              >
                {BUSINESS_DIVISIONS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-sub-${scope}`}>
                {isPlatform ? 'Assigned Responsibilities' : 'Assigned Subsection'}
              </Label>
              <Input
                id={`emp-sub-${scope}`}
                value={isPlatform ? responsibilities : assignedSubsection}
                onChange={(e) =>
                  isPlatform
                    ? setResponsibilities(e.target.value)
                    : setAssignedSubsection(e.target.value)
                }
                placeholder={isPlatform ? 'Company verification & audits' : 'lease_agreements'}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`emp-status-${scope}`}>Account Status</Label>
              <Select
                id={`emp-status-${scope}`}
                value={accountStatus}
                onChange={(e) => setAccountStatus(e.target.value as AccountStatus)}
              >
                <option value="active">Active</option>
                <option value="pending">Pending</option>
                <option value="suspended">Suspended</option>
                <option value="disabled">Disabled</option>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>CRUD & Workflow Permissions</Label>
            <div className="flex flex-wrap gap-4">
              {PERMISSION_ACTIONS.map((act) => (
                <Checkbox
                  key={act}
                  label={act.charAt(0).toUpperCase() + act.slice(1)}
                  checked={actions.includes(act)}
                  onChange={() => toggleAction(act)}
                />
              ))}
            </div>
          </div>

          <Button type="submit" size="sm">
            <UserPlus className="h-4 w-4" />
            {isPlatform ? 'Create Platform Employee' : 'Create Company Employee'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
