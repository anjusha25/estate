import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { LoadingIndicator } from '@/components/common/LoadingIndicator';
import { BUSINESS_DIVISIONS } from '@/constants/divisions';
import { AuthLayout } from '@/layouts/AuthLayout';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { CustomerRegisterPage } from '@/pages/auth/CustomerRegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterHubPage } from '@/pages/auth/RegisterHubPage';
import { RegistrationStatusPage } from '@/pages/auth/RegistrationStatusPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { CompanyAdminDashboard } from '@/pages/dashboard/CompanyAdminDashboard';
import { CompanyEmployeeDashboard } from '@/pages/dashboard/CompanyEmployeeDashboard';
import { CustomerOwnerDashboard } from '@/pages/dashboard/CustomerOwnerDashboard';
import { IndependentAgentDashboard } from '@/pages/dashboard/IndependentAgentDashboard';
import { PlatformEmployeeDashboard } from '@/pages/dashboard/PlatformEmployeeDashboard';
import { PlatformOwnerDashboard } from '@/pages/dashboard/PlatformOwnerDashboard';
import { ProfilePage } from '@/pages/dashboard/ProfilePage';
import { RolePermissionManagementPage } from '@/pages/dashboard/RolePermissionManagementPage';
import { SettingsPage } from '@/pages/dashboard/SettingsPage';
import { NotFoundPage } from '@/pages/errors/NotFoundPage';
import { UnauthorizedPage } from '@/pages/errors/UnauthorizedPage';
import { AboutPage } from '@/pages/public/AboutPage';
import { AgentDirectoryPage } from '@/pages/public/AgentDirectoryPage';
import { AgentProfilePage } from '@/pages/public/AgentProfilePage';
import { ContactPage } from '@/pages/public/ContactPage';
import { FavouritesPage } from '@/pages/public/FavouritesPage';
import { HomePage } from '@/pages/public/HomePage';
import { MarketplacePage } from '@/pages/public/MarketplacePage';
import { PropertyDetailsPage } from '@/pages/public/PropertyDetailsPage';
import { RouteGuard } from '@/routes/RouteGuard';
import { ROUTE_PATHS } from '@/routes/routePaths';
import { useAppSelector } from '@/store/hooks';
import type { DivisionId } from '@/types/division';
import { getDashboardPathForCategory } from '@/utils/permissions';

