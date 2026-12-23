import type { ListingPurpose, PropertyAvailabilityStatus, PropertyCategory } from './property';
import type { CustomerClassification } from './user';

// ============================================================================
// DIVISION 01 — PROPERTY MARKETPLACE & LISTINGS
// ============================================================================

export type ListingReviewStatus = 'pending' | 'approved' | 'rejected' | 'returned';
export type PromotionStatus = 'none' | 'active' | 'scheduled' | 'expired';

export interface ListingHistoryEntry {
  date: string;
  action: string;
  actor: string;
}

export interface ManagedListing {
  id: string;
  title: string;
  category: PropertyCategory;
  subcategory: string;
  purpose: ListingPurpose;
  price: number;
  priceUnit: 'total' | 'month' | 'year';
  location: string;
  area: number;
  areaUnit: 'sq ft' | 'acres';
  bedrooms?: number;
  bathrooms?: number;
  amenities: string[];
  availabilityStatus: PropertyAvailabilityStatus;
  approvalStatus: ListingReviewStatus;
  reviewComment?: string;
  reviewerName?: string;
  reviewDate?: string;
  listingSourceType: 'company' | 'agent' | 'owner';
  listingSourceName: string;
  companyId: string | null;
  agentId: string | null;
  ownerName: string;
  featured: boolean;
  promoted: boolean;
  promotionStatus: PromotionStatus;
  promotionDuration?: string;
  views: number;
  enquiriesCount: number;
  visitsCount: number;
  favouritesCount: number;
  createdAt: string;
  archived?: boolean;
  history: ListingHistoryEntry[];
}

export interface ClassificationItem {
  id: string;
  category: PropertyCategory;
  subcategories: string[];
  propertyTypes: string[];
  features: string[];
  amenities: string[];
}

export interface MarketplaceEnquiry {
  id: string;
  propertyId: string;
  propertyTitle: string;
  listingSourceName: string;
  companyId: string | null;
  agentId: string | null;
  enquirerName: string;
  email: string;
  phone: string;
  source: 'Public Marketplace' | 'Company Website' | 'Agent Referral' | 'Marketing Campaign' | 'Direct Contact';
  status: 'new' | 'contacted' | 'converted_to_lead' | 'closed';
  message: string;
  createdAt: string;
  linkedLeadId?: string;
}

export interface SiteVisitRecord {
  id: string;
  propertyId: string;
  propertyTitle: string;
  listingSourceName: string;
  companyId: string | null;
  agentId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  assignedTo: string;
  requestedDate: string;
  confirmedDate?: string;
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  feedback?: string;
  createdAt: string;
}

// ============================================================================
// DIVISION 02 — PROPERTY & ASSET MANAGEMENT
// ============================================================================

export type AssetOwnershipType =
  | 'company_owned'
  | 'company_managed'
  | 'company_listed'
  | 'external_owner';

export type AssetStatus =
  | 'available'
  | 'listed_for_sale'
  | 'listed_for_rent'
  | 'leased'
  | 'under_maintenance'
  | 'under_development'
  | 'sold'
  | 'transferred';

export interface AssetDocument {
  id: string;
  name: string;
  category: 'ownership' | 'purchase' | 'property_record' | 'supporting';
  uploadedAt: string;
  status: 'uploaded_unverified' | 'pending_review' | 'archived';
}

export interface AssetValuationEntry {
  date: string;
  value: number;
  note: string;
}

export interface AssetRecord {
  id: string;
  linkedPropertyId?: string;
  companyId: string;
  title: string;
  category: PropertyCategory;
  location: string;
  ownershipType: AssetOwnershipType;
  ownerName: string;
  status: AssetStatus;
  acquisitionDate: string;
  acquisitionCost: number;
  previousOwner: string;
  acquisitionStatus: 'completed_verified' | 'pending_division_06';
  currentValuation: number;
  previousValuation: number;
  valuationDate: string;
  valuationHistory: AssetValuationEntry[];
  documents: AssetDocument[];
  statusHistory: { date: string; status: AssetStatus; note: string }[];
}

export interface AssetMaintenanceRecord {
  id: string;
  assetId: string;
  assetTitle: string;
  companyId: string;
  title: string;
  provider: string;
  category: string;
  cost: number;
  date: string;
  status: 'open' | 'in_progress' | 'completed';
  notes: string;
}

// ============================================================================
// DIVISION 03 — CRM, SALES & CUSTOMER MANAGEMENT
// ============================================================================

export type LeadStatus =
  | 'new'
  | 'contacted'
  | 'qualified'
  | 'unqualified'
  | 'in_progress'
  | 'converted'
  | 'lost';

