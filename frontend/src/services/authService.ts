import { apiClient } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/endpoints';
import type { ApiError } from '@/services/types';
import type {
  AccountStatus,
  AgentRegistrationPayload,
  AuthSessionUser,
  AuthTokens,
  CompanyRegistrationPayload,
  CustomerRegistrationPayload,
  EmployeeCreationPayload,
  RegistrationApplicationRecord,
} from '@/types/auth';
import type { DivisionId } from '@/types/division';

const SESSION_KEY = 'keystone_auth_session';

const CODE_TO_DIVISION_ID: Record<string, DivisionId> = {
  '01': 'properties',
  '02': 'companies',
  '03': 'customers',
  '04': 'rentals',
  '07': 'finance',
  '09': 'marketing',
  '11': 'operations',
};

const ALL_COMPANY_DIVISIONS: DivisionId[] = [
  'properties',
  'companies',
  'customers',
  'rentals',
  'finance',
  'marketing',
  'operations',
];

export interface LoginResult {
  ok: boolean;
  user?: AuthSessionUser;
  tokens?: AuthTokens;
  errorCode?: 'invalid_credentials' | 'pending' | 'rejected' | 'suspended' | 'disabled';
  errorMessage?: string;
  referenceNumber?: string;
  accountStatus?: AccountStatus;
}

export interface PersistedSession {
  user: AuthSessionUser;
  tokens: AuthTokens;
  rememberMe: boolean;
}

interface BackendUserPayload {
  id: number | string;
  username: string;
  email: string;
  name?: string;
  full_name?: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
  user_category: AuthSessionUser['userCategory'];
  organization_type?: string;
  role?: string;
  role_name?: string;
  subcategory?: string;
  department?: string;
  department_name?: string;
  designation?: string;
  account_status: AccountStatus;
  assigned_divisions?: string[];
  assigned_subsections?: string[];
  customer_classifications?: AuthSessionUser['customerClassifications'];
  permissions?: Array<{
    division_code: string;
    subsection_code?: string;
    can_view?: boolean;
    can_create?: boolean;
    can_edit?: boolean;
    can_delete?: boolean;
    can_approve?: boolean;
    is_active?: boolean;
  }>;
  division_permissions?: Array<{
    division_code: string;
    subsection_code?: string;
    can_view?: boolean;
    can_create?: boolean;
    can_edit?: boolean;
    can_delete?: boolean;
    can_approve?: boolean;
    is_active?: boolean;
  }>;
}

export function mapBackendUserToSessionUser(u: BackendUserPayload): AuthSessionUser {
  const fullName =
    u.name?.trim() ||
    u.full_name?.trim() ||
    `${u.first_name ?? ''} ${u.last_name ?? ''}`.trim() ||
    u.username;

  const rawPerms = u.permissions ?? u.division_permissions ?? [];

  let assignedDivisions: DivisionId[] = [];
  if (u.user_category === 'company_admin') {
    assignedDivisions = ALL_COMPANY_DIVISIONS;
  } else if (u.user_category === 'platform_owner') {
    assignedDivisions = ['operations'];
  } else if (Array.isArray(u.assigned_divisions) && u.assigned_divisions.length > 0) {
    assignedDivisions = u.assigned_divisions
      .map((code) => CODE_TO_DIVISION_ID[code])
      .filter((id): id is DivisionId => Boolean(id));
  } else if (u.user_category === 'independent_agent') {
    assignedDivisions = ['properties', 'customers', 'rentals'];
  } else if (u.user_category === 'customer_owner') {
    assignedDivisions = ['properties', 'rentals'];
  }

  const assignedSubsections =
    Array.isArray(u.assigned_subsections) && u.assigned_subsections.length > 0
      ? u.assigned_subsections
      : rawPerms
          .filter((p) => p.is_active !== false && p.subsection_code)
          .map((p) => p.subsection_code as string);

  const permissionCodes =
    u.user_category === 'company_admin' || u.user_category === 'platform_owner'
      ? ['*']
      : rawPerms
          .filter((p) => p.is_active !== false)
          .map((p) => `${p.division_code}:${p.subsection_code || '*'}`);

  return {
    userId: String(u.id),
    username: u.username,
    userName: fullName,
    email: u.email,
    phone: u.phone ?? '',
    userCategory: u.user_category,
    role: u.role || u.role_name || u.user_category.replace(/_/g, ' '),
    subcategory: u.subcategory || '',
    department: u.department || u.department_name || undefined,
    designation: u.designation || undefined,
    organizationId: 'keystone-company',
    organizationName:
      u.organization_type === 'platform' ? 'Keystone Platform' : 'Keystone Real Estate',
    assignedDivisions,
    assignedSubsections,
    permissions: [],
    permissionCodes,
    accountStatus: u.account_status,
    customerClassifications: u.customer_classifications ?? [],
  };
}