// Lazy-loaded Division 01–11 modules for optimal production bundle splitting
const Division01MarketplacePage = lazy(() =>
  import('@/pages/divisions/Division01MarketplacePage').then((m) => ({
    default: m.Division01MarketplacePage,
  }))
);
const Division02AssetsPage = lazy(() =>
  import('@/pages/divisions/Division02AssetsPage').then((m) => ({
    default: m.Division02AssetsPage,
  }))
);
const Division03CrmPage = lazy(() =>
  import('@/pages/divisions/Division03CrmPage').then((m) => ({
    default: m.Division03CrmPage,
  }))
);
const Division04RentalsPage = lazy(() =>
  import('@/pages/divisions/Division04RentalsPage').then((m) => ({
    default: m.Division04RentalsPage,
  }))
);
const Division07FinancePage = lazy(() =>
  import('@/pages/divisions/Division07FinancePage').then((m) => ({
    default: m.Division07FinancePage,
  }))
);
const Division09MarketingPage = lazy(() =>
  import('@/pages/divisions/Division09MarketingPage').then((m) => ({
    default: m.Division09MarketingPage,
  }))
);
const Division11AdminHrPage = lazy(() =>
  import('@/pages/divisions/Division11AdminHrPage').then((m) => ({
    default: m.Division11AdminHrPage,
  }))
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function DashboardHomeRedirect() {
  const userCategory = useAppSelector((state) => state.auth.userCategory);
  if (!userCategory) {
    return <Navigate to={ROUTE_PATHS.AUTH.LOGIN} replace />;
  }
  return <Navigate to={getDashboardPathForCategory(userCategory)} replace />;
}

function renderDivisionPage(divisionId: DivisionId) {
  switch (divisionId) {
    case 'properties':
      return <Division01MarketplacePage />;
    case 'companies':
      return <Division02AssetsPage />;
    case 'customers':
      return <Division03CrmPage />;
    case 'rentals':
      return <Division04RentalsPage />;
    case 'finance':
      return <Division07FinancePage />;
    case 'marketing':
      return <Division09MarketingPage />;
    case 'operations':
      return <Division11AdminHrPage />;
  }
}

export function AppRouter() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        {/* Public Website & Property Marketplace (Phase 2) */}
        <Route element={<PublicLayout />}>
          <Route path={ROUTE_PATHS.HOME} element={<HomePage />} />
          <Route path={ROUTE_PATHS.MARKETPLACE} element={<MarketplacePage />} />
          <Route path={ROUTE_PATHS.PROPERTY_DETAILS} element={<PropertyDetailsPage />} />
          <Route path={ROUTE_PATHS.COMPANIES} element={<Navigate to={ROUTE_PATHS.ABOUT} replace />} />
          <Route path={ROUTE_PATHS.COMPANY_PROFILE} element={<Navigate to={ROUTE_PATHS.ABOUT} replace />} />
          <Route path={ROUTE_PATHS.AGENTS} element={<AgentDirectoryPage />} />
          <Route path={ROUTE_PATHS.AGENT_PROFILE} element={<AgentProfilePage />} />
          <Route path={ROUTE_PATHS.FAVOURITES} element={<FavouritesPage />} />
          <Route path={ROUTE_PATHS.ABOUT} element={<AboutPage />} />
          <Route path={ROUTE_PATHS.CONTACT} element={<ContactPage />} />
          <Route path={ROUTE_PATHS.UNAUTHORIZED} element={<UnauthorizedPage />} />
        </Route>

        {/* Unified Authentication & Registration System (Phase 3) */}
        <Route element={<AuthLayout />}>
          <Route path={ROUTE_PATHS.AUTH.LOGIN} element={<LoginPage />} />
          <Route path={ROUTE_PATHS.AUTH.REGISTER} element={<RegisterHubPage />} />
          <Route path={ROUTE_PATHS.AUTH.REGISTER_COMPANY} element={<Navigate to={ROUTE_PATHS.AUTH.REGISTER} replace />} />
          <Route path={ROUTE_PATHS.AUTH.REGISTER_AGENT} element={<Navigate to={ROUTE_PATHS.AUTH.REGISTER_CUSTOMER} replace />} />
          <Route path={ROUTE_PATHS.AUTH.REGISTER_CUSTOMER} element={<CustomerRegisterPage />} />
          <Route path={ROUTE_PATHS.AUTH.REGISTRATION_STATUS} element={<RegistrationStatusPage />} />
          <Route path={ROUTE_PATHS.AUTH.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
          <Route path={ROUTE_PATHS.AUTH.RESET_PASSWORD} element={<ResetPasswordPage />} />
          <Route
            path={ROUTE_PATHS.AUTH.ROOT}
            element={<Navigate to={ROUTE_PATHS.AUTH.LOGIN} replace />}
          />
        </Route>

        {/* Protected Role-Based Dashboards & All 11 Business Divisions */}
        <Route
          element={
            <RouteGuard>
              <DashboardLayout />
            </RouteGuard>
          }
        >
          <Route path={ROUTE_PATHS.DASHBOARD} element={<DashboardHomeRedirect />} />
          <Route path={ROUTE_PATHS.DASHBOARD_PROFILE} element={<ProfilePage />} />
          <Route path={ROUTE_PATHS.DASHBOARD_SETTINGS} element={<SettingsPage />} />
          <Route
            path={ROUTE_PATHS.DASHBOARD_PERMISSIONS}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'company_admin']}>
                <RolePermissionManagementPage />
              </RouteGuard>
            }
          />

          <Route
            path={ROUTE_PATHS.PLATFORM_ADMIN}
            element={
              <RouteGuard allowedCategories={['platform_owner']}>
                <PlatformOwnerDashboard />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTE_PATHS.PLATFORM_EMPLOYEE}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'platform_employee']}>
                <PlatformEmployeeDashboard />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTE_PATHS.COMPANY_ADMIN}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'company_admin']}>
                <CompanyAdminDashboard />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTE_PATHS.EMPLOYEE}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'company_admin', 'company_employee']}>
                <CompanyEmployeeDashboard />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTE_PATHS.AGENT}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'independent_agent']}>
                <IndependentAgentDashboard />
              </RouteGuard>
            }
          />
          <Route
            path={ROUTE_PATHS.CUSTOMER}
            element={
              <RouteGuard allowedCategories={['platform_owner', 'customer_owner']}>
                <CustomerOwnerDashboard />
              </RouteGuard>
            }
          />

          {BUSINESS_DIVISIONS.map((division) => (
            <Route
              key={division.id}
              path={division.path}
              element={
                <RouteGuard
                  allowedCategories={division.allowedCategories}
                  requiredDivision={division.id}
                >
                  <Suspense
                    fallback={
                      <div className="flex min-h-[40vh] items-center justify-center">
                        <LoadingIndicator label={`Loading ${division.shortName}...`} size="lg" />
                      </div>
                    }
                  >
                    {renderDivisionPage(division.id)}
                  </Suspense>
                </RouteGuard>
              }
            />
          ))}
        </Route>

        {/* Fallback 404 */}
        <Route element={<PublicLayout />}>
          <Route path={ROUTE_PATHS.NOT_FOUND} element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