export type SalesPipelineStage =
  | 'new_enquiry'
  | 'initial_contact'
  | 'requirement_analysis'
  | 'property_recommendation'
  | 'site_visit'
  | 'negotiation'
  | 'booking'
  | 'closed_won'
  | 'closed_lost';

export interface CrmCustomer {
  id: string;
  companyId: string;
  name: string;
  email: string;
  phone: string;
  classifications: CustomerClassification[];
  preferences: string;
  assignedEmployee: string;
  status: 'active' | 'inactive' | 'vip';
  createdAt: string;
  notes: string[];
}

export interface CrmLead {
  id: string;
  companyId: string;
  customerId?: string;
  name: string;
  email: string;
  phone: string;
  source: string;
  interestedPropertyId?: string;
  interestedPropertyTitle: string;
  assignedEmployee: string;
  priority: 'high' | 'medium' | 'low';
  status: LeadStatus;
  pipelineStage: SalesPipelineStage;
  estimatedValue: number;
  createdAt: string;
  history: string[];
}

export interface CrmFollowUp {
  id: string;
  companyId: string;
  leadId?: string;
  customerName: string;
  assignedEmployee: string;
  dueDate: string;
  status: 'scheduled' | 'completed' | 'overdue';
  notes: string;
}

export interface CrmSaleRecord {
  id: string;
  companyId: string;
  propertyId: string;
  propertyTitle: string;
  customerName: string;
  salesEmployee: string;
  transactionRef: string;
  salesValue: number;
  salesDate: string;
  status: 'crm_confirmed_pending_div06' | 'sent_to_division_06' | 'cancelled';
}

export interface CrmSupportTicket {
  id: string;
  companyId: string;
  customerName: string;
  type: 'request' | 'complaint' | 'support';
  subject: string;
  assignedEmployee: string;
  status: 'open' | 'in_progress' | 'resolved';
  createdAt: string;
  resolutionNote?: string;
}

// ============================================================================
// DIVISION 04 — RENTAL, LEASE & TENANT MANAGEMENT
// ============================================================================

export interface RentalPropertyRecord {
  id: string;
  linkedAssetId?: string;
  linkedPropertyId?: string;
  companyId: string;
  title: string;
  location: string;
  landlordId: string;
  landlordName: string;
  monthlyRent: number;
  occupancyStatus: 'occupied' | 'vacant' | 'under_maintenance';
  documentName?: string;
}

export interface LandlordRecord {
  id: string;
  companyId: string;
  name: string;
  email: string;
  phone: string;
  bankAccountRef: string;
  status: 'active' | 'inactive';
}

export interface TenantRecord {
  id: string;
  companyId: string;
  name: string;
  email: string;
  phone: string;
  rentalPropertyId: string;
  propertyTitle: string;
  moveInDate: string;
  moveOutDate?: string;
  status: 'active' | 'notice_given' | 'moved_out';
  documentName?: string;
}

export interface LeaseAgreement {
  id: string;
  companyId: string;
  rentalPropertyId: string;
  propertyTitle: string;
  landlordId: string;
  landlordName: string;
  tenantId: string;
  tenantName: string;
  startDate: string;
  endDate: string;
  monthlyRent: number;
  securityDeposit: number;
  escalationPercent: number;
  renewalTerms: string;
  status: 'active' | 'expiring_soon' | 'renewal_requested' | 'renewed' | 'expired';
  documentName?: string;
}

export interface RentPaymentRecord {
  id: string;
  companyId: string;
  agreementId: string;
  tenantName: string;
  propertyTitle: string;
  dueMonth: string;
  dueDate: string;
  expectedAmount: number;
  paidAmount: number;
  lateFee: number;
  status: 'paid' | 'pending' | 'overdue' | 'partial';
  method?: string;
  reference?: string;
  paidDate?: string;
}

export interface SecurityDepositRecord {
  id: string;
  companyId: string;
  agreementId: string;
  tenantName: string;
  propertyTitle: string;
  amount: number;
  status: 'held_refundable' | 'partially_deducted' | 'refunded';
  deductionAmount: number;
  refundAmount: number;
  notes: string;
}

export interface RentalMaintenanceRecord {
  id: string;
  companyId: string;
  rentalPropertyId: string;
  propertyTitle: string;
  tenantName: string;
  category: string;
  description: string;
  provider: string;
  estimatedCost: number;
  actualCost: number;
  status: 'open' | 'in_progress' | 'completed';
  createdAt: string;
}

export interface LandlordSettlementRecord {
  id: string;
  companyId: string;
  landlordId: string;
  landlordName: string;
  period: string;
  grossRentCollected: number;
  managementFee: number;
  maintenanceDeduction: number;
  utilityCharges: number;
  netPayout: number;
  status: 'pending_div07_sync' | 'settled';
  settlementDate?: string;
}