export function persistAuthSession(session: PersistedSession) {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
  const target = session.rememberMe ? window.localStorage : window.sessionStorage;
  target.setItem(SESSION_KEY, JSON.stringify(session));
}

export function loadPersistedAuthSession(): PersistedSession | null {
  if (typeof window === 'undefined') return null;
  for (const storage of [window.localStorage, window.sessionStorage]) {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PersistedSession;
        if (parsed?.user?.accountStatus === 'active' && parsed?.tokens?.accessToken) {
          return parsed;
        }
      }
    } catch {
      // ignore
    }
  }
  return null;
}

export function clearPersistedAuthSession() {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SESSION_KEY);
  window.sessionStorage.removeItem(SESSION_KEY);
}

export async function authenticateUser(
  identifier: string,
  password: string,
  rememberMe: boolean
): Promise<LoginResult> {
  try {
    const res = await apiClient.post(API_ENDPOINTS.AUTH.LOGIN, {
      email: identifier.trim(),
      password,
    });
    const user = mapBackendUserToSessionUser(res.data.user);
    const tokens: AuthTokens = {
      accessToken: res.data.access,
      refreshToken: res.data.refresh,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    };
    persistAuthSession({ user, tokens, rememberMe });
    return { ok: true, user, tokens };
  } catch (err) {
    const apiErr = err as ApiError & { account_status?: AccountStatus };
    const statusMap: Record<string, LoginResult['errorCode']> = {
      pending: 'pending',
      rejected: 'rejected',
      suspended: 'suspended',
      disabled: 'disabled',
    };
    const errorCode =
      (apiErr.account_status && statusMap[apiErr.account_status]) || 'invalid_credentials';
    return {
      ok: false,
      errorCode,
      errorMessage: apiErr.message || 'Invalid email or password.',
      accountStatus: apiErr.account_status,
    };
  }
}

export async function logoutFromBackend(refreshToken: string | null) {
  if (!refreshToken) return;
  try {
    await apiClient.post(API_ENDPOINTS.AUTH.LOGOUT, { refresh: refreshToken });
  } catch {
    // Ignore logout errors if token already expired
  }
}

export async function fetchCurrentUserProfile(): Promise<AuthSessionUser | null> {
  try {
    const res = await apiClient.get(API_ENDPOINTS.AUTH.ME);
    return mapBackendUserToSessionUser(res.data);
  } catch {
    return null;
  }
}

export async function registerCustomerAccount(
  payload: CustomerRegistrationPayload
): Promise<{ ok: boolean; error?: string; user?: AuthSessionUser; tokens?: AuthTokens }> {
  try {
    const res = await apiClient.post(API_ENDPOINTS.AUTH.REGISTER_CUSTOMER, {
      first_name: payload.fullName.split(' ')[0] || payload.fullName,
      last_name: payload.fullName.split(' ').slice(1).join(' '),
      email: payload.email,
      username: payload.username || payload.email.split('@')[0],
      phone: payload.phone,
      address: payload.address,
      password: payload.password,
      confirm_password: payload.password,
      customer_classifications: payload.classifications,
    });
    const user = mapBackendUserToSessionUser(res.data.user ?? res.data);
    const tokens: AuthTokens | undefined = res.data.access
      ? {
          accessToken: res.data.access,
          refreshToken: res.data.refresh,
          expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
        }
      : undefined;
    return { ok: true, user, tokens };
  } catch (err) {
    return { ok: false, error: (err as ApiError).message || 'Registration failed.' };
  }
}

