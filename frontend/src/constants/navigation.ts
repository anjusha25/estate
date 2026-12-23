import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { ROUTE_PATHS } from '@/routes/routePaths';
import type { NavItem } from '@/types/navigation';

export const PUBLIC_NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', path: ROUTE_PATHS.HOME },
  { id: 'marketplace', label: 'Marketplace', path: ROUTE_PATHS.MARKETPLACE },
  { id: 'agents', label: 'Agents', path: ROUTE_PATHS.AGENTS },
  { id: 'about', label: 'About', path: ROUTE_PATHS.ABOUT },
  { id: 'contact', label: 'Contact', path: ROUTE_PATHS.CONTACT },
];

export const WORKSPACE_NAV_ITEMS: NavItem[] = [
  {
    id: 'workspace-platform-owner',
    label: 'Platform Owner',
    path: ROUTE_PATHS.PLATFORM_ADMIN,
    iconName: 'ShieldCheck',
    allowedCategories: ['platform_owner'],
  },
  {
    id: 'workspace-platform-employee',
    label: 'Platform Staff',
    path: ROUTE_PATHS.PLATFORM_EMPLOYEE,
    iconName: 'UserCheck',
    allowedCategories: ['platform_owner', 'platform_employee'],
  },
  {
    id: 'workspace-company-admin',
    label: 'Company Admin',
    path: ROUTE_PATHS.COMPANY_ADMIN,
    iconName: 'Building',
    allowedCategories: ['company_admin'],
  },
  {
    id: 'workspace-company-employee',
    label: 'Employee Workspace',
    path: ROUTE_PATHS.EMPLOYEE,
    iconName: 'UserCog',
    allowedCategories: ['company_admin', 'company_employee'],
  },
  {
    id: 'workspace-agent',
    label: 'Agent & Broker Portal',
    path: ROUTE_PATHS.AGENT,
    iconName: 'BriefcaseBusiness',
    allowedCategories: ['independent_agent'],
  },
  {
    id: 'workspace-customer',
    label: 'Customer & Owner Portal',
    path: ROUTE_PATHS.CUSTOMER,
    iconName: 'User',
    allowedCategories: ['customer_owner'],
  },
];

export const DIVISION_NAV_ITEMS: NavItem[] = BUSINESS_DIVISIONS.map((division) => ({
  id: `division-${division.id}`,
  label: division.shortName,
  path: division.path,
  iconName: division.iconName,
  allowedCategories: division.allowedCategories,
}));
