export type UserCategory =
  | 'platform_owner'
  | 'platform_employee'
  | 'company_admin'
  | 'company_employee'
  | 'independent_agent'
  | 'customer_owner';

export type CustomerClassification =
  | 'buyer'
  | 'seller'
  | 'tenant'
  | 'landlord'
  | 'property_owner';

export interface UserProfile {
  id: string;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  category: UserCategory;
  role: string;
  subcategory: string;
  department?: string;
  designation?: string;
  organizationId: string | null;
  organizationName: string | null;
  customerClassifications?: CustomerClassification[];
  isActive: boolean;
}