export async function registerCustomerOwnerAccount(payload: CustomerRegistrationPayload) {
  return registerCustomerAccount(payload);
}

export async function registerAgentAccount(
  payload: AgentRegistrationPayload
): Promise<RegistrationApplicationRecord> {
  const res = await apiClient.post(API_ENDPOINTS.AUTH.REGISTER_AGENT, {
    first_name: payload.fullName.split(' ')[0] || payload.fullName,
    last_name: payload.fullName.split(' ').slice(1).join(' '),
    email: payload.email,
    username: payload.username || payload.email.split('@')[0],
    phone: payload.phone,
    address: payload.address,
    password: payload.password,
    confirm_password: payload.password,
    agent_category: payload.agentCategory,
    years_experience: payload.yearsExperience,
    service_locations: payload.serviceLocations,
    license_or_id_type: payload.identificationType,
    license_or_id_number: payload.identificationNumber,
    document_references: payload.documentNames ?? [],
  });
  return {
    referenceNumber: res.data?.reference_number || `AGT-${res.data?.user?.id ?? Date.now()}`,
    type: 'agent',
    applicantName: payload.fullName,
    email: payload.email,
    username: payload.username,
    status: 'pending',
    submittedAt: new Date().toISOString(),
    notes: 'Submitted for administrator verification.',
  };
}

export function registerCompanyAccount(_payload: CompanyRegistrationPayload): RegistrationApplicationRecord {
  throw new Error('Multi-company registration is disabled in this single-company platform.');
}

export async function requestPasswordReset(
  email: string
): Promise<{ ok: boolean; message: string; demoToken?: string }> {
  try {
    const res = await apiClient.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, { email });
    return { ok: true, message: res.data?.message || 'Password reset instructions sent.' };
  } catch (err) {
    return { ok: false, message: (err as ApiError).message || 'Unable to process password reset.' };
  }
}

export const requestPasswordResetDemo = requestPasswordReset;

export async function confirmPasswordReset(
  token: string,
  newPassword: string
): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await apiClient.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, {
      token,
      new_password: newPassword,
      confirm_password: newPassword,
    });
    return { ok: true, message: res.data?.message || 'Password updated successfully.' };
  } catch (err) {
    return { ok: false, message: (err as ApiError).message || 'Unable to reset password.' };
  }
}

export const completePasswordResetDemo = confirmPasswordReset;

export function getAllRegistrationApplications(): RegistrationApplicationRecord[] {
  return [];
}

export function lookupRegistrationApplication(_query: string): RegistrationApplicationRecord | null {
  return null;
}

export async function createInvitedEmployeeAccount(
  payload: EmployeeCreationPayload
): Promise<{ ok: boolean; error?: string; temporaryPassword?: string; user?: AuthSessionUser }> {
  const tempPassword = `Keystone!${Math.random().toString(36).slice(2, 8)}A1`;
  try {
    const res = await apiClient.post(API_ENDPOINTS.USERS, {
      first_name: payload.employeeName.split(' ')[0] || payload.employeeName,
      last_name: payload.employeeName.split(' ').slice(1).join(' '),
      email: payload.email,
      username: payload.email.split('@')[0],
      phone: payload.phone,
      password: tempPassword,
      user_category: payload.scope === 'platform' ? 'platform_employee' : 'company_employee',
      department_name: payload.department,
      designation: payload.designation,
      role_name: payload.role,
    });
    return { ok: true, temporaryPassword: tempPassword, user: mapBackendUserToSessionUser(res.data) };
  } catch (err) {
    return { ok: false, error: (err as ApiError).message || 'Unable to create employee account.' };
  }
}
