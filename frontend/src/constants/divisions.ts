import { ROUTE_PATHS } from '@/routes/routePaths';
import type { DivisionId, DivisionMeta } from '@/types/division';

export const BUSINESS_DIVISIONS: DivisionMeta[] = [
  {
    id: 'properties',
    order: 1,
    name: 'Property Marketplace & Listings',
    shortName: 'Marketplace & Listings',
    slug: 'properties',
    path: ROUTE_PATHS.DIVISIONS.PROPERTIES,
    description: 'Manage property listings, verification, approvals, rejections, pricing, and publication status in one place.',
    iconName: 'Home',
    allowedCategories: [
      'platform_owner',
      'platform_employee',
      'company_admin',
      'company_employee',
      'independent_agent',
      'customer_owner',
    ],
    subsections: [
      { id: 'active_listings', label: 'Manage Property Listings' },
      { id: 'rental_units', label: 'Rental Units' },
      { id: 'assigned_listings', label: 'Assigned Listings' },
    ],
    apiEndpoint: '/marketplace/',
  },
  {
    id: 'companies',
    order: 2,
    name: 'Property & Asset Management',
    shortName: 'Property Portfolio',
    slug: 'companies',
    path: ROUTE_PATHS.DIVISIONS.COMPANIES,
    description: 'One unified Property Portfolio managing company-owned assets, ownership & acquisition, valuations, documents, maintenance, expenses, and portfolio reports.',
    iconName: 'Building2',
    allowedCategories: ['platform_employee', 'company_admin', 'company_employee'],
    subsections: [
      { id: 'property_portfolio', label: 'Property Portfolio' },
    ],
    apiEndpoint: '/assets/',
  },
  {
    id: 'customers',
    order: 3,
    name: 'CRM & Customer Management',
    shortName: 'CRM & Customers',
    slug: 'customers',
    path: ROUTE_PATHS.DIVISIONS.CUSTOMERS,
    description: 'Simple enquiry-based customer management: Enquiry Management (including Sales Support) → Review → Approval → Customer Management.',
    iconName: 'UserCheck',
    allowedCategories: [
      'platform_employee',
      'company_admin',
      'company_employee',
      'independent_agent',
    ],
    subsections: [
      { id: 'enquiries', label: 'Enquiry Management' },
      { id: 'customers', label: 'Customer Management' },
    ],
    apiEndpoint: '/crm/',
  },
  {
    id: 'rentals',
    order: 4,
    name: 'Rental & Lease Management',
    shortName: 'Rentals',
    slug: 'rentals',
    path: ROUTE_PATHS.DIVISIONS.RENTALS,
    description: 'Simple rental status management: Available Properties → Move to Occupied → Occupied Properties.',
    iconName: 'KeyRound',
    allowedCategories: [
      'company_admin',
      'company_employee',
      'independent_agent',
      'customer_owner',
    ],
    subsections: [
      { id: 'available', label: 'Available Properties' },
      { id: 'occupied', label: 'Occupied Properties' },
    ],
    apiEndpoint: '/rentals/',
  },
  {
    id: 'finance',
    order: 5,
    name: 'Finance, Accounting & Investment',
    shortName: 'Finance',
    slug: 'finance',
    path: ROUTE_PATHS.DIVISIONS.FINANCE,
    description: 'Centralized company finance overview: Finance Dashboard, Company Income, and Company Expenses & Payments in INR (₹).',
    iconName: 'Landmark',
    allowedCategories: [
      'company_admin',
      'company_employee',
    ],
    subsections: [
      { id: 'dashboard', label: 'Finance Dashboard' },
      { id: 'income', label: 'Company Income' },
      { id: 'expenses', label: 'Company Expenses & Payments' },
    ],
    apiEndpoint: '/finance/',
  },
  {
    id: 'marketing',
    order: 6,
    name: 'Marketing, Advertising & Service Marketplace',
    shortName: 'Marketing & Ads',
    slug: 'marketing',
    path: ROUTE_PATHS.DIVISIONS.MARKETING,
    description: 'Simple two-section marketing management: Campaigns & Advertisements (synced to Finance) and Enquiries (synced to CRM).',
    iconName: 'Megaphone',
    allowedCategories: ['company_admin', 'company_employee', 'independent_agent'],
    subsections: [
      { id: 'campaigns', label: 'Campaigns & Advertisements' },
      { id: 'enquiries', label: 'Enquiries' },
    ],
    apiEndpoint: '/marketing/',
  },
  {
    id: 'operations',
    order: 7,
    name: 'Administration',
    shortName: 'Employee Management',
    slug: 'operations',
    path: ROUTE_PATHS.DIVISIONS.OPERATIONS,
    description: 'Manage company employees, designations, departments, joining dates, status, and monthly salary information in INR (₹).',
    iconName: 'Users',
    allowedCategories: ['platform_employee', 'company_admin', 'company_employee'],
    subsections: [
      { id: 'employees', label: 'Employee Management' },
    ],
    apiEndpoint: '/administration/',
  },
];

export const DIVISION_MAP: Record<DivisionId, DivisionMeta> = BUSINESS_DIVISIONS.reduce(
  (acc, division) => {
    acc[division.id] = division;
    return acc;
  },
  {} as Record<DivisionId, DivisionMeta>
);
