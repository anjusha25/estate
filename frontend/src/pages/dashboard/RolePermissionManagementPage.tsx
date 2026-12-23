import { useState } from 'react';
import { CheckCircle2, Edit3, Plus, ShieldCheck } from 'lucide-react';
import { EmployeeInvitePanel } from '@/components/auth/EmployeeInvitePanel';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import type { PermissionAction } from '@/types/auth';
import type { DivisionId } from '@/types/division';

interface ManagedRoleConfig {
  id: string;
  scope: 'platform' | 'company';
  organizationId: string | null;
  organizationName: string;
  userCategory: 'platform_employee' | 'company_employee';
  role: string;
  subcategory: string;
  department: string;
  designation: string;
  assignedDivisions: DivisionId[];
  assignedSubsections: string[];
  actions: PermissionAction[];
}

const ALL_ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'approve', 'export'];

const INITIAL_ROLE_CONFIGS: ManagedRoleConfig[] = [
  {
    id: 'cfg-plat-1',
    scope: 'platform',
    organizationId: 'org-keystone-platform',
    organizationName: 'Keystone Platform Operations',
    userCategory: 'platform_employee',
    role: 'Platform Verification Officer',
    subcategory: 'company_and_agent_verification',
    department: 'Compliance & Onboarding',
    designation: 'Senior Verification Specialist',
    assignedDivisions: ['companies', 'operations'],
    assignedSubsections: ['company_approvals', 'agent_verification', 'audit_logs'],
    actions: ['view', 'approve', 'export'],
  },
  {
    id: 'cfg-plat-2',
    scope: 'platform',
    organizationId: 'org-keystone-platform',
    organizationName: 'Keystone Platform Operations',
    userCategory: 'platform_employee',
    role: 'Marketplace Support Specialist',
    subcategory: 'listing_moderation',
    department: 'Marketplace Support',
    designation: 'Listing Operations Analyst',
    assignedDivisions: ['properties', 'customers'],
    assignedSubsections: ['listing_moderation', 'customer_enquiries'],
    actions: ['view', 'edit', 'approve'],
  },
  {
    id: 'cfg-meridian-1',
    scope: 'company',
    organizationId: 'comp-meridian',
    organizationName: 'Meridian Urban Realty',
    userCategory: 'company_employee',
    role: 'Rental Operations Manager',
    subcategory: 'rental_management',
    department: 'Leasing & Property Management',
    designation: 'Senior Leasing Manager',
    assignedDivisions: ['rentals', 'properties'],
    assignedSubsections: ['lease_agreements', 'tenant_renewals', 'rental_units'],
    actions: ['view', 'create', 'edit', 'export'],
  },
  {
    id: 'cfg-meridian-2',
    scope: 'company',
    organizationId: 'comp-meridian',
    organizationName: 'Meridian Urban Realty',
    userCategory: 'company_employee',
    role: 'Finance Analyst',
    subcategory: 'accounts_and_payouts',
    department: 'Finance & Accounting',
    designation: 'Senior Financial Controller',
    assignedDivisions: ['finance'],
    assignedSubsections: ['invoices', 'commission_payouts', 'ledgers'],
    actions: ['view', 'create', 'edit', 'export'],
  },
  {
    id: 'cfg-meridian-3',
    scope: 'company',
    organizationId: 'comp-meridian',
    organizationName: 'Meridian Urban Realty',
    userCategory: 'company_employee',
    role: 'HR & Staff Coordinator',
    subcategory: 'hr_management',
    department: 'Human Resources',
    designation: 'People Operations Lead',
    assignedDivisions: ['operations'],
    assignedSubsections: ['hr_employees'],
    actions: ['view', 'create', 'edit'],
  },
  {
    id: 'cfg-harbor-1',
    scope: 'company',
    organizationId: 'comp-harborstone',
    organizationName: 'Harborstone Commercial Group',
    userCategory: 'company_employee',
    role: 'Company Operations Coordinator',
    subcategory: 'company_operations',
    department: 'Operations',
    designation: 'Operations Manager',
    assignedDivisions: ['properties', 'rentals'],
    assignedSubsections: ['active_listings', 'available'],
    actions: ['view', 'create', 'edit'],
  },
];

