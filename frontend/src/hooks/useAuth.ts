import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '@/hooks/useNotifications';
import { ROUTE_PATHS } from '@/routes/routePaths';
import {
  authenticateUser,
  logoutFromBackend,
  type LoginResult,
} from '@/services/authService';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { logoutSession, setAuthenticatedSession, setAuthLoading } from '@/store/slices/authSlice';
import { clearRbac, syncRoleByCategory } from '@/store/slices/rbacSlice';
import { clearCurrentUser, setCurrentUser } from '@/store/slices/userSlice';
import { getDashboardPathForCategory } from '@/utils/permissions';

export function useAuth() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const { notify } = useNotifications();
  const auth = useAppSelector((state) => state.auth);

  const login = useCallback(
    async (
      identifier: string,
      password: string,
      rememberMe: boolean,
      redirectTo?: string | null
    ): Promise<LoginResult> => {
      dispatch(setAuthLoading());
      const result = await authenticateUser(identifier, password, rememberMe);

      if (result.ok && result.user && result.tokens) {
        const { user, tokens } = result;
        dispatch(setAuthenticatedSession({ user, tokens, rememberMe }));
        dispatch(syncRoleByCategory(user.userCategory));
        const [firstName = user.userName, ...rest] = user.userName.split(' ');
        dispatch(
          setCurrentUser({
            id: user.userId,
            username: user.username,
            firstName,
            lastName: rest.join(' '),
            fullName: user.userName,
            email: user.email,
            phone: user.phone,
            category: user.userCategory,
            role: user.role,
            subcategory: user.subcategory,
            department: user.department,
            designation: user.designation,
            organizationId: user.organizationId,
            organizationName: user.organizationName,
            customerClassifications: user.customerClassifications,
            isActive: true,
          })
        );

        notify(
          `Signed in as ${user.userName}`,
          `${user.role}${user.organizationName ? ` • ${user.organizationName}` : ''}`,
          'success'
        );

        const targetPath =
          redirectTo && redirectTo.startsWith('/') && !redirectTo.startsWith('/auth')
            ? redirectTo
            : getDashboardPathForCategory(user.userCategory);

        navigate(targetPath, { replace: true });
      }

      return result;
    },
    [dispatch, navigate, notify]
  );

  const logout = useCallback(async () => {
    await logoutFromBackend(auth.tokens.refreshToken);
    dispatch(logoutSession());
    dispatch(clearCurrentUser());
    dispatch(clearRbac());
    notify('Signed Out', 'You have been signed out and returned to the public website.', 'info');
    navigate(ROUTE_PATHS.HOME, { replace: true });
  }, [auth.tokens.refreshToken, dispatch, navigate, notify]);

  return {
    auth,
    login,
    logout,
    dashboardPath: auth.userCategory ? getDashboardPathForCategory(auth.userCategory) : ROUTE_PATHS.HOME,
  };
}
