import { ROUTE_PATHS } from '@/routes/routePaths';
import type { RoleDefinition } from '@/types/auth';
import type { CustomerClassification, UserCategory } from '@/types/user';

export interface UserCategoryMeta {
  code: UserCategory;
  label: string;
  shortLabel: string;
  defaultPath: string;
  description: string;
  selfRegistrationAllowed: boolean;
  defaultRole: RoleDefinition;
}

export const USER_CATEGORIES: Record<UserCategory, UserCategoryMeta> = {
  platform_owner: {
    code: 'platform_owner',
    label: 'Platform Owner / Super Admin',
    shortLabel: 'Platform Owner',
    defaultPath: ROUTE_PATHS.PLATFORM_ADMIN,
    description: 'Full platform governance across all companies, platform staff, approvals, and 11 divisions.',
    selfRegistrationAllowed: false,
    defaultRole: {
      id: 'role-platform-owner',
      code: 'platform_owner',
      name: 'Platform Owner',
      subcategory: 'super_admin',
      description: 'Global platform authority',
      permissions: ['*'],
    },
  },
  platform_employee: {
    code: 'platform_employee',
    label: 'Platform Employee',
    shortLabel: 'Platform Staff',
    defaultPath: ROUTE_PATHS.PLATFORM_EMPLOYEE,
    description: 'Internal platform staff created by the Platform Owner for compliance, moderation, or support.',
    selfRegistrationAllowed: false,
    defaultRole: {
      id: 'role-platform-employee',
      code: 'platform_employee',
      name: 'Platform Employee',
      subcategory: 'platform_operations',
      description: 'Scoped platform responsibilities',
      permissions: ['platform:view'],
    },
  },
  company_admin: {
    code: 'company_admin',
    label: 'Registered Real Estate Company Admin',
    shortLabel: 'Company Admin',
    defaultPath: ROUTE_PATHS.COMPANY_ADMIN,
    description: 'Manages company organization, branches, employees, properties, finances, and operations.',
    selfRegistrationAllowed: true,
    defaultRole: {
      id: 'role-company-admin',
      code: 'company_admin',
      name: 'Company Administrator',
      subcategory: 'organization_admin',
      description: 'Full company-scoped access',
      permissions: ['company:*'],
    },
  },
  company_employee: {
    code: 'company_employee',
    label: 'Company Employee',
    shortLabel: 'Company Staff',
    defaultPath: ROUTE_PATHS.EMPLOYEE,
    description: 'Company staff created by a Company Admin with division and subsection permissions.',
    selfRegistrationAllowed: false,
    defaultRole: {
      id: 'role-company-employee',
      code: 'company_employee',
      name: 'Company Employee',
      subcategory: 'department_staff',
      description: 'Assigned division access only',
      permissions: [],
    },
  },
  independent_agent: {
    code: 'independent_agent',
    label: 'Independent Agent / Broker',
    shortLabel: 'Agent / Broker',
    defaultPath: ROUTE_PATHS.AGENT,
    description: 'Authorized independent agents and brokers managing shared/assigned listings and deals.',
    selfRegistrationAllowed: true,
    defaultRole: {
      id: 'role-independent-agent',
      code: 'independent_agent',
      name: 'Independent Agent / Broker',
      subcategory: 'independent_agent',
      description: 'Assigned brokerage records access',
      permissions: ['properties:view', 'customers:view'],
    },
  },
  customer_owner: {
    code: 'customer_owner',
    label: 'Customer / Property Owner',
    shortLabel: 'Customer / Owner',
    defaultPath: ROUTE_PATHS.CUSTOMER,
    description: 'Buyers, sellers, tenants, landlords, and property owners using one unified account.',
    selfRegistrationAllowed: true,
    defaultRole: {
      id: 'role-customer-owner',
      code: 'customer_owner',
      name: 'Customer / Property Owner',
      subcategory: 'client_account',
      description: 'Self-service property & enquiry portal',
      permissions: ['marketplace:view', 'properties:view'],
    },
  },
};

export const USER_CATEGORY_LIST: UserCategoryMeta[] = Object.values(USER_CATEGORIES);

export const CUSTOMER_CLASSIFICATION_OPTIONS: {
  value: CustomerClassification;
  label: string;
  description: string;
}[] = [
  { value: 'buyer', label: 'Buyer', description: 'Looking to purchase residential, commercial, or land properties' },
  { value: 'seller', label: 'Seller', description: 'Listing owned properties for sale on the marketplace' },
  { value: 'tenant', label: 'Tenant', description: 'Searching for residential or commercial rentals and leases' },
  { value: 'landlord', label: 'Landlord', description: 'Managing rental properties and tenant leases' },
  { value: 'property_owner', label: 'Property Owner', description: 'Asset owner tracking listed properties and developments' },
];
