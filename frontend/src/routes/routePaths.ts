export const ROUTE_PATHS = {
  // Public Website & Marketplace (Phase 2)
  HOME: '/',
  MARKETPLACE: '/marketplace',
  PROPERTY_DETAILS: '/properties/:propertyId',
  propertyDetails: (propertyId: string) => `/properties/${propertyId}`,
  COMPANIES: '/companies',
  COMPANY_PROFILE: '/companies/:companyId',
  companyProfile: (companyId: string) => `/companies/${companyId}`,
  AGENTS: '/agents',
  AGENT_PROFILE: '/agents/:agentId',
  agentProfile: (agentId: string) => `/agents/${agentId}`,
  FAVOURITES: '/favourites',
  ABOUT: '/about',
  CONTACT: '/contact',
  DESIGN_SYSTEM: '/design-system',

  // Authentication & Registration (Phase 3)
  AUTH: {
    ROOT: '/auth',
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    REGISTER_COMPANY: '/auth/register/company',
    REGISTER_AGENT: '/auth/register/agent',
    REGISTER_CUSTOMER: '/auth/register/customer',
    REGISTRATION_STATUS: '/auth/registration-status',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
  },

  UNAUTHORIZED: '/unauthorized',

  // Internal Workspaces by 6 Main User Categories (Phase 4)
  PLATFORM_ADMIN: '/platform-admin',
  PLATFORM_EMPLOYEE: '/platform-employee',
  COMPANY_ADMIN: '/company-admin',
  EMPLOYEE: '/employee',
  AGENT: '/agent',
  CUSTOMER: '/customer',
  OWNER: '/customer',

  // Dashboard Shared Utility Routes (Phase 4)
  DASHBOARD: '/dashboard',
  DASHBOARD_PROFILE: '/dashboard/profile',
  DASHBOARD_SETTINGS: '/dashboard/settings',
  DASHBOARD_PERMISSIONS: '/dashboard/permissions',

  // 7 Business Divisions (former Div 05 Construction, Div 06 Transactions, Div 08 Agents & Div 10 Analytics removed)
  DIVISIONS: {
    ROOT: '/divisions',
    PROPERTIES: '/divisions/properties',
    COMPANIES: '/divisions/companies',
    CUSTOMERS: '/divisions/customers',
    RENTALS: '/divisions/rentals',
    FINANCE: '/divisions/finance',
    MARKETING: '/divisions/marketing',
    OPERATIONS: '/divisions/operations',
  },

  NOT_FOUND: '*',
} as const;
