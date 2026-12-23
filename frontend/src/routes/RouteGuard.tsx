import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppSelector } from '@/store/hooks';
import type { PermissionAction, PermissionCode } from '@/types/auth';
import type { DivisionId } from '@/types/division';
import type { UserCategory } from '@/types/user';
import {
  canAccessDivision,
  hasAnyRole,
  hasDivisionAction,
  hasPermission,
  isAccountActive,
} from '@/utils/permissions';

interface RouteGuardProps {
  children: ReactNode;
  allowedCategories?: UserCategory[];
  requiredDivision?: DivisionId;
  requiredAction?: PermissionAction;
  requiredPermissions?: PermissionCode[];
}

/**
 * Centralized route protection enforcing:
 * 1. Authenticated active session (blocks pending/rejected/suspended/disabled accounts)
 * 2. User category restriction
 * 3. Assigned division and permission checks
 */
export function RouteGuard({
  children,
  allowedCategories,
  requiredDivision,
  requiredAction,
  requiredPermissions,
}: RouteGuardProps) {
  const auth = useAppSelector((state) => state.auth);
  const location = useLocation();

  if (!auth.isAuthenticated || !isAccountActive(auth)) {
    const redirectTarget = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`${ROUTE_PATHS.AUTH.LOGIN}?redirect=${redirectTarget}`} replace />;
  }

  if (allowedCategories && !hasAnyRole(auth.userCategory, allowedCategories)) {
    return (
      <Navigate
        to={ROUTE_PATHS.UNAUTHORIZED}
        replace
        state={{ from: location.pathname, reason: 'Your user category is not authorized for this workspace.' }}
      />
    );
  }

  if (requiredDivision && !canAccessDivision(auth, requiredDivision)) {
    return (
      <Navigate
        to={ROUTE_PATHS.UNAUTHORIZED}
        replace
        state={{
          from: location.pathname,
          reason: `You do not have assigned access to the "${requiredDivision}" division.`,
        }}
      />
    );
  }

  if (requiredDivision && requiredAction && !hasDivisionAction(auth, requiredDivision, requiredAction)) {
    return (
      <Navigate
        to={ROUTE_PATHS.UNAUTHORIZED}
        replace
        state={{
          from: location.pathname,
          reason: `Missing "${requiredAction}" permission in the "${requiredDivision}" division.`,
        }}
      />
    );
  }

  if (requiredPermissions && !hasPermission(auth.permissionCodes, requiredPermissions)) {
    return (
      <Navigate
        to={ROUTE_PATHS.UNAUTHORIZED}
        replace
        state={{ from: location.pathname, reason: 'Missing required permission for this route.' }}
      />
    );
  }

  return <>{children}</>;
}
