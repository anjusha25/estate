// ============================================================================
// DIVISION 09 — MARKETING, ADVERTISING & SERVICE MARKETPLACE
// ============================================================================

export interface MarketingCampaign {
  id: string;
  companyId: string;
  name: string;
  targetType: 'property' | 'project' | 'company' | 'service';
  targetTitle: string;
  objective: string;
  targetAudience: string;
  budget: number;
  spent: number;
  startDate: string;
  endDate: string;
  impressions: number;
  leadsGenerated: number;
  conversions: number;
  status: 'draft' | 'active' | 'paused' | 'completed';
}

export interface MarketingCreative {
  id: string;
  companyId: string;
  title: string;
  contentType: 'property_description' | 'banner' | 'promotional_copy' | 'video_reel' | 'brochure';
  campaignName: string;
  propertyTitle?: string;
  scheduledDate?: string;
  status: 'draft' | 'review' | 'approved' | 'published';
}

export interface MarketingLeadRecord {
  id: string;
  companyId: string;
  campaignId: string;
  campaignName: string;
  source: string;
  customerName: string;
  email: string;
  phone: string;
  interestedPropertyTitle: string;
  status: 'new' | 'contacted' | 'synced_to_crm';
  linkedCrmLeadId?: string;
  createdAt: string;
}

export interface MarketingExpenseRecord {
  id: string;
  companyId: string;
  campaignName: string;
  department: string;
  vendor: string;
  estimatedAmount: number;
  actualAmount: number;
  date: string;
  status: 'pending' | 'paid';
  syncedToDiv07: boolean;
}

export type MarketingServiceCategory =
  | 'photography_videography'
  | 'property_promotion'
  | 'graphic_design'
  | 'digital_marketing'
  | 'advertising'
  | 'content_creation'
  | 'branding';

export interface MarketingServiceRequest {
  id: string;
  companyId: string;
  serviceTitle: string;
  category: MarketingServiceCategory;
  providerName: string;
  providerEmail: string;
  estimatedCost: number;
  requestedDate: string;
  status: 'requested' | 'approved' | 'in_progress' | 'completed';
}

// ============================================================================
// DIVISION 11 — ADMINISTRATION & HR MANAGEMENT
// ============================================================================

export interface PlatformSettingsState {
  platformName: string;
  tagline: string;
  supportEmail: string;
  requireCompanyApproval: boolean;
  requireAgentVerification: boolean;
  maintenanceMode: boolean;
}

export interface ManagedCompanyAccount {
  id: string;
  name: string;
  registrationNumber: string;
  email: string;
  city: string;
  planId: string;
  planName: string;
  subscriptionStatus: 'active' | 'expiring_soon' | 'suspended';
  subscriptionRenewalDate: string;
  verificationStatus: 'active' | 'pending' | 'rejected' | 'suspended' | 'info_requested';
  submittedDocs: string[];
  reviewNotes?: string;
}

export interface SubscriptionPlanRecord {
  id: string;
  name: string;
  monthlyPrice: number;
  durationMonths: number;
  maxListings: number;
  maxEmployees: number;
  features: string[];
  activeCompaniesCount: number;
}

export interface PlatformEmployeeRecord {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  role: string;
  status: 'active' | 'suspended';
}

export interface CompanyBranchRecord {
  id: string;
  companyId: string;
  name: string;
  city: string;
  address: string;
  phone: string;
  managerName: string;
  employeesCount: number;
}

export interface CompanyDepartmentRecord {
  id: string;
  companyId: string;
  name: string;
  headName: string;
  employeesCount: number;
  description: string;
}

export interface CompanyPolicyDocument {
  id: string;
  companyId: string;
  title: string;
  category: 'policy' | 'license' | 'guideline';
  fileName: string;
  updatedAt: string;
  status: 'active' | 'draft';
}

export interface HrEmployeeRecord {
  id: string;
  companyId: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  branchName: string;
  department: string;
  designation: string;
  joiningDate: string;
  baseSalary: number;
  status: 'active' | 'on_leave' | 'inactive';
  agreementStatus: 'active' | 'renewal_due';
  agreementValidUntil: string;
  lastPerformanceRating: string;
  documentName: string;
}

export interface AttendanceRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  date: string;
  status: 'present' | 'absent' | 'leave' | 'half_day';
  notes?: string;
}

export interface LeaveRequestRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  leaveType: 'Annual' | 'Sick' | 'Personal';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface PayrollRecord {
  id: string;
  companyId: string;
  employeeId: string;
  employeeName: string;
  department: string;
  month: string;
  baseSalary: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: 'draft' | 'processed_paid';
  syncedToDiv07: boolean;
}
