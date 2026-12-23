import { useCallback, useEffect, useState } from 'react';
import {
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
  UserCircle2,
  Users,
} from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { StatusBadge } from '@/components/common/StatusBadge';
import { DivisionShell } from '@/components/divisions/DivisionShell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/hooks/useAuth';
import { useNotifications } from '@/hooks/useNotifications';
import { platformApi } from '@/services/platformApiService';
import type { ApiError } from '@/services/types';
import { formatCurrency } from '@/utils/format';

interface EmployeeRow {
  id: number;
  employee_code: string;
  user: number | null;
  username?: string;
  full_name: string;
  display_name: string;
  email: string;
  display_email: string;
  profile_photo?: string | null;
  gender: string;
  date_of_birth: string | null;
  phone: string;
  address: string;
  designation: string;
  department_name: string;
  display_department: string;
  reporting_manager: string;
  employment_type: string;
  employment_status: string;
  joining_date: string;
  base_salary: string;
  salary_effective_date: string | null;
  remarks: string;
  created_at: string;
  updated_at: string;
}

const DEPARTMENTS = [
  'Sales',
  'Marketing',
  'Property Management',
  'Finance',
  'Operations',
  'Administration',
  'Legal',
  'Other',
];

const EMPLOYMENT_TYPES = [
  { value: 'full_time', label: 'Full-Time' },
  { value: 'part_time', label: 'Part-Time' },
  { value: 'contract', label: 'Contract' },
];

const EMPLOYMENT_STATUSES = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'resigned', label: 'Resigned' },
];

