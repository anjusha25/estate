export interface CompanyBranch {
  id: string;
  name: string;
  city: string;
  address: string;
  phone: string;
}

export interface PublicCompany {
  id: string;
  slug: string;
  name: string;
  logoInitials: string;
  accentColor: string;
  description: string;
  location: string;
  headquarters: string;
  email: string;
  phone: string;
  website: string;
  establishedYear: number;
  specialties: string[];
  verificationStatus: 'verified' | 'pending';
  isPublicApproved: boolean;
  branches: CompanyBranch[];
}

export interface PublicAgent {
  id: string;
  slug: string;
  name: string;
  avatarUrl: string;
  title: string;
  bio: string;
  email: string;
  phone: string;
  licenseNumber: string;
  yearsExperience: number;
  serviceAreas: string[];
  specialties: string[];
  associatedCompanyIds: string[];
  verificationStatus: 'verified' | 'pending';
  isPublicApproved: boolean;
}

export interface LocalMockInteraction {
  id: string;
  type: 'property_enquiry' | 'visit_request' | 'company_enquiry' | 'agent_enquiry' | 'general_contact';
  targetId?: string;
  targetName: string;
  sourceLabel?: string;
  senderName: string;
  senderEmail: string;
  createdAt: string;
  summary: string;
}
