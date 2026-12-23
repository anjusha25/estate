// ============================================================================
// DIVISION 05 — PROJECT, CONSTRUCTION & DEVELOPMENT MANAGEMENT
// ============================================================================

export interface ConstructionProject {
  id: string;
  companyId: string;
  name: string;
  location: string;
  type: 'residential' | 'commercial' | 'mixed_use';
  developer: string;
  budget: number;
  spent: number;
  startDate: string;
  expectedCompletion: string;
  progressPercent: number;
  status: 'planning' | 'in_progress' | 'delayed' | 'completed' | 'handover';
  delayReason?: string;
}

export interface LandAcquisitionRecord {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  location: string;
  areaAcres: number;
  previousOwner: string;
  purchaseCost: number;
  documentName: string;
  status: 'negotiating' | 'pending_verification' | 'acquired';
}

export interface ProjectPermitApproval {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  permitType: string;
  authority: string;
  submittedDate: string;
  status: 'pending' | 'approved' | 'rejected';
  notes: string;
}

export interface ConstructionMilestone {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  stage: string;
  targetDate: string;
  completionPercent: number;
  status: 'planned' | 'in_progress' | 'completed' | 'delayed';
  delayNote?: string;
}

export interface ContractorRecord {
  id: string;
  companyId: string;
  name: string;
  specialty: string;
  contactName: string;
  phone: string;
  assignedProjectName: string;
  workersCount: number;
  agreementValue: number;
  status: 'active' | 'completed' | 'on_hold';
}

export interface MaterialProcurementRecord {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  material: string;
  supplier: string;
  poNumber: string;
  quantity: string;
  cost: number;
  deliveryStatus: 'ordered' | 'in_transit' | 'delivered';
  orderDate: string;
}

export interface ProjectCostRecord {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  category: 'contractor_payment' | 'materials' | 'permits' | 'equipment';
  vendor: string;
  amount: number;
  date: string;
  status: 'pending_bill' | 'paid';
  syncedToDiv07: boolean;
}

export interface ProjectUnitInventory {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  unitNumber: string;
  unitType: 'apartment' | 'villa' | 'commercial_suite';
  floor: string;
  areaSqFt: number;
  price: number;
  status: 'available' | 'reserved' | 'booked' | 'sold';
  publishedToDiv01: boolean;
}

export interface ProjectHandoverRecord {
  id: string;
  companyId: string;
  projectId: string;
  projectName: string;
  unitNumber: string;
  buyerName: string;
  handoverDate: string;
  warrantyUntil: string;
  status: 'scheduled' | 'handed_over';
  maintenanceOwner: string;
}

// ============================================================================
// DIVISION 06 — BOOKING, TRANSACTIONS & DOCUMENTATION
// ============================================================================

export interface PropertyBooking {
  id: string;
  companyId: string;
  propertyId: string;
  propertyTitle: string;
  customerId?: string;
  customerName: string;
  agentName: string;
  bookingAmount: number;
  bookingDate: string;
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed';
}

export interface SalesTransaction {
  id: string;
  companyId: string;
  propertyId: string;
  propertyTitle: string;
  customerName: string;
  agentName: string;
  crmLeadId?: string;
  agreedPrice: number;
  paidAmount: number;
  paymentStatus: 'pending' | 'partial' | 'paid';
  stage: 'agreement' | 'installments' | 'transfer' | 'completed';
  date: string;
}

export interface PropertyPurchaseRecord {
  id: string;
  companyId: string;
  linkedAssetId?: string;
  propertyTitle: string;
  location: string;
  buyerName: string;
  sellerName: string;
  purchaseAmount: number;
  purchaseDate: string;
  status: 'pending_verification' | 'verified_completed';
  syncedToDiv02: boolean;
}

export interface TransactionPayment {
  id: string;
  companyId: string;
  transactionRef: string;
  customerName: string;
  propertyTitle: string;
  installmentLabel: string;
  dueDate: string;
  amount: number;
  status: 'paid' | 'pending' | 'partial' | 'overdue';
  method?: string;
  paidDate?: string;
  syncedToDiv07: boolean;
}

export interface TransactionDocument {
  id: string;
  companyId: string;
  transactionRef: string;
  title: string;
  docType: 'booking_agreement' | 'sale_agreement' | 'purchase_agreement' | 'transfer_deed';
  fileName: string;
  uploadedAt: string;
  reviewStatus: 'uploaded_unverified' | 'under_review' | 'reviewed_not_legal_clearance';
}

export interface CustomerKycRecord {
  id: string;
  companyId: string;
  customerName: string;
  email: string;
  idType: string;
  maskedIdNumber: string;
  documentName: string;
  status: 'pending' | 'submitted' | 'verified' | 'rejected';
  updatedAt: string;
}

