import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import {
  clearPersistedAuthSession,
  loadPersistedAuthSession,
} from '@/services/authService';
import type { AuthSessionUser, AuthState, AuthTokens } from '@/types/auth';

function createInitialAuthState(): AuthState {
  const persisted = loadPersistedAuthSession();
  if (persisted) {
    const { user, tokens, rememberMe } = persisted;
    return {
      isAuthenticated: true,
      isInitialized: true,
      status: 'authenticated',
      rememberMe,
      userId: user.userId,
      username: user.username,
      userName: user.userName,
      email: user.email,
      userCategory: user.userCategory,
      role: user.role,
      subcategory: user.subcategory,
      department: user.department ?? null,
      designation: user.designation ?? null,
      organizationId: user.organizationId,
      organizationName: user.organizationName,
      assignedDivisions: user.assignedDivisions,
      assignedSubsections: user.assignedSubsections,
      permissions: user.permissions,
      permissionCodes: user.permissionCodes,
      accountStatus: user.accountStatus,
      customerClassifications: user.customerClassifications ?? [],
      tokens,
      error: null,
    };
  }

  return {
    isAuthenticated: false,
    isInitialized: true,
    status: 'unauthenticated',
    rememberMe: false,
    userId: null,
    username: null,
    userName: null,
    email: null,
    userCategory: null,
    role: null,
    subcategory: null,
    department: null,
    designation: null,
    organizationId: null,
    organizationName: null,
    assignedDivisions: [],
    assignedSubsections: [],
    permissions: [],
    permissionCodes: [],
    accountStatus: null,
    customerClassifications: [],
    tokens: {
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
    },
    error: null,
  };
}

const initialState: AuthState = createInitialAuthState();

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setAuthLoading(state) {
      state.status = 'loading';
      state.error = null;
    },
    setAuthenticatedSession(
      state,
      action: PayloadAction<{ user: AuthSessionUser; tokens: AuthTokens; rememberMe: boolean }>
    ) {
      const { user, tokens, rememberMe } = action.payload;
      state.isAuthenticated = true;
      state.status = 'authenticated';
      state.rememberMe = rememberMe;
      state.userId = user.userId;
      state.username = user.username;
      state.userName = user.userName;
      state.email = user.email;
      state.userCategory = user.userCategory;
      state.role = user.role;
      state.subcategory = user.subcategory;
      state.department = user.department ?? null;
      state.designation = user.designation ?? null;
      state.organizationId = user.organizationId;
      state.organizationName = user.organizationName;
      state.assignedDivisions = user.assignedDivisions;
      state.assignedSubsections = user.assignedSubsections;
      state.permissions = user.permissions;
      state.permissionCodes = user.permissionCodes;
      state.accountStatus = user.accountStatus;
      state.customerClassifications = user.customerClassifications ?? [];
      state.tokens = tokens;
      state.error = null;
    },
    setAuthError(state, action: PayloadAction<string>) {
      state.status = 'error';
      state.error = action.payload;
    },
    logoutSession(state) {
      clearPersistedAuthSession();
      state.isAuthenticated = false;
      state.status = 'unauthenticated';
      state.rememberMe = false;
      state.userId = null;
      state.username = null;
      state.userName = null;
      state.email = null;
      state.userCategory = null;
      state.role = null;
      state.subcategory = null;
      state.department = null;
      state.designation = null;
      state.organizationId = null;
      state.organizationName = null;
      state.assignedDivisions = [];
      state.assignedSubsections = [];
      state.permissions = [];
      state.permissionCodes = [];
      state.accountStatus = null;
      state.customerClassifications = [];
      state.tokens = {
        accessToken: null,
        refreshToken: null,
        expiresAt: null,
      };
      state.error = null;
    },
  },
});

export const { setAuthLoading, setAuthenticatedSession, setAuthError, logoutSession } =
  authSlice.actions;
export default authSlice.reducer;
