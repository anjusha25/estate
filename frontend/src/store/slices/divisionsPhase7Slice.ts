import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type {
  AttendanceRecord,
  CompanyBranchRecord,
  CompanyDepartmentRecord,
  CompanyPolicyDocument,
  HrEmployeeRecord,
  LeaveRequestRecord,
  ManagedCompanyAccount,
  MarketingCampaign,
  MarketingCreative,
  MarketingExpenseRecord,
  MarketingLeadRecord,
  MarketingServiceRequest,
  PayrollRecord,
  PlatformEmployeeRecord,
  PlatformSettingsState,
  SubscriptionPlanRecord,
} from '@/types/divisionsPhase7';

interface DivisionsPhase7State {
  // Division 09
  campaigns: MarketingCampaign[];
  creatives: MarketingCreative[];
  marketingLeads: MarketingLeadRecord[];
  marketingExpenses: MarketingExpenseRecord[];
  serviceRequests: MarketingServiceRequest[];
  // Division 11
  platformSettings: PlatformSettingsState;
  subscriptionPlans: SubscriptionPlanRecord[];
  managedCompanies: ManagedCompanyAccount[];
  platformEmployees: PlatformEmployeeRecord[];
  branches: CompanyBranchRecord[];
  departments: CompanyDepartmentRecord[];
  companyPolicies: CompanyPolicyDocument[];
  hrEmployees: HrEmployeeRecord[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequestRecord[];
  payroll: PayrollRecord[];
}

const initialState: DivisionsPhase7State = {
  campaigns: [],
  creatives: [],
  marketingLeads: [],
  marketingExpenses: [],
  serviceRequests: [],
  platformSettings: {
    platformName: 'Keystone Real Estate Platform',
    tagline: 'Single-Company Real Estate Management System',
    supportEmail: 'support@keystone.local',
    requireCompanyApproval: false,
    requireAgentVerification: true,
    maintenanceMode: false,
  },
  subscriptionPlans: [],
  managedCompanies: [],
  platformEmployees: [],
  branches: [],
  departments: [],
  companyPolicies: [],
  hrEmployees: [],
  attendance: [],
  leaveRequests: [],
  payroll: [],
};

const divisionsPhase7Slice = createSlice({
  name: 'divisionsPhase7',
  initialState,
  reducers: {
    // --- Division 09 ---
    addCampaign(state, action: PayloadAction<MarketingCampaign>) {
      state.campaigns.unshift(action.payload);
    },
    updateCampaignStatus(
      state,
      action: PayloadAction<{ id: string; status: MarketingCampaign['status'] }>
    ) {
      const c = state.campaigns.find((item) => item.id === action.payload.id);
      if (c) c.status = action.payload.status;
    },
    updateCreativeStatus(
      state,
      action: PayloadAction<{ id: string; status: MarketingCreative['status'] }>
    ) {
      const cr = state.creatives.find((item) => item.id === action.payload.id);
      if (cr) cr.status = action.payload.status;
    },
    markMarketingLeadSynced(
      state,
      action: PayloadAction<{ id: string; crmLeadId: string }>
    ) {
      const ml = state.marketingLeads.find((item) => item.id === action.payload.id);
      if (ml) {
        ml.status = 'synced_to_crm';
        ml.linkedCrmLeadId = action.payload.crmLeadId;
      }
    },
    markMarketingExpensePaid(state, action: PayloadAction<string>) {
      const exp = state.marketingExpenses.find((e) => e.id === action.payload);
      if (exp) {
        exp.status = 'paid';
        exp.syncedToDiv07 = true;
      }
    },
    addServiceRequest(state, action: PayloadAction<MarketingServiceRequest>) {
      state.serviceRequests.unshift(action.payload);
    },
    updateServiceRequestStatus(
      state,
      action: PayloadAction<{ id: string; status: MarketingServiceRequest['status'] }>
    ) {
      const srv = state.serviceRequests.find((s) => s.id === action.payload.id);
      if (srv) srv.status = action.payload.status;
    },

    // --- Division 11.1 Platform Admin ---
    updatePlatformSettings(state, action: PayloadAction<Partial<PlatformSettingsState>>) {
      state.platformSettings = { ...state.platformSettings, ...action.payload };
    },
    updateCompanyVerification(
      state,
      action: PayloadAction<{
        companyId: string;
        status: ManagedCompanyAccount['verificationStatus'];
        reviewNotes?: string;
      }>
    ) {
      const comp = state.managedCompanies.find((c) => c.id === action.payload.companyId);
      if (comp) {
        comp.verificationStatus = action.payload.status;
        if (action.payload.reviewNotes) comp.reviewNotes = action.payload.reviewNotes;
      }
    },
    assignSubscriptionPlan(
      state,
      action: PayloadAction<{ companyId: string; planId: string; planName: string }>
    ) {
      const comp = state.managedCompanies.find((c) => c.id === action.payload.companyId);
      if (comp) {
        comp.planId = action.payload.planId;
        comp.planName = action.payload.planName;
        comp.subscriptionStatus = 'active';
      }
    },
    addSubscriptionPlan(state, action: PayloadAction<SubscriptionPlanRecord>) {
      state.subscriptionPlans.push(action.payload);
    },

    // --- Division 11.2 Company Management ---
    addBranch(state, action: PayloadAction<CompanyBranchRecord>) {
      state.branches.unshift(action.payload);
    },
    addDepartment(state, action: PayloadAction<CompanyDepartmentRecord>) {
      state.departments.unshift(action.payload);
    },
    addCompanyPolicy(state, action: PayloadAction<CompanyPolicyDocument>) {
      state.companyPolicies.unshift(action.payload);
    },

    // --- Division 11.3 Employee & HR ---
    addHrEmployee(state, action: PayloadAction<HrEmployeeRecord>) {
      state.hrEmployees.unshift(action.payload);
    },
    updateAttendanceStatus(
      state,
      action: PayloadAction<{ id: string; status: AttendanceRecord['status'] }>
    ) {
      const att = state.attendance.find((a) => a.id === action.payload.id);
      if (att) att.status = action.payload.status;
    },
    addLeaveRequest(state, action: PayloadAction<LeaveRequestRecord>) {
      state.leaveRequests.unshift(action.payload);
    },
    updateLeaveStatus(
      state,
      action: PayloadAction<{ id: string; status: LeaveRequestRecord['status'] }>
    ) {
      const lv = state.leaveRequests.find((l) => l.id === action.payload.id);
      if (lv) lv.status = action.payload.status;
    },
    markPayrollProcessed(state, action: PayloadAction<string>) {
      const pr = state.payroll.find((p) => p.id === action.payload);
      if (pr) {
        pr.status = 'processed_paid';
        pr.syncedToDiv07 = true;
      }
    },
  },
});

export const {
  addCampaign,
  updateCampaignStatus,
  updateCreativeStatus,
  markMarketingLeadSynced,
  markMarketingExpensePaid,
  addServiceRequest,
  updateServiceRequestStatus,
  updatePlatformSettings,
  updateCompanyVerification,
  assignSubscriptionPlan,
  addSubscriptionPlan,
  addBranch,
  addDepartment,
  addCompanyPolicy,
  addHrEmployee,
  updateAttendanceStatus,
  addLeaveRequest,
  updateLeaveStatus,
  markPayrollProcessed,
} = divisionsPhase7Slice.actions;

export default divisionsPhase7Slice.reducer;
