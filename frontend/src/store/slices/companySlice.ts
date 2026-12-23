import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { CompanyInfo } from '@/types/company';

interface CompanyState {
  activeCompany: CompanyInfo | null;
}

const initialState: CompanyState = {
  activeCompany: null,
};

const companySlice = createSlice({
  name: 'company',
  initialState,
  reducers: {
    setActiveCompany(state, action: PayloadAction<CompanyInfo | null>) {
      state.activeCompany = action.payload;
    },
    clearActiveCompany(state) {
      state.activeCompany = null;
    },
  },
});

export const { setActiveCompany, clearActiveCompany } = companySlice.actions;
export default companySlice.reducer;
