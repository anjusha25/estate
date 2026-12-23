import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { USER_CATEGORIES } from '@/constants/roles';
import type { PermissionCode, RoleDefinition } from '@/types/auth';
import type { UserCategory } from '@/types/user';

interface RbacState {
  activeRole: RoleDefinition | null;
  permissions: PermissionCode[];
}

const initialState: RbacState = {
  activeRole: USER_CATEGORIES.platform_owner.defaultRole,
  permissions: USER_CATEGORIES.platform_owner.defaultRole.permissions,
};

const rbacSlice = createSlice({
  name: 'rbac',
  initialState,
  reducers: {
    setRoleAndPermissions(
      state,
      action: PayloadAction<{ role: RoleDefinition | null; permissions?: PermissionCode[] }>
    ) {
      state.activeRole = action.payload.role;
      state.permissions = action.payload.permissions ?? action.payload.role?.permissions ?? [];
    },
    syncRoleByCategory(state, action: PayloadAction<UserCategory>) {
      const role = USER_CATEGORIES[action.payload].defaultRole;
      state.activeRole = role;
      state.permissions = role.permissions;
    },
    clearRbac(state) {
      state.activeRole = null;
      state.permissions = [];
    },
  },
});

export const { setRoleAndPermissions, syncRoleByCategory, clearRbac } = rbacSlice.actions;
export default rbacSlice.reducer;
