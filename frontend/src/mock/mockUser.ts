import type { CompanyInfo } from '@/types/company';
import type { UserProfile } from '@/types/user';

export const MOCK_USER: UserProfile = {
  id: 'usr-platform-owner-01',
  username: 'owner.super',
  firstName: 'Elena',
  lastName: 'Vance',
  fullName: 'Elena Vance',
  email: 'owner@keystone.demo',
  phone: '+1 (555) 234-8910',
  category: 'platform_owner',
  role: 'Platform Owner',
  subcategory: 'super_admin',
  organizationId: null,
  organizationName: 'Keystone Platform Governance',
  isActive: true,
};

export const MOCK_COMPANY: CompanyInfo = {
  id: 'comp-meridian',
  name: 'Meridian Urban Realty',
  slug: 'meridian-urban-realty',
  registrationNumber: 'RE-2026-88412',
  licenseStatus: 'active',
  planTier: 'enterprise',
  headquarters: 'Austin, TX',
};