export interface OwnershipTransferRecord {
  id: string;
  companyId: string;
  transactionRef: string;
  propertyTitle: string;
  previousOwner: string;
  newOwner: string;
  documentName: string;
  status: 'requested' | 'in_progress' | 'completed';
  updatedAt: string;
}

export interface CancellationRefundRecord {
  id: string;
  companyId: string;
  transactionRef: string;
  customerName: string;
  propertyTitle: string;
  reason: string;
  refundAmount: number;
  status: 'requested' | 'approved' | 'refunded';
  syncedToDiv07: boolean;
}

// ============================================================================
// DIVISION 07 — FINANCE, ACCOUNTING & INVESTMENT MANAGEMENT
// ============================================================================

export type AccountingSourceDivision =
  | 'div04'
  | 'div05'
  | 'div06'
  | 'div07'
  | 'div08'
  | 'div09'
  | 'div11';

export type LedgerEntryType =
  | 'income'
  | 'expense'
  | 'liability_deposit'
  | 'landlord_fund'
  | 'loan'
  | 'refund';

export interface FinanceLedgerEntry {
  id: string;
  companyId: string;
  sourceDivision: AccountingSourceDivision;
  sourceRecordId: string;
  date: string;
  description: string;
  category: string;
  department: string;
  entryType: LedgerEntryType;
  debitAccount: string;
  creditAccount: string;
  amount: number;
  status: 'settled' | 'pending' | 'overdue';
  paymentMethod?: string;
  reference: string;
}

export interface BudgetRecord {
  id: string;
  companyId: string;
  name: string;
  scope: 'department' | 'project';
  period: 'monthly' | 'annual';
  plannedAmount: number;
  actualAmount: number;
}

export interface BankAccountRecord {
  id: string;
  companyId: string;
  accountName: string;
  bankName: string;
  accountType: 'operating' | 'escrow_trust' | 'petty_cash';
  maskedNumber: string;
  balance: number;
}

export interface ReceivablePayableRecord {
  id: string;
  companyId: string;
  partyName: string;
  type: 'receivable' | 'payable';
  sourceDivision: AccountingSourceDivision;
  reference: string;
  dueDate: string;
  amount: number;
  status: 'open' | 'overdue' | 'settled';
}

export interface TaxComplianceRecord {
  id: string;
  companyId: string;
  taxCategory: string;
  period: string;
  amount: number;
  dueDate: string;
  status: 'pending' | 'filed_paid';
}

export interface InvestmentLoanRecord {
  id: string;
  companyId: string;
  recordType: 'investment' | 'loan';
  title: string;
  counterparty: string;
  principalAmount: number;
  outstandingOrReturn: number;
  ratePercent: number;
  maturityDate: string;
  status: 'active' | 'matured' | 'repaid';
}

// ============================================================================
// DIVISION 08 — AGENT, BROKER & PARTNER MANAGEMENT
// ============================================================================

export interface CompanyAgentRecord {
  id: string;
  companyId: string;
  employeeId: string;
  name: string;
  email: string;
  phone: string;
  assignedPropertiesCount: number;
  assignedLeadsCount: number;
  closedDealsCount: number;
  status: 'active' | 'inactive';
}

export interface IndependentBrokerRecord {
  id: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  licenseNumber: string;
  collaboratingCompanyIds: string[];
  verificationStatus: 'verified' | 'pending';
  closedDealsCount: number;
}

export interface ChannelPartnerRecord {
  id: string;
  companyId: string;
  partnerName: string;
  partnerType: 'corporate_channel' | 'relocation_partner' | 'mortgage_partner';
  contactName: string;
  email: string;
  agreementRef: string;
  status: 'active' | 'pending' | 'suspended';
}

export interface AgentAssignmentRecord {
  id: string;
  companyId: string;
  agentName: string;
  agentType: 'company_agent' | 'independent_broker';
  recordType: 'property' | 'lead' | 'enquiry';
  recordId: string;
  recordTitle: string;
  assignedDate: string;
  status: 'active' | 'completed' | 'reassigned';
}

export interface AgentAgreementRecord {
  id: string;
  companyId: string;
  agentName: string;
  commissionType: 'percentage' | 'fixed';
  commissionValue: number;
  scope: 'property_wise' | 'transaction_wise';
  validUntil: string;
  status: 'pending' | 'approved' | 'expired';
}

export interface CommissionRecord {
  id: string;
  companyId: string;
  agreementId: string;
  agentName: string;
  transactionRef: string;
  propertyTitle: string;
  transactionValue: number;
  commissionAmount: number;
  status: 'pending' | 'approved' | 'paid';
  syncedToDiv07: boolean;
  paidDate?: string;
}
