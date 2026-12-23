import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  AssetDocument,
  AssetMaintenanceRecord,
  AssetRecord,
  AssetStatus,
  ClassificationItem,
  CrmCustomer,
  CrmFollowUp,
  CrmLead,
  CrmSaleRecord,
  CrmSupportTicket,
  LandlordRecord,
  LandlordSettlementRecord,
  LeaseAgreement,
  ListingReviewStatus,
  ManagedListing,
  MarketplaceEnquiry,
  PromotionStatus,
  RentalMaintenanceRecord,
  RentalPropertyRecord,
  RentPaymentRecord,
  SalesPipelineStage,
  SecurityDepositRecord,
  SiteVisitRecord,
  TenantRecord,
} from '@/types/divisionsOps';

interface DivisionsState {
  // Division 01
  listings: ManagedListing[];
  classifications: ClassificationItem[];
  enquiries: MarketplaceEnquiry[];
  siteVisits: SiteVisitRecord[];
  // Division 02
  assets: AssetRecord[];
  assetMaintenance: AssetMaintenanceRecord[];
  // Division 03
  customers: CrmCustomer[];
  leads: CrmLead[];
  followUps: CrmFollowUp[];
  sales: CrmSaleRecord[];
  supportTickets: CrmSupportTicket[];
  // Division 04
  landlords: LandlordRecord[];
  rentalProperties: RentalPropertyRecord[];
  tenants: TenantRecord[];
  agreements: LeaseAgreement[];
  rentPayments: RentPaymentRecord[];
  deposits: SecurityDepositRecord[];
  rentalMaintenance: RentalMaintenanceRecord[];
  landlordSettlements: LandlordSettlementRecord[];
}

const initialState: DivisionsState = {
  listings: [],
  classifications: [],
  enquiries: [],
  siteVisits: [],
  assets: [],
  assetMaintenance: [],
  customers: [],
  leads: [],
  followUps: [],
  sales: [],
  supportTickets: [],
  landlords: [],
  rentalProperties: [],
  tenants: [],
  agreements: [],
  rentPayments: [],
  deposits: [],
  rentalMaintenance: [],
  landlordSettlements: [],
};

