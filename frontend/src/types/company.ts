export interface CompanyInfo {
  id: string;
  name: string;
  slug: string;
  registrationNumber?: string;
  licenseStatus: 'active' | 'pending' | 'suspended';
  planTier: 'starter' | 'professional' | 'enterprise';
  headquarters?: string;
  logoUrl?: string;
}
