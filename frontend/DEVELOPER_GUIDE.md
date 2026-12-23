# KEYSTONE REAL ESTATE MANAGEMENT PLATFORM — DEVELOPER GUIDE

This guide explains how the Keystone frontend (`frontend/`) is structured and how to extend it cleanly.

---

## 1. Folder Structure (`frontend/src/`)

| Folder | Purpose |
| --- | --- |
| `assets/` | Brand SVG logo (`keystone-mark.svg`) |
| `components/ui/` | Reusable low-level UI primitives (`button`, `input`, `textarea`, `select`, `checkbox`, `card`, `badge`, `tabs`, `modal`, `label`, `separator`, `skeleton`) |
| `components/common/` | Platform-wide shared components (`BrandLogo`, `Breadcrumbs`, `StatusBadge`, `Pagination`, `EmptyState`, `ErrorState`, `LoadingIndicator`, `ToastContainer`) |
| `components/marketplace/` | Public marketplace components (`PropertyCard`, `PropertyGallery`, `PropertySearchBar`, `PropertyFilters`, `PropertyCategorySelector`, `PriceRangeFilter`, `PropertyStatusIndicator`, `CompanyCard`, `AgentCard`, `EnquiryForm`, `VisitRequestForm`, `PropertyLocationMap`, `SimilarPropertiesSection`) |
| `components/dashboard/` | Recharts & KPI widgets (`KpiCard`, `RevenueChartCard`, `IncomeExpenseChartCard`, `MonthlyActivityChartCard`, `PropertyCategoryChartCard`, `ProjectProgressChartCard`, `RecentActivityTable`, `NotificationsPanel`, `QuickActionsPanel`) |
| `components/divisions/` | Shared division shell (`DivisionShell.tsx`) |
| `components/auth/` | Admin-only employee provisioning (`EmployeeInvitePanel.tsx`) |
| `layouts/` | `PublicLayout`, `AuthLayout`, `DashboardLayout` |
| `pages/` | `public/`, `auth/`, `dashboard/`, `divisions/`, `errors/` |
| `routes/` | `routePaths.ts`, `RouteGuard.tsx`, `index.tsx` (`AppRouter` with `React.lazy`) |
| `store/` | Redux Toolkit `store`, typed hooks (`useAppDispatch`, `useAppSelector`), and 8 domain slices |
| `services/` | `apiClient.ts` (Axios), `endpoints.ts`, `types.ts`, `authService.ts` |
| `hooks/` | `useAuth`, `useNotifications`, `usePagination`, `useDebounce`, `useMediaQuery` |
| `context/` | `ThemeContext`, `NavigationContext` |
| `constants/` | `divisions.ts`, `roles.ts`, `navigation.ts`, `marketplace.ts`, `designTokens.ts` |
| `types/` | Strict TypeScript contracts (`auth`, `user`, `company`, `division`, `property`, `marketplace`, `divisionsOps`, `divisionsPhase6`, `divisionsPhase7`, `common`, `navigation`, `notification`) |
| `mock/` | Isolated mock data for public marketplace, auth demo accounts, dashboards, and `mock/divisions/` |
| `utils/` | `cn.ts`, `format.ts`, `permissions.ts`, `marketplace.ts` |
| `styles/` | `tokens.css` (CSS custom properties), `globals.css` (Tailwind v4 `@theme inline`) |
| `__tests__/` | Vitest integration tests (`platformIntegration.test.ts`) |

---

## 2. Routing & Code Splitting

- All route paths are centralized in `src/routes/routePaths.ts`.
- `src/routes/index.tsx` defines `AppRouter` using three layouts (`PublicLayout`, `AuthLayout`, `DashboardLayout`).
- All 11 division pages are lazy-loaded via `React.lazy` wrapped in `<Suspense fallback={<LoadingIndicator />}>`.
- `/dashboard` uses `DashboardHomeRedirect` to redirect any signed-in user to their category-specific dashboard.

---

## 3. State Management (Redux Toolkit)

Registered in `src/store/index.ts`:
- `auth`: Unified authentication session, user category, role, organization, divisions, subsections, permission rules, JWT token placeholders.
- `marketplace`: Local favourites (`localStorage` persisted) and demo enquiry/visit interaction log.
- `divisions`: Live operational state for Divisions 01–04 and cross-division reducers (`convertEnquiryToLead`, `updateRentalOccupancy`, `verifyAssetPurchase`).
- `divisionsPhase6`: Live operational state for Divisions 05–08 and deduplicated Division 07 ledger engine (`appendDeduplicatedLedger`).
- `divisionsPhase7`: Live operational state for Divisions 09 & 11 (marketing, platform admin, company branches/depts, HR & payroll).
- `notifications`, `ui`, `user`, `company`, `rbac`: Notifications/toasts, sidebar state, and supporting context slices.

---

## 4. Permission & Access Control Pattern

Never rely on hiding sidebar links alone. Always enforce access in **both** places:
1. **Route level (`RouteGuard`):** Pass `allowedCategories`, `requiredDivision`, or `requiredAction` on protected routes.
2. **Component/UI level (`src/utils/permissions.ts`):** Use `hasAnyRole()`, `canAccessDivision()`, and `hasDivisionAction()` before showing approval, create, edit, delete, or admin controls.
3. **Data scoping:** Always scope company queries by `auth.organizationId` (`company_admin` / `company_employee`) and agent queries by assigned/shared records (`independent_agent`).

---

## 5. Styling Conventions

- Design tokens are defined in `src/styles/tokens.css` and mapped into Tailwind v4 via `@theme inline` in `src/styles/globals.css`.
- Brand primary navy (`#0F2942`), secondary bronze (`#B47B38`), crisp surface white (`#FFFFFF`), alabaster background (`#F8FAFC`), and semantic status tokens (`success`, `warning`, `destructive`, `info`).
- Use `cn()` from `@/utils/cn` for conditional class composition and `.tabular-nums` for prices, KPIs, and table metrics.

---

## 6. Testing & Build Process

- **Type-check:** `npm run lint` (`tsc --noEmit`)
- **Automated Tests:** `npm test` (`vitest run`)
- **Production Build:** `npm run build` (`tsc -b && vite build`) — Vite splits vendor chunks (`vendor-react`, `vendor-redux`, `vendor-charts`, `vendor-maps`, `vendor-icons`) and lazy division chunks automatically via `vite.config.ts`.