function humanize(val: string): string {
  return (val || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function statusTone(s: string): 'success' | 'warning' | 'danger' | 'neutral' {
  if (s === 'active') return 'success';
  if (s === 'inactive') return 'warning';
  if (s === 'resigned' || s === 'terminated') return 'danger';
  return 'neutral';
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

const emptyForm = {
  full_name: '',
  gender: '',
  date_of_birth: '',
  phone: '',
  email: '',
  address: '',
  designation: '',
  department_name: 'Operations',
  joining_date: todayISO(),
  employment_type: 'full_time',
  employment_status: 'active',
  reporting_manager: '',
  base_salary: '',
  salary_effective_date: '',
  remarks: '',
};

export function Division11AdminHrPage() {
  const { auth } = useAuth();
  const { notify } = useNotifications();
  const canEdit = auth.userCategory === 'company_admin';

  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & sorting
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [ordering, setOrdering] = useState('employee_code');
  const [page, setPage] = useState(1);

  // Modals
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  const [profileEmployee, setProfileEmployee] = useState<EmployeeRow | null>(null);

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, string | number> = { ordering, page };
      if (search.trim()) params.search = search.trim();
      if (deptFilter) params.department = deptFilter;
      if (roleFilter.trim()) params.designation = roleFilter.trim();
      if (statusFilter) params.employment_status = statusFilter;

      const res = await platformApi.administration.listEmployees(params);
      if (Array.isArray(res)) {
        setEmployees(res);
        setTotalCount(res.length);
      } else {
        setEmployees(res?.results ?? []);
        setTotalCount(res?.count ?? (res?.results?.length ?? 0));
      }
    } catch (err) {
      setError((err as ApiError).message || 'Unable to load employees from backend.');
    } finally {
      setLoading(false);
    }
  }, [deptFilter, ordering, page, roleFilter, search, statusFilter]);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...emptyForm, joining_date: todayISO() });
    setPhotoFile(null);
    setFormOpen(true);
  };

  const openEdit = (emp: EmployeeRow) => {
    setEditingId(emp.id);
    setForm({
      full_name: emp.display_name || '',
      gender: emp.gender || '',
      date_of_birth: emp.date_of_birth || '',
      phone: emp.phone || '',
      email: emp.display_email || '',
      address: emp.address || '',
      designation: emp.designation || '',
      department_name: emp.display_department || 'Operations',
      joining_date: emp.joining_date || todayISO(),
      employment_type: emp.employment_type || 'full_time',
      employment_status: emp.employment_status || 'active',
      reporting_manager: emp.reporting_manager || '',
      base_salary: emp.base_salary || '',
      salary_effective_date: emp.salary_effective_date || '',
      remarks: emp.remarks || '',
    });
    setPhotoFile(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!form.full_name.trim() || !form.joining_date) {
      notify('Validation Error', 'Full Name and Joining Date are required.', 'error');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('full_name', form.full_name.trim());
      fd.append('gender', form.gender.trim());
      if (form.date_of_birth) fd.append('date_of_birth', form.date_of_birth);
      fd.append('phone', form.phone.trim());
      fd.append('email', form.email.trim());
      fd.append('address', form.address.trim());
      fd.append('designation', form.designation.trim());
      fd.append('department_name', form.department_name);
      fd.append('joining_date', form.joining_date);
      fd.append('employment_type', form.employment_type);
      fd.append('employment_status', form.employment_status);
      fd.append('reporting_manager', form.reporting_manager.trim());
      fd.append('base_salary', form.base_salary || '0.00');
      if (form.salary_effective_date) fd.append('salary_effective_date', form.salary_effective_date);
      fd.append('remarks', form.remarks.trim());
      if (photoFile) fd.append('profile_photo', photoFile);

      if (editingId) {
        await platformApi.administration.updateEmployee(editingId, fd);
        notify('Employee Updated', 'Employee record updated successfully.', 'success');
      } else {
        await platformApi.administration.createEmployee(fd);
        notify('Employee Added', 'New employee created with auto-generated Employee ID.', 'success');
      }
      setFormOpen(false);
      setProfileEmployee(null);
      void loadEmployees();
    } catch (err) {
      notify('Save Failed', (err as ApiError).message || 'Could not save employee record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Archive this employee record?')) return;
    try {
      await platformApi.administration.deleteEmployee(id);
      notify('Employee Archived', 'Employee removed from active list.', 'success');
      setProfileEmployee(null);
      void loadEmployees();
    } catch (err) {
      notify('Delete Failed', (err as ApiError).message || 'Could not archive employee.', 'error');
    }
  };

  return (
    <DivisionShell
      divisionNumber="07"
      title="Employee Management"
      description="Centralized Administration directory to manage company employees, roles, departments, status, and monthly salary information in INR (₹)."
      scopeLabel={canEdit ? 'Admin Full Access' : 'Read-Only View'}
      tabs={[{ id: 'employees', label: 'Employee Management', count: totalCount }]}
      activeTab="employees"
      onTabChange={() => {}}
      headerActions={
        canEdit ? (
          <Button size="sm" onClick={openAdd}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Employee
          </Button>
        ) : undefined
      }
    >
      {error && <ErrorState title="Employee Directory Error" description={error} />}

      <div className="space-y-4">
        {/* Search & Filters */}
        <Card>
          <CardContent className="pt-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-5">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search ID, name, email, phone, role..."
                  className="pl-8"
                />
              </div>
              <select
                value={deptFilter}
                onChange={(e) => {
                  setDeptFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">All Departments</option>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              <Input
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by role..."
              />
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="h-9 rounded-md border bg-background px-3 text-sm"
              >
                <option value="">All Statuses</option>
                {EMPLOYMENT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Employee Table */}
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="h-4 w-4 text-primary" />
                Company Employees
              </CardTitle>
              <CardDescription>
                Salary is stored as employee information only. Record actual salary payments in Finance → Company Expenses & Payments.
              </CardDescription>
            </div>
            <select
              value={ordering}
              onChange={(e) => setOrdering(e.target.value)}
              className="h-8 rounded-md border bg-background px-2 text-xs"
            >
              <option value="employee_code">Sort: Employee ID</option>
              <option value="full_name">Sort: Name (A–Z)</option>
              <option value="-joining_date">Sort: Newest Joining</option>
              <option value="-base_salary">Sort: Highest Salary</option>
            </select>
          </CardHeader>
          <CardContent>
            {loading ? (
              <LoadingIndicator label="Loading employees from MySQL..." />
            ) : employees.length === 0 ? (
              <EmptyState
                title="No Employees Found"
                description={canEdit ? "Click 'Add Employee' to add your first company employee record." : 'No matching employee records found.'}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b text-xs uppercase text-muted-foreground">
                    <tr>
                      <th className="py-2 pr-3">Employee ID</th>
                      <th className="py-2 pr-3">Employee</th>
                      <th className="py-2 pr-3">Role / Department</th>
                      <th className="py-2 pr-3">Contact</th>
                      <th className="py-2 pr-3">Joining Date</th>
                      <th className="py-2 pr-3 text-right">Monthly Salary (₹)</th>
                      <th className="py-2 pr-3">Status</th>
                      <th className="py-2 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {employees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-muted/40">
                        <td className="py-2.5 pr-3 font-mono text-xs">{emp.employee_code}</td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-2">
                            {emp.profile_photo ? (
                              <img
                                src={emp.profile_photo}
                                alt={emp.display_name}
                                className="h-7 w-7 rounded-full object-cover"
                              />
                            ) : (
                              <UserCircle2 className="h-7 w-7 text-muted-foreground" />
                            )}
                            <button
                              type="button"
                              onClick={() => setProfileEmployee(emp)}
                              className="font-medium text-primary hover:underline"
                            >
                              {emp.display_name}
                            </button>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          <p className="font-medium">{emp.designation || '—'}</p>
                          <p className="text-muted-foreground">{emp.display_department || '—'}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">
                          <p>{emp.display_email || '—'}</p>
                          <p className="text-muted-foreground">{emp.phone || '—'}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-xs">{emp.joining_date}</td>
                        <td className="py-2.5 pr-3 text-right font-semibold">
                          {formatCurrency(emp.base_salary)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <StatusBadge label={humanize(emp.employment_status)} tone={statusTone(emp.employment_status)} />
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex gap-1">
                            <Button size="icon" variant="ghost" onClick={() => setProfileEmployee(emp)} title="View Profile">
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canEdit && (
                              <>
                                <Button size="icon" variant="ghost" onClick={() => openEdit(emp)} title="Edit">
                                  <Pencil className="h-3.5 w-3.5" />
                                </Button>
                                <Button size="icon" variant="ghost" onClick={() => void handleDelete(emp.id)} title="Archive">
                                  <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {totalCount > 20 && (
              <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                <span>Showing page {page} ({totalCount} total employees)</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    Previous
                  </Button>
                  <Button size="sm" variant="outline" disabled={page * 20 >= totalCount} onClick={() => setPage((p) => p + 1)}>
                    Next
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Add / Edit Employee Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Employee' : 'Add Employee'}
        description="Auto-generated Employee ID, contact, employment, and monthly salary information in INR (₹)."
      >
        <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Basic Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <Label>Full Name *</Label>
                <Input
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="Employee full name"
                />
              </div>
              <div>
                <Label>Email Address</Label>
                <Input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div>
                <Label>Phone Number</Label>
                <Input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <Label>Gender (Optional)</Label>
                <select
                  value={form.gender}
                  onChange={(e) => setForm({ ...form, gender: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  <option value="">Not specified</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div>
                <Label>Date of Birth (Optional)</Label>
                <Input
                  type="date"
                  value={form.date_of_birth}
                  onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Residential Address</Label>
                <Input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Profile Photo (Optional)</Label>
                <Input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Employment Information
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Designation / Job Role</Label>
                <Input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  placeholder="e.g., Sales Executive"
                />
              </div>
              <div>
                <Label>Department</Label>
                <select
                  value={form.department_name}
                  onChange={(e) => setForm({ ...form, department_name: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {DEPARTMENTS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Joining Date *</Label>
                <Input
                  type="date"
                  value={form.joining_date}
                  onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                />
              </div>
              <div>
                <Label>Employment Type</Label>
                <select
                  value={form.employment_type}
                  onChange={(e) => setForm({ ...form, employment_type: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYMENT_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Employment Status</Label>
                <select
                  value={form.employment_status}
                  onChange={(e) => setForm({ ...form, employment_status: e.target.value })}
                  className="mt-1 h-9 w-full rounded-md border bg-background px-3 text-sm"
                >
                  {EMPLOYMENT_STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <Label>Reporting Manager (Optional)</Label>
                <Input
                  value={form.reporting_manager}
                  onChange={(e) => setForm({ ...form, reporting_manager: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="border-b pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Salary Information (INR • Information Only)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <Label>Monthly Salary (₹)</Label>
                <Input
                  type="number"
                  step="0.01"
                  value={form.base_salary}
                  onChange={(e) => setForm({ ...form, base_salary: e.target.value })}
                />
              </div>
              <div>
                <Label>Salary Effective Date</Label>
                <Input
                  type="date"
                  value={form.salary_effective_date}
                  onChange={(e) => setForm({ ...form, salary_effective_date: e.target.value })}
                />
              </div>
              <div className="sm:col-span-2">
                <Label>Additional Remarks</Label>
                <Input
                  value={form.remarks}
                  onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                />
              </div>
            </div>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setFormOpen(false)}>Cancel</Button>
          <Button disabled={saving} onClick={() => void handleSave()}>
            {saving ? 'Saving...' : editingId ? 'Update Employee' : 'Save Employee'}
          </Button>
        </div>
      </Modal>

      {/* Employee Profile Modal */}
      <Modal
        open={Boolean(profileEmployee)}
        onClose={() => setProfileEmployee(null)}
        title={profileEmployee?.display_name || 'Employee Profile'}
        description={`Employee ID: ${profileEmployee?.employee_code ?? ''}`}
      >
        {profileEmployee && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              {profileEmployee.profile_photo ? (
                <img
                  src={profileEmployee.profile_photo}
                  alt={profileEmployee.display_name}
                  className="h-14 w-14 rounded-full object-cover"
                />
              ) : (
                <UserCircle2 className="h-14 w-14 text-muted-foreground" />
              )}
              <div>
                <p className="text-base font-semibold">{profileEmployee.display_name}</p>
                <p className="text-xs text-muted-foreground">
                  {profileEmployee.designation || '—'} • {profileEmployee.display_department || '—'}
                </p>
                <div className="mt-1">
                  <StatusBadge
                    label={humanize(profileEmployee.employment_status)}
                    tone={statusTone(profileEmployee.employment_status)}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 rounded-lg border p-3 sm:grid-cols-2">
              <div><span className="text-xs text-muted-foreground">Email</span><p>{profileEmployee.display_email || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Phone</span><p>{profileEmployee.phone || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Gender</span><p>{profileEmployee.gender || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Date of Birth</span><p>{profileEmployee.date_of_birth || '—'}</p></div>
              <div className="sm:col-span-2"><span className="text-xs text-muted-foreground">Address</span><p>{profileEmployee.address || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Joining Date</span><p>{profileEmployee.joining_date}</p></div>
              <div><span className="text-xs text-muted-foreground">Employment Type</span><p>{humanize(profileEmployee.employment_type)}</p></div>
              <div><span className="text-xs text-muted-foreground">Reporting Manager</span><p>{profileEmployee.reporting_manager || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Linked Login</span><p>{profileEmployee.username || 'Not linked'}</p></div>
              <div><span className="text-xs text-muted-foreground">Monthly Salary</span><p className="font-semibold">{formatCurrency(profileEmployee.base_salary)}</p></div>
              <div><span className="text-xs text-muted-foreground">Salary Effective Date</span><p>{profileEmployee.salary_effective_date || '—'}</p></div>
              <div className="sm:col-span-2"><span className="text-xs text-muted-foreground">Remarks</span><p>{profileEmployee.remarks || '—'}</p></div>
              <div><span className="text-xs text-muted-foreground">Created</span><p className="text-xs">{new Date(profileEmployee.created_at).toLocaleString()}</p></div>
              <div><span className="text-xs text-muted-foreground">Last Updated</span><p className="text-xs">{new Date(profileEmployee.updated_at).toLocaleString()}</p></div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setProfileEmployee(null)}>Close</Button>
              {canEdit && (
                <Button onClick={() => { openEdit(profileEmployee); setProfileEmployee(null); }}>
                  <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit Employee
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>
    </DivisionShell>
  );
}
