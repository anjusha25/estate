import type { DivisionId } from './division';
import type { CustomerClassification, UserCategory } from './user';

export type AccountStatus = 'pending' | 'active' | 'rejected' | 'suspended' | 'disabled';

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete' | 'approve' | 'export';

export type RecordScope = 'all' | 'organization' | 'assigned' | 'own';

export type PermissionCode = string;

export interface PermissionRule {
  division: DivisionId | 'platform' | 'marketplace';
  subsection?: string;
  actions: PermissionAction[];
  scope: RecordScope;
}

export interface RoleDefinition {
  id: string;
  code: UserCategory;
  name: string;
  subcategory: string;
  description: string;
  permissions: PermissionCode[];
}

export interface AuthTokens {
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: string | null;
}

export interface AuthSessionUser {
  userId: string;
  username: string;
  userName: string;
  email: string;
  phone?: string;
  userCategory: UserCategory;
  role: string;
  subcategory: string;
  department?: string;
  designation?: string;
  organizationId: string | null;
  organizationName: string | null;
  assignedDivisions: DivisionId[];
  assignedSubsections: string[];
  permissions: PermissionRule[];
  permissionCodes: PermissionCode[];
  accountStatus: AccountStatus;
  statusReason?: string;
  referenceNumber?: string;
  customerClassifications?: CustomerClassification[];
}

export interface AuthState {
  isAuthenticated: boolean;
  isInitialized: boolean;
  status: 'idle' | 'loading' | 'authenticated' | 'unauthenticated' | 'error';
  rememberMe: boolean;
  userId: string | null;
  username: string | null;
  userName: string | null;
  email: string | null;
  userCategory: UserCategory | null;
  role: string | null;
  subcategory: string | null;
  department: string | null;
  designation: string | null;
  organizationId: string | null;
  organizationName: string | null;
  assignedDivisions: DivisionId[];
  assignedSubsections: string[];
  permissions: PermissionRule[];
  permissionCodes: PermissionCode[];
  accountStatus: AccountStatus | null;
  customerClassifications: CustomerClassification[];
  tokens: AuthTokens;
  error: string | null;
}

export interface RegistrationApplicationRecord {
  referenceNumber: string;
  type: 'company' | 'agent' | 'customer';
  applicantName: string;
  organizationName?: string;
  email: string;
  username: string;
  status: AccountStatus;
  submittedAt: string;
  notes: string;
}

export interface CompanyRegistrationPayload {
  companyName: string;
  registrationNumber: string;
  companyType: string;
  email: string;
  phone: string;
  officeAddress: string;
  state: string;
  district: string;
  website?: string;
  logoFileName?: string;
  representativeName: string;
  representativeTitle: string;
  representativeEmail: string;
  representativePhone: string;
  username: string;
  password: string;
  documentNames: string[];
}

export interface AgentRegistrationPayload {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  yearsExperience: number;
  serviceLocations: string[];
  agentCategory: 'independent_agent' | 'licensed_broker';
  identificationType: string;
  identificationNumber: string;
  documentNames: string[];
  profileImageName?: string;
  username: string;
  password: string;
}

export interface CustomerRegistrationPayload {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  classifications: CustomerClassification[];
  username: string;
  password: string;
}

export interface EmployeeCreationPayload {
  scope: 'platform' | 'company';
  employeeName: string;
  employeeId: string;
  email: string;
  phone: string;
  department: string;
  designation: string;
  role: string;
  responsibilities?: string;
  assignedDivision?: DivisionId;
  assignedSubsection?: string;
  actions: PermissionAction[];
  accountStatus: AccountStatus;
  organizationId: string | null;
  organizationName: string | null;
}
