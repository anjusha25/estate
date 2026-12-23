import { USER_CATEGORIES } from '@/constants/roles';
import type { AuthState, PermissionAction, PermissionCode } from '@/types/auth';
import type { DivisionId } from '@/types/division';
import type { UserCategory } from '@/types/user';

export function hasPermission(
  grantedPermissions: PermissionCode[],
  required?: PermissionCode | PermissionCode[]
): boolean {
  if (!required) return true;
  if (grantedPermissions.includes('*')) return true;
  const list = Array.isArray(required) ? required : [required];
  return list.every((perm) => grantedPermissions.includes(perm));
}

export function hasAnyRole(
  userCategory: UserCategory | null,
  allowedCategories?: UserCategory[]
): boolean {
  if (!allowedCategories || allowedCategories.length === 0) return true;
  if (!userCategory) return false;
  return allowedCategories.includes(userCategory);
}

export function isAccountActive(auth: Pick<AuthState, 'isAuthenticated' | 'accountStatus'>): boolean {
  return auth.isAuthenticated && auth.accountStatus === 'active';
}

export function canAccessDivision(
  auth: Pick<AuthState, 'userCategory' | 'assignedDivisions' | 'permissionCodes' | 'permissions'>,
  divisionId: DivisionId
): boolean {
  if (auth.userCategory === 'company_admin') {
    return true;
  }
  if (auth.userCategory === 'platform_owner') {
    return auth.assignedDivisions.includes(divisionId);
  }
  if (auth.permissionCodes.includes('*')) {
    return true;
  }
  if (auth.assignedDivisions.includes(divisionId)) {
    return true;
  }
  return auth.permissions.some((rule) => rule.division === divisionId && rule.actions.length > 0);
}

export function hasDivisionAction(
  auth: Pick<AuthState, 'userCategory' | 'permissionCodes' | 'permissions'>,
  divisionId: DivisionId | 'platform' | 'marketplace',
  action: PermissionAction
): boolean {
  if (auth.userCategory === 'platform_owner' || auth.permissionCodes.includes('*')) {
    return true;
  }
  return auth.permissions.some(
    (rule) => rule.division === divisionId && rule.actions.includes(action)
  );
}

export function getDashboardPathForCategory(category: UserCategory): string {
  return USER_CATEGORIES[category].defaultPath;
}