export function RolePermissionManagementPage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();
  const isPlatformOwner = auth.userCategory === 'platform_owner';

  const [configs, setConfigs] = useState<ManagedRoleConfig[]>(INITIAL_ROLE_CONFIGS);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Scoped strictly so Platform Owner manages Platform Employees and Company Admin manages ONLY their own company
  const scopedConfigs = configs.filter((cfg) =>
    isPlatformOwner ? cfg.scope === 'platform' : cfg.organizationId === auth.organizationId
  );

  // Form state for creating/editing role config
  const [roleName, setRoleName] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [department, setDepartment] = useState('');
  const [designation, setDesignation] = useState('');
  const [subsectionsText, setSubsectionsText] = useState('');
  const [selectedDivisions, setSelectedDivisions] = useState<DivisionId[]>(['properties']);
  const [selectedActions, setSelectedActions] = useState<PermissionAction[]>(['view']);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const toggleDivision = (divId: DivisionId) => {
    setSelectedDivisions((prev) =>
      prev.includes(divId) ? prev.filter((d) => d !== divId) : [...prev, divId]
    );
  };

  const toggleAction = (act: PermissionAction) => {
    setSelectedActions((prev) =>
      prev.includes(act) ? prev.filter((a) => a !== act) : [...prev, act]
    );
  };

  const startEdit = (cfg: ManagedRoleConfig) => {
    setEditingId(cfg.id);
    setRoleName(cfg.role);
    setSubcategory(cfg.subcategory);
    setDepartment(cfg.department);
    setDesignation(cfg.designation);
    setSubsectionsText(cfg.assignedSubsections.join(', '));
    setSelectedDivisions(cfg.assignedDivisions);
    setSelectedActions(cfg.actions);
    setSavedBanner(null);
  };

  const resetForm = () => {
    setEditingId(null);
    setRoleName('');
    setSubcategory('');
    setDepartment('');
    setDesignation('');
    setSubsectionsText('');
    setSelectedDivisions(['properties']);
    setSelectedActions(['view']);
  };

  const handleSaveRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim() || !department.trim() || selectedDivisions.length === 0 || selectedActions.length === 0) {
      notify('Incomplete Role Configuration', 'Provide role name, department, at least one division, and one action.', 'warning');
      return;
    }

    const parsedSubsections = subsectionsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (editingId) {
      setConfigs((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                ...item,
                role: roleName.trim(),
                subcategory: subcategory.trim() || roleName.trim().toLowerCase().replace(/\s+/g, '_'),
                department: department.trim(),
                designation: designation.trim() || roleName.trim(),
                assignedDivisions: selectedDivisions,
                assignedSubsections: parsedSubsections,
                actions: selectedActions,
              }
            : item
        )
      );
      setSavedBanner(`Updated role configuration "${roleName.trim()}" in local RBAC state.`);
      notify('Role Updated', `Permissions saved for ${roleName.trim()}.`, 'success');
    } else {
      const next: ManagedRoleConfig = {
        id: `cfg-${Date.now()}`,
        scope: isPlatformOwner ? 'platform' : 'company',
        organizationId: isPlatformOwner ? 'org-keystone-platform' : auth.organizationId,
        organizationName: isPlatformOwner
          ? 'Keystone Platform Operations'
          : auth.organizationName ?? 'Company Workspace',
        userCategory: isPlatformOwner ? 'platform_employee' : 'company_employee',
        role: roleName.trim(),
        subcategory: subcategory.trim() || roleName.trim().toLowerCase().replace(/\s+/g, '_'),
        department: department.trim(),
        designation: designation.trim() || roleName.trim(),
        assignedDivisions: selectedDivisions,
        assignedSubsections: parsedSubsections,
        actions: selectedActions,
      };
      setConfigs((prev) => [next, ...prev]);
      setSavedBanner(`Created new role configuration "${next.role}" for ${next.organizationName}.`);
      notify('Role Created', `${next.role} added to your organization RBAC list.`, 'success');
    }

    resetForm();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-secondary">
            <ShieldCheck className="h-4 w-4" />
            Role & Permission Management
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold text-foreground">
            {isPlatformOwner
              ? 'Platform Employee Roles & Permissions'
              : `${auth.organizationName ?? 'Company'} — Employee Roles & Permissions`}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isPlatformOwner
              ? 'Manage platform-level employee role templates, divisions, subsections, and CRUD permissions.'
              : 'Manage roles and division permissions exclusively for employees of your company. Platform employees and other companies are strictly isolated.'}
          </p>
        </div>
        <StatusBadge
          label={isPlatformOwner ? 'Scope: Platform Operations' : `Tenant: ${auth.organizationName}`}
          tone="info"
        />
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-lg border border-[#A7F3D0] bg-success-soft px-4 py-3 text-xs font-medium text-success-foreground">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Existing Scoped Role Matrix */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {scopedConfigs.map((cfg) => (
          <Card key={cfg.id}>
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle className="text-base">{cfg.role}</CardTitle>
                  <CardDescription>
                    {cfg.department} • {cfg.designation}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={() => startEdit(cfg)}>
                  <Edit3 className="h-3.5 w-3.5" />
                  Edit
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div>
                <p className="font-semibold text-muted-foreground">Assigned Divisions</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {cfg.assignedDivisions.map((d) => (
                    <Badge key={d} variant="outline" className="capitalize">
                      {d}
                    </Badge>
                  ))}
                </div>
              </div>
              {cfg.assignedSubsections.length > 0 && (
                <div>
                  <p className="font-semibold text-muted-foreground">Subsections</p>
                  <p className="mt-0.5 font-mono text-[11px] text-foreground">
                    {cfg.assignedSubsections.join(', ')}
                  </p>
                </div>
              )}
              <div>
                <p className="font-semibold text-muted-foreground">Permitted Actions</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {cfg.actions.map((act) => (
                    <Badge key={act} variant="secondary" className="uppercase">
                      {act}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create / Edit Role Form */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {editingId ? 'Edit Role Configuration' : 'Create New Role Configuration'}
          </CardTitle>
          <CardDescription>
            Configure category, department, designation, assigned divisions, subsections, and
            action-level permissions.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveRole} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1">
                <Label htmlFor="rbac-role">Role Name *</Label>
                <Input id="rbac-role" value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="e.g. Leasing Coordinator" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rbac-subcat">Subcategory</Label>
                <Input id="rbac-subcat" value={subcategory} onChange={(e) => setSubcategory(e.target.value)} placeholder="e.g. rental_management" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rbac-dept">Department *</Label>
                <Input id="rbac-dept" value={department} onChange={(e) => setDepartment(e.target.value)} placeholder="e.g. Leasing" />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rbac-desig">Designation</Label>
                <Input id="rbac-desig" value={designation} onChange={(e) => setDesignation(e.target.value)} placeholder="e.g. Coordinator" />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="rbac-subs">Assigned Subsections (comma-separated)</Label>
              <Input
                id="rbac-subs"
                value={subsectionsText}
                onChange={(e) => setSubsectionsText(e.target.value)}
                placeholder="lease_agreements, tenant_renewals"
              />
            </div>

            <div className="space-y-2">
              <Label>Assigned Divisions *</Label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {BUSINESS_DIVISIONS.map((div) => (
                  <Checkbox
                    key={div.id}
                    label={`${div.order}. ${div.shortName}`}
                    checked={selectedDivisions.includes(div.id)}
                    onChange={() => toggleDivision(div.id)}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Permission Actions *</Label>
              <div className="flex flex-wrap gap-4">
                {ALL_ACTIONS.map((act) => (
                  <Checkbox
                    key={act}
                    label={act.charAt(0).toUpperCase() + act.slice(1)}
                    checked={selectedActions.includes(act)}
                    onChange={() => toggleAction(act)}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm">
                <Plus className="h-4 w-4" />
                {editingId ? 'Save Role Changes' : 'Create Role Configuration'}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" size="sm" onClick={resetForm}>
                  Cancel Edit
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Direct Employee Provisioning */}
      <EmployeeInvitePanel
        scope={isPlatformOwner ? 'platform' : 'company'}
        organizationId={isPlatformOwner ? 'org-keystone-platform' : auth.organizationId}
        organizationName={isPlatformOwner ? 'Keystone Platform Operations' : auth.organizationName}
      />
    </div>
  );
}
