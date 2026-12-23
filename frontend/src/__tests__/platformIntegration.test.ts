import { configureStore } from '@reduxjs/toolkit';
import { describe, expect, it } from 'vitest';
import { PUBLIC_NAV_ITEMS, WORKSPACE_NAV_ITEMS } from '@/constants/navigation';
import { mapBackendUserToSessionUser } from '@/services/authService';
import authReducer from '@/store/slices/authSlice';
import companyReducer from '@/store/slices/companySlice';
import divisionsPhase6Reducer from '@/store/slices/divisionsPhase6Slice';
import divisionsPhase7Reducer from '@/store/slices/divisionsPhase7Slice';
import divisionsReducer from '@/store/slices/divisionsSlice';
import marketplaceReducer from '@/store/slices/marketplaceSlice';
import notificationReducer from '@/store/slices/notificationSlice';
import rbacReducer from '@/store/slices/rbacSlice';
import uiReducer from '@/store/slices/uiSlice';
import userReducer from '@/store/slices/userSlice';
import { formatCurrency, formatCurrencyExact } from '@/utils/format';
import { getDashboardPathForCategory } from '@/utils/permissions';

function createCleanStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      user: userReducer,
      company: companyReducer,
      rbac: rbacReducer,
      ui: uiReducer,
      notifications: notificationReducer,
      marketplace: marketplaceReducer,
      divisions: divisionsReducer,
      divisionsPhase6: divisionsPhase6Reducer,
      divisionsPhase7: divisionsPhase7Reducer,
    },
  });
}

describe('Phase 9 Final QA — INR Currency Standardization', () => {
  it('formats Indian Rupees using Indian numbering system (en-IN / INR)', () => {
    expect(formatCurrency(1000)).toBe('₹1,000');
    expect(formatCurrency(25000)).toBe('₹25,000');
    expect(formatCurrency(100000)).toBe('₹1,00,000');
    expect(formatCurrency(1000000)).toBe('₹10,00,000');
    expect(formatCurrency(10000000)).toBe('₹1,00,00,000');
    expect(formatCurrencyExact(125000.5)).toBe('₹1,25,000.50');
  });
});

describe('Phase 9 Final QA — Dummy Data Removal & Clean Initial Store', () => {
  it('starts with empty collections so real backend data populates the UI', () => {
    const store = createCleanStore();
    const state = store.getState();
    expect(state.notifications.items).toHaveLength(0);
    expect(state.company.activeCompany).toBeNull();
    expect(state.divisions.listings).toHaveLength(0);
    expect(state.divisions.customers).toHaveLength(0);
    expect(state.divisionsPhase6.projects).toHaveLength(0);
    expect(state.divisionsPhase6.bookings).toHaveLength(0);
    expect(state.divisionsPhase6.ledgerEntries).toHaveLength(0);
    expect(state.divisionsPhase7.campaigns).toHaveLength(0);
    expect(state.divisionsPhase7.hrEmployees).toHaveLength(0);
  });
});

describe('Phase 9 Final QA — Single-Company Navigation & 6-Role RBAC Mapping', () => {
  it('removes multi-company directory from public navigation and isolates platform vs company workspaces', () => {
    expect(PUBLIC_NAV_ITEMS.some((i) => i.id === 'companies')).toBe(false);
    const companyAdminNav = WORKSPACE_NAV_ITEMS.find((i) => i.id === 'workspace-company-admin');
    expect(companyAdminNav?.allowedCategories).toEqual(['company_admin']);
    expect(companyAdminNav?.allowedCategories).not.toContain('platform_owner');
  });

  it('maps all 6 backend user categories to their exact dashboards', () => {
    const cases = [
      { category: 'platform_owner' as const, expectedPath: '/platform-admin' },
      { category: 'platform_employee' as const, expectedPath: '/platform-employee' },
      { category: 'company_admin' as const, expectedPath: '/company-admin' },
      { category: 'company_employee' as const, expectedPath: '/employee' },
      { category: 'independent_agent' as const, expectedPath: '/agent' },
      { category: 'customer_owner' as const, expectedPath: '/customer' },
    ];

    for (const c of cases) {
      const mapped = mapBackendUserToSessionUser({
        id: 1,
        username: `u_${c.category}`,
        email: `${c.category}@keystone.demo`,
        full_name: `Demo ${c.category}`,
        user_category: c.category,
        account_status: 'active',
      });
      expect(mapped.userCategory).toBe(c.category);
      expect(getDashboardPathForCategory(mapped.userCategory)).toBe(c.expectedPath);
    }
  });
});