const divisionsSlice = createSlice({
  name: 'divisions',
  initialState,
  reducers: {
    // --- Division 01 ---
    addManagedListing(state, action: PayloadAction<ManagedListing>) {
      state.listings.unshift(action.payload);
    },
    updateManagedListing(state, action: PayloadAction<ManagedListing>) {
      const idx = state.listings.findIndex((l) => l.id === action.payload.id);
      if (idx >= 0) state.listings[idx] = action.payload;
    },
    archiveManagedListing(state, action: PayloadAction<{ id: string; actor: string }>) {
      const item = state.listings.find((l) => l.id === action.payload.id);
      if (item) {
        item.archived = true;
        item.availabilityStatus = 'unavailable';
        item.history.unshift({
          date: new Date().toISOString().slice(0, 10),
          action: 'Archived listing',
          actor: action.payload.actor,
        });
      }
    },
    reviewManagedListing(
      state,
      action: PayloadAction<{
        id: string;
        status: ListingReviewStatus;
        comment: string;
        reviewerName: string;
      }>
    ) {
      const item = state.listings.find((l) => l.id === action.payload.id);
      if (item) {
        item.approvalStatus = action.payload.status;
        item.reviewComment = action.payload.comment;
        item.reviewerName = action.payload.reviewerName;
        item.reviewDate = new Date().toISOString().slice(0, 10);
        item.history.unshift({
          date: item.reviewDate,
          action: `Review status set to ${action.payload.status}`,
          actor: action.payload.reviewerName,
        });
      }
    },
    toggleListingPromotion(
      state,
      action: PayloadAction<{
        id: string;
        featured?: boolean;
        promotionStatus?: PromotionStatus;
        promotionDuration?: string;
      }>
    ) {
      const item = state.listings.find((l) => l.id === action.payload.id);
      if (item) {
        if (typeof action.payload.featured === 'boolean') item.featured = action.payload.featured;
        if (action.payload.promotionStatus) {
          item.promotionStatus = action.payload.promotionStatus;
          item.promoted = action.payload.promotionStatus === 'active';
        }
        if (action.payload.promotionDuration !== undefined) {
          item.promotionDuration = action.payload.promotionDuration;
        }
      }
    },
    addSubcategoryToClassification(
      state,
      action: PayloadAction<{ classificationId: string; subcategory: string }>
    ) {
      const cls = state.classifications.find((c) => c.id === action.payload.classificationId);
      if (cls && !cls.subcategories.includes(action.payload.subcategory)) {
        cls.subcategories.push(action.payload.subcategory);
      }
    },
    // Cross-Division: Div 01 Enquiry -> Div 03 Lead (and Customer without duplicates)
    convertEnquiryToLead(
      state,
      action: PayloadAction<{ enquiryId: string; assignedEmployee: string }>
    ) {
      const enq = state.enquiries.find((e) => e.id === action.payload.enquiryId);
      if (!enq || enq.linkedLeadId) return;

      const companyId = enq.companyId ?? 'comp-meridian';
      let existingCustomer = state.customers.find(
        (c) => c.email.toLowerCase() === enq.email.toLowerCase() && c.companyId === companyId
      );

      if (!existingCustomer) {
        existingCustomer = {
          id: `cust-${Date.now()}`,
          companyId,
          name: enq.enquirerName,
          email: enq.email,
          phone: enq.phone,
          classifications: ['buyer'],
          preferences: `Interested in ${enq.propertyTitle}`,
          assignedEmployee: action.payload.assignedEmployee,
          status: 'active',
          createdAt: new Date().toISOString().slice(0, 10),
          notes: [`Created automatically from Division 01 enquiry ${enq.id}`],
        };
        state.customers.unshift(existingCustomer);
      }

      const newLeadId = `lead-${Date.now()}`;
      state.leads.unshift({
        id: newLeadId,
        companyId,
        customerId: existingCustomer.id,
        name: enq.enquirerName,
        email: enq.email,
        phone: enq.phone,
        source: enq.source,
        interestedPropertyId: enq.propertyId,
        interestedPropertyTitle: enq.propertyTitle,
        assignedEmployee: action.payload.assignedEmployee,
        priority: 'high',
        status: 'new',
        pipelineStage: 'new_enquiry',
        estimatedValue: 750000,
        createdAt: new Date().toISOString().slice(0, 10),
        history: [`Created from Division 01 enquiry ${enq.id} (${enq.listingSourceName})`],
      });

      enq.status = 'converted_to_lead';
      enq.linkedLeadId = newLeadId;
    },
    updateSiteVisitStatus(
      state,
      action: PayloadAction<{
        id: string;
        status: SiteVisitRecord['status'];
        confirmedDate?: string;
        feedback?: string;
      }>
    ) {
      const visit = state.siteVisits.find((v) => v.id === action.payload.id);
      if (visit) {
        visit.status = action.payload.status;
        if (action.payload.confirmedDate) visit.confirmedDate = action.payload.confirmedDate;
        if (action.payload.feedback) visit.feedback = action.payload.feedback;
      }
    },
    addSiteVisit(state, action: PayloadAction<SiteVisitRecord>) {
      state.siteVisits.unshift(action.payload);
    },

    // --- Division 02 ---
    addAssetRecord(state, action: PayloadAction<AssetRecord>) {
      state.assets.unshift(action.payload);
    },
    verifyAssetPurchase(
      state,
      action: PayloadAction<{ assetId?: string; newAssetIfMissing?: AssetRecord }>
    ) {
      if (action.payload.assetId) {
        const existing = state.assets.find((a) => a.id === action.payload.assetId);
        if (existing) {
          existing.acquisitionStatus = 'completed_verified';
          existing.status = 'available';
          existing.statusHistory.unshift({
            date: new Date().toISOString().slice(0, 10),
            status: 'available',
            note: 'Purchase verified and completed in Division 06',
          });
          return;
        }
      }
      if (action.payload.newAssetIfMissing) {
        state.assets.unshift(action.payload.newAssetIfMissing);
      }
    },
    updateAssetValuation(
      state,
      action: PayloadAction<{ assetId: string; newValue: number; note: string }>
    ) {
      const asset = state.assets.find((a) => a.id === action.payload.assetId);
      if (asset) {
        asset.previousValuation = asset.currentValuation;
        asset.currentValuation = action.payload.newValue;
        asset.valuationDate = new Date().toISOString().slice(0, 10);
        asset.valuationHistory.push({
          date: asset.valuationDate,
          value: action.payload.newValue,
          note: action.payload.note,
        });
      }
    },
    updateAssetStatus(
      state,
      action: PayloadAction<{ assetId: string; status: AssetStatus; note: string }>
    ) {
      const asset = state.assets.find((a) => a.id === action.payload.assetId);
      if (asset) {
        asset.status = action.payload.status;
        asset.statusHistory.unshift({
          date: new Date().toISOString().slice(0, 10),
          status: action.payload.status,
          note: action.payload.note,
        });
      }
    },
    addAssetDocument(
      state,
      action: PayloadAction<{ assetId: string; document: AssetDocument }>
    ) {
      const asset = state.assets.find((a) => a.id === action.payload.assetId);
      if (asset) {
        asset.documents.unshift(action.payload.document);
      }
    },
    addAssetMaintenance(state, action: PayloadAction<AssetMaintenanceRecord>) {
      state.assetMaintenance.unshift(action.payload);
    },

    // --- Division 03 ---
    addCrmCustomer(state, action: PayloadAction<CrmCustomer>) {
      state.customers.unshift(action.payload);
    },
    addCrmLead(state, action: PayloadAction<CrmLead>) {
      state.leads.unshift(action.payload);
    },
    updateLeadPipelineStage(
      state,
      action: PayloadAction<{ leadId: string; stage: SalesPipelineStage }>
    ) {
      const lead = state.leads.find((l) => l.id === action.payload.leadId);
      if (!lead) return;
      lead.pipelineStage = action.payload.stage;
      if (action.payload.stage === 'closed_won') {
        lead.status = 'converted';
        // Cross-Division: Div 03 -> Div 06 pending transaction record (NOT completed financial tx)
        const alreadyExists = state.sales.some(
          (s) => s.customerName === lead.name && s.propertyTitle === lead.interestedPropertyTitle
        );
        if (!alreadyExists) {
          state.sales.unshift({
            id: `sale-${Date.now()}`,
            companyId: lead.companyId,
            propertyId: lead.interestedPropertyId ?? 'prop-101',
            propertyTitle: lead.interestedPropertyTitle,
            customerName: lead.name,
            salesEmployee: lead.assignedEmployee,
            transactionRef: `TX-DIV06-2026-${Math.floor(200 + Math.random() * 799)}`,
            salesValue: lead.estimatedValue,
            salesDate: new Date().toISOString().slice(0, 10),
            status: 'crm_confirmed_pending_div06',
          });
        }
      } else if (action.payload.stage === 'closed_lost') {
        lead.status = 'lost';
      } else {
        lead.status = 'in_progress';
      }
      lead.history.unshift(`Pipeline stage updated to ${action.payload.stage.replace(/_/g, ' ')}`);
    },
    addCrmFollowUp(state, action: PayloadAction<CrmFollowUp>) {
      state.followUps.unshift(action.payload);
    },
    completeCrmFollowUp(state, action: PayloadAction<string>) {
      const fu = state.followUps.find((f) => f.id === action.payload);
      if (fu) fu.status = 'completed';
    },
    addCrmSupportTicket(state, action: PayloadAction<CrmSupportTicket>) {
      state.supportTickets.unshift(action.payload);
    },
    resolveCrmSupportTicket(state, action: PayloadAction<{ id: string; resolutionNote: string }>) {
      const ticket = state.supportTickets.find((t) => t.id === action.payload.id);
      if (ticket) {
        ticket.status = 'resolved';
        ticket.resolutionNote = action.payload.resolutionNote;
      }
    },

    // --- Division 04 ---
    addRentalProperty(state, action: PayloadAction<RentalPropertyRecord>) {
      state.rentalProperties.unshift(action.payload);
    },
    // Cross-Division: Div 04 occupancy syncs linked Div 02 Asset status
    updateRentalOccupancy(
      state,
      action: PayloadAction<{
        rentalPropertyId: string;
        occupancyStatus: RentalPropertyRecord['occupancyStatus'];
      }>
    ) {
      const rp = state.rentalProperties.find((r) => r.id === action.payload.rentalPropertyId);
      if (!rp) return;
      rp.occupancyStatus = action.payload.occupancyStatus;
      if (rp.linkedAssetId) {
        const asset = state.assets.find((a) => a.id === rp.linkedAssetId);
        if (asset) {
          const mappedStatus: AssetStatus =
            action.payload.occupancyStatus === 'occupied'
              ? 'leased'
              : action.payload.occupancyStatus === 'under_maintenance'
                ? 'under_maintenance'
                : 'listed_for_rent';
          asset.status = mappedStatus;
          asset.statusHistory.unshift({
            date: new Date().toISOString().slice(0, 10),
            status: mappedStatus,
            note: `Synced from Division 04 rental unit ${rp.id}`,
          });
        }
      }
    },
    addLandlord(state, action: PayloadAction<LandlordRecord>) {
      state.landlords.unshift(action.payload);
    },
    addTenant(state, action: PayloadAction<TenantRecord>) {
      state.tenants.unshift(action.payload);
    },
    addLeaseAgreement(state, action: PayloadAction<LeaseAgreement>) {
      state.agreements.unshift(action.payload);
    },
    renewLeaseAgreement(
      state,
      action: PayloadAction<{ agreementId: string; newEndDate: string; newRent: number }>
    ) {
      const agr = state.agreements.find((a) => a.id === action.payload.agreementId);
      if (agr) {
        agr.endDate = action.payload.newEndDate;
        agr.monthlyRent = action.payload.newRent;
        agr.status = 'renewed';
      }
    },
    recordRentPayment(
      state,
      action: PayloadAction<{ paymentId: string; method: string; reference: string }>
    ) {
      const pay = state.rentPayments.find((p) => p.id === action.payload.paymentId);
      if (pay) {
        pay.paidAmount = pay.expectedAmount + pay.lateFee;
        pay.status = 'paid';
        pay.method = action.payload.method;
        pay.reference = action.payload.reference;
        pay.paidDate = new Date().toISOString().slice(0, 10);
      }
    },
    updateSecurityDeposit(
      state,
      action: PayloadAction<{
        depositId: string;
        status: SecurityDepositRecord['status'];
        deductionAmount: number;
        refundAmount: number;
        notes: string;
      }>
    ) {
      const dep = state.deposits.find((d) => d.id === action.payload.depositId);
      if (dep) {
        dep.status = action.payload.status;
        dep.deductionAmount = action.payload.deductionAmount;
        dep.refundAmount = action.payload.refundAmount;
        dep.notes = action.payload.notes;
      }
    },
    addRentalMaintenance(state, action: PayloadAction<RentalMaintenanceRecord>) {
      state.rentalMaintenance.unshift(action.payload);
    },
    completeRentalMaintenance(state, action: PayloadAction<{ id: string; actualCost: number }>) {
      const rm = state.rentalMaintenance.find((m) => m.id === action.payload.id);
      if (rm) {
        rm.status = 'completed';
        rm.actualCost = action.payload.actualCost;
      }
    },
    settleLandlordPayout(state, action: PayloadAction<string>) {
      const st = state.landlordSettlements.find((s) => s.id === action.payload);
      if (st) {
        st.status = 'settled';
        st.settlementDate = new Date().toISOString().slice(0, 10);
      }
    },
  },
});

export const {
  addManagedListing,
  updateManagedListing,
  archiveManagedListing,
  reviewManagedListing,
  toggleListingPromotion,
  addSubcategoryToClassification,
  convertEnquiryToLead,
  updateSiteVisitStatus,
  addSiteVisit,
  addAssetRecord,
  verifyAssetPurchase,
  updateAssetValuation,
  updateAssetStatus,
  addAssetDocument,
  addAssetMaintenance,
  addCrmCustomer,
  addCrmLead,
  updateLeadPipelineStage,
  addCrmFollowUp,
  completeCrmFollowUp,
  addCrmSupportTicket,
  resolveCrmSupportTicket,
  addRentalProperty,
  updateRentalOccupancy,
  addLandlord,
  addTenant,
  addLeaseAgreement,
  renewLeaseAgreement,
  recordRentPayment,
  updateSecurityDeposit,
  addRentalMaintenance,
  completeRentalMaintenance,
  settleLandlordPayout,
} = divisionsSlice.actions;

export default divisionsSlice.reducer;
