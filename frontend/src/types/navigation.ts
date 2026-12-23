import type { PermissionCode } from './auth';
import type { UserCategory } from './user';

export interface NavItem {
  id: string;
  label: string;
  path: string;
  iconName?: string;
  badge?: string;
  allowedCategories?: UserCategory[];
  requiredPermissions?: PermissionCode[];
  children?: NavItem[];
}

export interface BreadcrumbItem {
  label: string;
  path?: string;
}
