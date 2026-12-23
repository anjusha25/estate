/**
 * Typed REST API service connecting the React frontend to all 11 Django backend divisions.
 */

import { apiClient } from '@/services/apiClient';
import { API_ENDPOINTS } from '@/services/endpoints';

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export const platformApi = {
  // Division 01 — Marketplace
  marketplace: {
    listPublicProperties: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/`, { params }).then((r) => r.data),
    listManagedListings: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/`, { params }).then((r) => r.data),
    createListing: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/`, payload).then((r) => r.data),
    listEnquiries: () =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}enquiries/`).then((r) => r.data),
    createEnquiry: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}enquiries/`, payload).then((r) => r.data),
    createVisitRequest: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}visits/`, payload).then((r) => r.data),
    addFavourite: (listingId: number) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}favourites/`, { listing: listingId }).then((r) => r.data),
    verifyListing: (
      id: number,
      payload: {
        verification_status: 'pending_verification' | 'verified' | 'needs_correction' | 'rejected';
        verification_notes?: string;
        verification_checklist?: Record<string, boolean>;
      }
    ) => apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/${id}/verify/`, payload).then((r) => r.data),
    reviewListing: (id: number, payload: { action: string; reason?: string }) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/${id}/review/`, payload).then((r) => r.data),
    getListingHistory: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETPLACE}properties/${id}/history/`).then((r) => r.data),
  },

  // Division 02 — Unified Property Portfolio & Asset Management
  assets: {
    listAssets: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ASSETS}portfolio/`, { params }).then((r) => r.data),
    getAssetProfile: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ASSETS}portfolio/${id}/`).then((r) => r.data),
    createAsset: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ASSETS}portfolio/`, payload).then((r) => r.data),
    updateAsset: (id: number, payload: Record<string, unknown>) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.ASSETS}portfolio/${id}/`, payload).then((r) => r.data),
    updateAssetStatus: (id: number, payload: { asset_status: string; reason?: string }) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.ASSETS}portfolio/${id}/status/`, payload).then((r) => r.data),
    listAcquisitions: () =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ASSETS}acquisitions/`).then((r) => r.data),
    createAcquisition: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ASSETS}acquisitions/`, payload).then((r) => r.data),
    verifyAcquisition: (id: number, notes = '') =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ASSETS}acquisitions/${id}/verify/`, { notes }).then((r) => r.data),
    createValuation: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ASSETS}valuations/`, payload).then((r) => r.data),
    uploadDocument: (formData: FormData) =>
      apiClient
        .post(`${API_ENDPOINTS.DIVISIONS.ASSETS}documents/`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        .then((r) => r.data),
    verifyDocument: (id: number, verification_status: 'under_review' | 'verified' | 'rejected') =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.ASSETS}documents/${id}/verify/`, { verification_status }).then((r) => r.data),
    listMaintenance: () =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ASSETS}maintenance/`).then((r) => r.data),
    createMaintenance: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ASSETS}maintenance/`, payload).then((r) => r.data),
    updateMaintenance: (id: number, payload: Record<string, unknown>) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.ASSETS}maintenance/${id}/`, payload).then((r) => r.data),
    getReport: (params?: Record<string, string>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ASSETS}reports/`, { params }).then((r) => r.data),
    exportPortfolioCsv: (params?: Record<string, string>) =>
      apiClient
        .get(`${API_ENDPOINTS.DIVISIONS.ASSETS}reports/`, {
          params: { ...params, export: 'csv' },
          responseType: 'blob',
        })
        .then((r) => r.data),
  },

  // Division 03 — Simplified CRM & Customer Management (Enquiry -> Approval -> Customer)
  crm: {
    listEnquiries: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/`, { params }).then((r) => r.data),
    createEnquiry: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/`, payload).then((r) => r.data),
    createSupportEnquiry: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/support/`, payload).then((r) => r.data),
    updateEnquiry: (id: number, payload: Record<string, unknown>) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/${id}/`, payload).then((r) => r.data),
    reviewEnquiry: (id: number, payload: { action: 'under_review' | 'approve' | 'reject'; reason?: string }) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/${id}/review/`, payload).then((r) => r.data),
    listCustomers: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.CRM}customers/`, { params }).then((r) => r.data),
    getCustomer: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.CRM}customers/${id}/`).then((r) => r.data),
    updateCustomer: (id: number, payload: Record<string, unknown>) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.CRM}customers/${id}/`, payload).then((r) => r.data),
    listLeads: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.CRM}enquiries/`, { params }).then((r) => r.data),
    listOpportunities: () => Promise.resolve({ count: 0, results: [] }),
  },

  // Division 04 — Simplified Rental & Lease Management (Available <-> Occupied)
  rentals: {
    listProperties: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/`, { params }).then((r) => r.data),
    getProperty: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/`).then((r) => r.data),
    createProperty: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/`, payload).then((r) => r.data),
    updateProperty: (id: number, payload: Record<string, unknown>) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/`, payload).then((r) => r.data),
    deleteProperty: (id: number) =>
      apiClient.delete(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/`).then((r) => r.data),
    moveToOccupied: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/move-to-occupied/`, payload).then((r) => r.data),
    moveToAvailable: (id: number, payload: { end_date?: string; remarks?: string }) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/move-to-available/`, payload).then((r) => r.data),
    updateOccupancy: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.RENTALS}properties/${id}/update-occupancy/`, payload).then((r) => r.data),
    listAgreements: () => Promise.resolve({ count: 0, results: [] }),
    getReports: () => Promise.resolve({ total_collected: 0, total_outstanding: 0 }),
  },

  // Division 05 — Simplified Finance (formerly Div 07): Dashboard, Company Income, Company Expenses & Payments
  finance: {
    getDashboard: (params?: Record<string, string>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.FINANCE}dashboard/`, { params }).then((r) => r.data),
    listIncomes: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.FINANCE}incomes/`, { params }).then((r) => r.data),
    getIncome: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.FINANCE}incomes/${id}/`).then((r) => r.data),
    createIncome: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.FINANCE}incomes/`, payload).then((r) => r.data),
    updateIncome: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.FINANCE}incomes/${id}/`, payload).then((r) => r.data),
    deleteIncome: (id: number) =>
      apiClient.delete(`${API_ENDPOINTS.DIVISIONS.FINANCE}incomes/${id}/`).then((r) => r.data),
    listExpenses: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.FINANCE}expenses/`, { params }).then((r) => r.data),
    getExpense: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.FINANCE}expenses/${id}/`).then((r) => r.data),
    createExpense: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.FINANCE}expenses/`, payload).then((r) => r.data),
    updateExpense: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.FINANCE}expenses/${id}/`, payload).then((r) => r.data),
    deleteExpense: (id: number) =>
      apiClient.delete(`${API_ENDPOINTS.DIVISIONS.FINANCE}expenses/${id}/`).then((r) => r.data),
  },

  // Division 06 — Simplified Marketing (formerly Div 09): Campaigns & Advertisements + Enquiries (CRM-integrated)
  marketing: {
    listCampaigns: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETING}campaigns/`, { params }).then((r) => r.data),
    getCampaign: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETING}campaigns/${id}/`).then((r) => r.data),
    createCampaign: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETING}campaigns/`, payload).then((r) => r.data),
    updateCampaign: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.MARKETING}campaigns/${id}/`, payload).then((r) => r.data),
    deleteCampaign: (id: number) =>
      apiClient.delete(`${API_ENDPOINTS.DIVISIONS.MARKETING}campaigns/${id}/`).then((r) => r.data),
    listEnquiries: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.MARKETING}enquiries/`, { params }).then((r) => r.data),
    createEnquiry: (payload: Record<string, unknown>) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.MARKETING}enquiries/`, payload).then((r) => r.data),
  },

  // Division 07 — Administration (Simplified: Employee Management ONLY)
  administration: {
    listEmployees: (params?: Record<string, string | number>) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}hr/employees/`, { params }).then((r) => r.data),
    getEmployee: (id: number) =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}hr/employees/${id}/`).then((r) => r.data),
    createEmployee: (payload: Record<string, unknown> | FormData) =>
      apiClient.post(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}hr/employees/`, payload).then((r) => r.data),
    updateEmployee: (id: number, payload: Record<string, unknown> | FormData) =>
      apiClient.patch(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}hr/employees/${id}/`, payload).then((r) => r.data),
    deleteEmployee: (id: number) =>
      apiClient.delete(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}hr/employees/${id}/`).then((r) => r.data),
    listPlatformSettings: () =>
      apiClient.get(`${API_ENDPOINTS.DIVISIONS.ADMINISTRATION}platform/settings/`).then((r) => r.data),
  },
};
