import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  AgentAgreementRecord,
  AgentAssignmentRecord,
  BankAccountRecord,
  BudgetRecord,
  CancellationRefundRecord,
  ChannelPartnerRecord,
  CommissionRecord,
  CompanyAgentRecord,
  ConstructionMilestone,
  ConstructionProject,
  ContractorRecord,
  CustomerKycRecord,
  FinanceLedgerEntry,
  IndependentBrokerRecord,
  InvestmentLoanRecord,
  LandAcquisitionRecord,
  MaterialProcurementRecord,
  OwnershipTransferRecord,
  ProjectCostRecord,
  ProjectHandoverRecord,
  ProjectPermitApproval,
  ProjectUnitInventory,
  PropertyBooking,
  PropertyPurchaseRecord,
  ReceivablePayableRecord,
  SalesTransaction,
  TaxComplianceRecord,
  TransactionDocument,
  TransactionPayment,
} from '@/types/divisionsPhase6';

interface DivisionsPhase6State {
  // Division 05
  projects: ConstructionProject[];
  landAcquisitions: LandAcquisitionRecord[];
  permits: ProjectPermitApproval[];
  milestones: ConstructionMilestone[];
  contractors: ContractorRecord[];
  procurement: MaterialProcurementRecord[];
  projectCosts: ProjectCostRecord[];
  projectUnits: ProjectUnitInventory[];
  handovers: ProjectHandoverRecord[];
  // Division 06
  bookings: PropertyBooking[];
  salesTransactions: SalesTransaction[];
  purchases: PropertyPurchaseRecord[];
  txPayments: TransactionPayment[];
  txDocuments: TransactionDocument[];
  kycRecords: CustomerKycRecord[];
  transfers: OwnershipTransferRecord[];
  cancellations: CancellationRefundRecord[];
  // Division 07
  ledgerEntries: FinanceLedgerEntry[];
  budgets: BudgetRecord[];
  bankAccounts: BankAccountRecord[];
  receivablesPayables: ReceivablePayableRecord[];
  taxRecords: TaxComplianceRecord[];
  investmentsLoans: InvestmentLoanRecord[];
  // Division 08
  companyAgents: CompanyAgentRecord[];
  independentBrokers: IndependentBrokerRecord[];
  channelPartners: ChannelPartnerRecord[];
  agentAssignments: AgentAssignmentRecord[];
  agentAgreements: AgentAgreementRecord[];
  commissions: CommissionRecord[];
}

const initialState: DivisionsPhase6State = {
  projects: [],
  landAcquisitions: [],
  permits: [],
  milestones: [],
  contractors: [],
  procurement: [],
  projectCosts: [],
  projectUnits: [],
  handovers: [],
  bookings: [],
  salesTransactions: [],
  purchases: [],
  txPayments: [],
  txDocuments: [],
  kycRecords: [],
  transfers: [],
  cancellations: [],
  ledgerEntries: [],
  budgets: [],
  bankAccounts: [],
  receivablesPayables: [],
  taxRecords: [],
  investmentsLoans: [],
  companyAgents: [],
  independentBrokers: [],
  channelPartners: [],
  agentAssignments: [],
  agentAgreements: [],
  commissions: [],
};

function appendDeduplicatedLedger(state: DivisionsPhase6State, entry: FinanceLedgerEntry) {
  const exists = state.ledgerEntries.some(
    (e) => e.sourceDivision === entry.sourceDivision && e.sourceRecordId === entry.sourceRecordId
  );
  if (!exists) {
    state.ledgerEntries.unshift(entry);
  }
}

const divisionsPhase6Slice = createSlice({
  name: 'divisionsPhase6',
  initialState,
  reducers: {
    // --- Division 05 ---
    addProject(state, action: PayloadAction<ConstructionProject>) {
      state.projects.unshift(action.payload);
    },
    updateProjectProgress(
      state,
      action: PayloadAction<{ id: string; progressPercent: number; status: ConstructionProject['status']; delayReason?: string }>
    ) {
      const p = state.projects.find((item) => item.id === action.payload.id);
      if (p) {
        p.progressPercent = action.payload.progressPercent;
        p.status = action.payload.status;
        if (action.payload.delayReason !== undefined) p.delayReason = action.payload.delayReason;
      }
    },
    updatePermitStatus(
      state,
      action: PayloadAction<{ id: string; status: ProjectPermitApproval['status'] }>
    ) {
      const prm = state.permits.find((i) => i.id === action.payload.id);
      if (prm) prm.status = action.payload.status;
    },
    markUnitPublishedToDiv01(state, action: PayloadAction<string>) {
      const unit = state.projectUnits.find((u) => u.id === action.payload);
      if (unit) unit.publishedToDiv01 = true;
    },
    // Cross-Division: Div 05 Paid Cost -> Div 07 Ledger (deduplicated)
    payProjectCost(state, action: PayloadAction<string>) {
      const cost = state.projectCosts.find((c) => c.id === action.payload);
      if (!cost || cost.status === 'paid') return;
      cost.status = 'paid';
      cost.syncedToDiv07 = true;

      const proj = state.projects.find((p) => p.id === cost.projectId);
      if (proj) proj.spent += cost.amount;

      appendDeduplicatedLedger(state, {
        id: `led-div05-${cost.id}`,
        companyId: cost.companyId,
        sourceDivision: 'div05',
        sourceRecordId: cost.id,
        date: new Date().toISOString().slice(0, 10),
        description: `${cost.projectName} — ${cost.vendor} (${cost.category.replace('_', ' ')})`,
        category: 'Construction & Project Cost',
        department: 'Construction',
        entryType: 'expense',
        debitAccount: '5100 Construction Costs',
        creditAccount: '1010 Operating Cash',
        amount: cost.amount,
        status: 'settled',
        paymentMethod: 'Wire Transfer',
        reference: cost.id.toUpperCase(),
      });
    },

    // --- Division 06 ---
    addBooking(state, action: PayloadAction<PropertyBooking>) {
      state.bookings.unshift(action.payload);
    },
    updateBookingStatus(
      state,
      action: PayloadAction<{ id: string; status: PropertyBooking['status'] }>
    ) {
      const bk = state.bookings.find((b) => b.id === action.payload.id);
      if (bk) bk.status = action.payload.status;
    },
    markPurchaseVerified(state, action: PayloadAction<string>) {
      const pur = state.purchases.find((p) => p.id === action.payload);
      if (pur) {
        pur.status = 'verified_completed';
        pur.syncedToDiv02 = true;
      }
    },
    // Cross-Division: Div 06 Paid Installment -> Div 07 Ledger (deduplicated)
    recordTxPaymentPaid(state, action: PayloadAction<{ paymentId: string; method: string }>) {
      const pay = state.txPayments.find((p) => p.id === action.payload.paymentId);
      if (!pay || pay.status === 'paid') return;
      pay.status = 'paid';
      pay.method = action.payload.method;
      pay.paidDate = new Date().toISOString().slice(0, 10);
      pay.syncedToDiv07 = true;

      const tx = state.salesTransactions.find((t) => t.id === pay.transactionRef);
      if (tx) {
        tx.paidAmount += pay.amount;
        tx.paymentStatus = tx.paidAmount >= tx.agreedPrice ? 'paid' : 'partial';
      }

      appendDeduplicatedLedger(state, {
        id: `led-div06-${pay.id}`,
        companyId: pay.companyId,
        sourceDivision: 'div06',
        sourceRecordId: pay.id,
        date: pay.paidDate,
        description: `${pay.installmentLabel} — ${pay.propertyTitle} (${pay.customerName})`,
        category: 'Property Sales Revenue',
        department: 'Transactions',
        entryType: 'income',
        debitAccount: '1010 Operating Cash',
        creditAccount: '4010 Sales Revenue',
        amount: pay.amount,
        status: 'settled',
        paymentMethod: action.payload.method,
        reference: pay.transactionRef,
      });
    },
    addTxDocument(state, action: PayloadAction<TransactionDocument>) {
      state.txDocuments.unshift(action.payload);
    },
    updateKycStatus(
      state,
      action: PayloadAction<{ id: string; status: CustomerKycRecord['status'] }>
    ) {
      const rec = state.kycRecords.find((k) => k.id === action.payload.id);
      if (rec) {
        rec.status = action.payload.status;
        rec.updatedAt = new Date().toISOString().slice(0, 10);
      }
    },
    completeOwnershipTransfer(state, action: PayloadAction<string>) {
      const trf = state.transfers.find((t) => t.id === action.payload);
      if (trf) {
        trf.status = 'completed';
        trf.updatedAt = new Date().toISOString().slice(0, 10);
      }
    },
    // Cross-Division: Div 06 Refund -> Div 07 Ledger (tracked separately as 'refund')
    completeCancellationRefund(state, action: PayloadAction<string>) {
      const ref = state.cancellations.find((c) => c.id === action.payload);
      if (!ref || ref.status === 'refunded') return;
      ref.status = 'refunded';
      ref.syncedToDiv07 = true;

      appendDeduplicatedLedger(state, {
        id: `led-div06-ref-${ref.id}`,
        companyId: ref.companyId,
        sourceDivision: 'div06',
        sourceRecordId: ref.id,
        date: new Date().toISOString().slice(0, 10),
        description: `Booking Cancellation Refund — ${ref.customerName} (${ref.propertyTitle})`,
        category: 'Customer Refunds (Tracked Separately)',
        department: 'Transactions',
        entryType: 'refund',
        debitAccount: '4090 Sales Returns & Refunds',
        creditAccount: '1010 Operating Cash',
        amount: ref.refundAmount,
        status: 'settled',
        paymentMethod: 'ACH Refund',
        reference: ref.transactionRef,
      });
    },

    // --- Division 07 ---
    addManualLedgerEntry(state, action: PayloadAction<FinanceLedgerEntry>) {
      appendDeduplicatedLedger(state, action.payload);
    },
    addBudget(state, action: PayloadAction<BudgetRecord>) {
      state.budgets.unshift(action.payload);
    },
    markTaxFiled(state, action: PayloadAction<string>) {
      const tax = state.taxRecords.find((t) => t.id === action.payload);
      if (tax) tax.status = 'filed_paid';
    },

    // --- Division 08 ---
    addCompanyAgent(state, action: PayloadAction<CompanyAgentRecord>) {
      state.companyAgents.unshift(action.payload);
    },
    addAgentAgreement(state, action: PayloadAction<AgentAgreementRecord>) {
      state.agentAgreements.unshift(action.payload);
    },
    addAgentAssignment(state, action: PayloadAction<AgentAssignmentRecord>) {
      state.agentAssignments.unshift(action.payload);
    },
    approveAgentAgreement(state, action: PayloadAction<string>) {
      const agr = state.agentAgreements.find((a) => a.id === action.payload);
      if (agr) agr.status = 'approved';
    },
    addCommissionRecord(state, action: PayloadAction<CommissionRecord>) {
      state.commissions.unshift(action.payload);
    },
    // Cross-Division: Div 08 Paid Commission -> Div 07 Ledger (deduplicated)
    payAgentCommission(state, action: PayloadAction<string>) {
      const com = state.commissions.find((c) => c.id === action.payload);
      if (!com || com.status === 'paid') return;
      com.status = 'paid';
      com.syncedToDiv07 = true;
      com.paidDate = new Date().toISOString().slice(0, 10);

      appendDeduplicatedLedger(state, {
        id: `led-div08-${com.id}`,
        companyId: com.companyId,
        sourceDivision: 'div08',
        sourceRecordId: com.id,
        date: com.paidDate,
        description: `Agent Commission Payout — ${com.agentName} (${com.propertyTitle})`,
        category: 'Brokerage Commissions',
        department: 'Agent & Partner Ops',
        entryType: 'expense',
        debitAccount: '5200 Commission Expense',
        creditAccount: '1010 Operating Cash',
        amount: com.commissionAmount,
        status: 'settled',
        paymentMethod: 'ACH Payout',
        reference: com.transactionRef,
      });
    },
  },
});

export const {
  addProject,
  updateProjectProgress,
  updatePermitStatus,
  markUnitPublishedToDiv01,
  payProjectCost,
  addBooking,
  updateBookingStatus,
  markPurchaseVerified,
  recordTxPaymentPaid,
  addTxDocument,
  updateKycStatus,
  completeOwnershipTransfer,
  completeCancellationRefund,
  addManualLedgerEntry,
  addBudget,
  markTaxFiled,
  addCompanyAgent,
  addAgentAgreement,
  addAgentAssignment,
  approveAgentAgreement,
  addCommissionRecord,
  payAgentCommission,
} = divisionsPhase6Slice.actions;

export default divisionsPhase6Slice.reducer;
