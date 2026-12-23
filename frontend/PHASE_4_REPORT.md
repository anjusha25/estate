# PHASE 4 REPORT — DASHBOARDS AND ROLE-BASED ACCESS MANAGEMENT

**Platform:** Keystone Real Estate Management Platform  
**Phase:** Phase 4 — Six Role-Specific Dashboards, Recharts Visualizations, Dynamic RBAC Navigation & Multi-Company Isolation  
**Date:** December 22, 2026

---

## 1. Dashboard Architecture

Phase 4 extends the Phase 1 layout/design system, Phase 2 public marketplace, and Phase 3 unified authentication system with a complete role-based dashboard suite. All internal dashboards share one consistent shell (`DashboardLayout` in `src/layouts/DashboardLayout.tsx`) and are composed from reusable KPI, chart, table, notification, and quick-action components under `src/components/dashboard/`.

Access control is enforced centrally by `RouteGuard` (`src/routes/RouteGuard.tsx`) and `src/utils/permissions.ts` (`hasAnyRole`, `canAccessDivision`, `hasDivisionAction`, `isAccountActive`) rather than relying solely on hiding sidebar links.

---

## 2. Six Dashboard Categories

| # | User Category | Route Path | Dashboard Component |
| --- | --- | --- | --- |
| 1 | Platform Owner / Super Admin | `/platform-admin` | `PlatformOwnerDashboard` (`src/pages/dashboard/PlatformOwnerDashboard.tsx`) |
| 2 | Platform Employee | `/platform-employee` | `PlatformEmployeeDashboard` (`src/pages/dashboard/PlatformEmployeeDashboard.tsx`) |
| 3 | Registered Real Estate Company Admin | `/company-admin` | `CompanyAdminDashboard` (`src/pages/dashboard/CompanyAdminDashboard.tsx`) |
| 4 | Company Employee | `/employee` | `CompanyEmployeeDashboard` (`src/pages/dashboard/CompanyEmployeeDashboard.tsx`) |
| 5 | Independent Agent / Broker | `/agent` | `IndependentAgentDashboard` (`src/pages/dashboard/IndependentAgentDashboard.tsx`) |
| 6 | Customer / Property Owner | `/customer` | `CustomerOwnerDashboard` (`src/pages/dashboard/CustomerOwnerDashboard.tsx`) |

Shared protected dashboard utility pages:
- `/dashboard/profile` — `ProfilePage` (`src/pages/dashboard/ProfilePage.tsx`)
- `/dashboard/settings` — `SettingsPage` (`src/pages/dashboard/SettingsPage.tsx`)
- `/dashboard/permissions` — `RolePermissionManagementPage` (`src/pages/dashboard/RolePermissionManagementPage.tsx`, restricted to `platform_owner` and `company_admin`)

---

## 3. Dashboard Components

Reusable components built under `src/components/dashboard/` using **Recharts** (`recharts`) and the Phase 1 UI kit:

- `KpiCard` — Interactive metric card with icon, trend pill, tabular numerals, and clickable route navigation.
- `RevenueChartCard` — Recharts `AreaChart` with interactive `3M` / `6M` date-range toggle.
- `IncomeExpenseChartCard` — Recharts grouped `BarChart` comparing monthly income vs expenses with `3M` / `6M` toggle.
- `MonthlyActivityChartCard` — Recharts `BarChart` with interactive metric switcher (`deals`, `leads`, `rentals`).
- `PropertyCategoryChartCard` — Recharts Donut `PieChart` with category legend and percentages.
- `ProjectProgressChartCard` — Construction development progress cards with phase, budget, and progress bars.
- `RecentActivityTable` — Searchable activity table with status badges and authorized route links.
- `NotificationsPanel` — Interactive notification widget with unread badges, click-to-read, and mark-all-read.
- `QuickActionsPanel` — Role-filtered functional shortcut panel (no decorative non-functional buttons).

---

## 4. Platform Owner Dashboard

`PlatformOwnerDashboard` (`/platform-admin`) displays:
- **10 Overview KPIs:** Total Registered Companies, Active Companies, Pending Approvals (live count from `getAllRegistrationApplications`), Platform Employees, Total Registered Users, Total Property Listings, Active Listings, Agents & Brokers, Total Transactions, and Platform Revenue.
- **Visualizations & Sections:** Platform Revenue Trend (`RevenueChartCard`), Marketplace Listings by Category (`PropertyCategoryChartCard`), Pending Approval Summary, Subscription Overview (Enterprise / Professional / Starter tiers), Platform Activity Volume (`MonthlyActivityChartCard`), Recent Platform Activities, Quick Actions (including Role & Permission Management), and Platform Notifications.
- **Privacy Boundary:** Displays platform-level governance metrics only without exposing private company operational ledgers.

---

## 5. Platform Employee Dashboard

`PlatformEmployeeDashboard` (`/platform-employee`) adapts dynamically based on the logged-in employee's department, designation, assigned divisions, and permissions:
- **Compliance & Verification Officer (`compliance@keystone.demo`):** Displays pending company reviews, agent verification counts, compliance SLA score, compliance tasks, and links only to `companies`, `agents`, and `operations`.
- **Marketplace Support Specialist (`support@keystone.demo`):** Displays listing moderation queues, weekly approvals, open customer enquiries, and links only to `properties` and `customers`.

---

## 6. Company Admin Dashboard

`CompanyAdminDashboard` (`/company-admin`) scopes all KPIs, charts, projects, and activities strictly by `auth.organizationId` via `COMPANY_DASHBOARD_DATA[orgId]`:
- **Overview KPIs:** Company Properties & Active Listings, Customers & Leads, Sales Volume, Active Rentals, Active Projects, Company Employees, Monthly Income, Monthly Expenses, Net Operating Margin, Partner Agents & Active Campaigns.
- **Visualizations & Sections:** Income vs Expenses chart, Company Property Portfolio donut chart, Construction Project Progress, Sales/Leads/Rentals monthly trend, division summary cards (Sales/CRM, Rentals, Agents, Marketing & HR), Recent Company Activities, Quick Actions (including Company Employee & RBAC Management), and Company Notifications.

---

## 7. Company Employee Dashboard

`CompanyEmployeeDashboard` (`/employee`) renders strictly the widgets, charts, KPIs, and activities permitted by the employee's `organizationId` and `canAccessDivision()` checks:
- **Rental Operations Manager (`rentals@meridian.demo`):** Sees Meridian leases, renewals, available rental units, and Monthly Rental Volume chart — NO finance, HR, or marketing widgets.
- **Finance Analyst (`finance@meridian.demo`):** Sees Meridian income, expenses, pending payout batches, and Income vs Expenses chart — NO rentals or HR widgets.
- **HR & Staff Coordinator (`hr@meridian.demo`):** Sees Meridian staff headcount, onboarding count, and HR activities — NO finance or rentals widgets.
- **Marketing Campaigns Manager (`marketing@meridian.demo`):** Sees active campaigns, marketing leads, syndicated listings, and Lead Generation chart.
- **Harborstone Project Coordinator (`ops@harborstone.demo`):** Sees Harborstone Commercial Group's active construction projects and deal desk items ONLY (strictly isolated from Meridian Urban Realty).

---

## 8. Independent Agent / Broker Dashboard

`IndependentAgentDashboard` (`/agent`) displays:
- Personal verification badge, 6 KPIs (Assigned Properties, Shared Listings, Active Leads, Site Visits, Earned Commission, Pending Payout).
- Commission Overview chart (`RevenueChartCard`), Authorized Partner Companies (clickable links to company profiles), Upcoming Site Visit Schedules, Assigned Property Listings, Shared Partner Listings, Assigned Enquiries/Deals table, Quick Actions, and Notifications.
- Differentiates between `claire.agent@agents.demo` (Meridian partner) and `marcus.broker@agents.demo` (Harborstone & Meridian commercial partner).

---

## 9. Customer / Property Owner Dashboard

`CustomerOwnerDashboard` (`/customer`) displays:
- Personal profile context and active classification badges (`buyer`, `seller`, `tenant`, `landlord`, `property_owner`).
- Live **Saved Properties** synced with Redux `favouritePropertyIds`, **Recently Viewed Properties**, live enquiry/visit counters, **Booking & Transaction History**, Quick Actions, and Notifications.
- **Conditional Capability Sections:**
  - **Owned Properties** & **Property Listing Requests** render for `property_owner`, `seller`, or `landlord` accounts (e.g., `owner.client@customer.demo`).
  - **Rental & Lease Information** renders for `tenant` or `landlord` accounts (e.g., `buyer@customer.demo` and `owner.client@customer.demo`).

---

## 10. Dynamic Sidebar Implementation

Implemented in `DashboardLayout` (`src/layouts/DashboardLayout.tsx`) using centralized division metadata in `src/constants/divisions.ts`:
- Maps all **11 major divisions** (1. Property Marketplace & Listings through 11. Administration & HR Management) with nested subsections.
- Filters divisions dynamically via `hasAnyRole` AND `canAccessDivision`.
- Filters nested subsections so full-scope admins see all division subsections while department employees see only their `assignedSubsections` (e.g., `lease_agreements`, `invoices`, `hr_employees`, `campaigns`).
- Includes interactive Topbar Quick Search (restricted to authorized divisions), Notifications Popover, and Profile Dropdown.

---

## 11. Role and Permission Management

Implemented in `RolePermissionManagementPage` (`/dashboard/permissions`, `src/pages/dashboard/RolePermissionManagementPage.tsx`):
- Protected by `RouteGuard` allowing only `platform_owner` and `company_admin`.
- Supports creating and editing role configurations with Role, Subcategory, Department, Designation, multi-select Assigned Divisions (1–11), comma-separated Assigned Subsections, and granular action checkboxes (`view`, `create`, `edit`, `delete`, `approve`, `export`).
- Enforces strict scope isolation: `platform_owner` manages Platform Employee role configurations (`scope: 'platform'`), while `company_admin` manages ONLY role configurations matching `auth.organizationId` (never seeing platform employees or other companies' staff).
- Integrates `EmployeeInvitePanel` for provisioning scoped employee accounts.

---

## 12. Multi-Company Data Separation

Demonstrated across `src/mock/mockAuthAccounts.ts`, `src/mock/mockDashboardData.ts`, `CompanyAdminDashboard`, `CompanyEmployeeDashboard`, and `RolePermissionManagementPage`:
- **Company A (`comp-meridian` — Meridian Urban Realty):** `admin@meridian.demo` and its 4 department employees (`rentals`, `finance`, `hr`, `marketing`) see only Meridian's Austin/Seattle portfolio, financials, projects, activities, and RBAC templates.
- **Company B (`comp-harborstone` — Harborstone Commercial Group):** `admin@harborstone.demo` and `ops@harborstone.demo` see only Harborstone's Boston/Chicago commercial/industrial portfolio, financials, projects, and RBAC templates.
- **Cross-Company & Cross-Division Blocking:** Direct URL navigation to unauthorized workspaces or divisions redirects to `/unauthorized` (`UnauthorizedPage`).

---

## 13. Demo Account Testing

All accounts use demo passphrase **`Demo@2026!`** on `/auth/login`:

- **Platform Owner:** `owner@keystone.demo` → `/platform-admin` (all 11 divisions, platform RBAC)
- **Platform Employees:** `compliance@keystone.demo` & `support@keystone.demo` → `/platform-employee` (different KPIs, tasks, and sidebar divisions)
- **Company A Admin (Meridian):** `admin@meridian.demo` → `/company-admin` (Meridian tenant data + Meridian RBAC)
- **Company B Admin (Harborstone):** `admin@harborstone.demo` → `/company-admin` (Harborstone tenant data + Harborstone RBAC)
- **Company A Employees:** `rentals@meridian.demo`, `finance@meridian.demo`, `hr@meridian.demo`, `marketing@meridian.demo` → `/employee` (each sees only their department's KPIs, charts, and sidebar divisions)
- **Company B Employee:** `ops@harborstone.demo` → `/employee` (Harborstone construction & deal desk only)
- **Independent Agents / Brokers:** `claire.agent@agents.demo` & `marcus.broker@agents.demo` → `/agent`
- **Customers / Property Owners:** `buyer@customer.demo` & `owner.client@customer.demo` → `/customer`

---

## 14. Responsive Testing

Dashboard layouts and widgets use responsive Tailwind CSS grids (`sm`, `md`, `lg`) and Recharts `ResponsiveContainer`:
- Desktop sidebar collapses between full (`16rem`) and icon-rail (`4.5rem`) widths; mobile/tablet uses a slide-over navigation drawer.
- KPI grids adapt from 1 column (mobile) to 2 (tablet) and 4–6 columns (desktop).
- Charts wrap in `ResponsiveContainer width="100%" height="100%"` and activity tables scroll horizontally on narrow viewports.
- Topbar notifications popover and profile dropdown stay anchored within viewport bounds.

---

## 15. Completed Features

- All 6 role-specific dashboards with Recharts visualizations (`AreaChart`, `BarChart`, `PieChart`) and interactive date/metric filters.
- Dynamic permission-driven sidebar with 11 divisions and authorized expandable subsections.
- Topbar quick search, notifications popover, profile dropdown, `ProfilePage`, and `SettingsPage`.
- Tenant-isolated `RolePermissionManagementPage` for creating/editing role configurations and employee invitations.
- Multi-company data separation verified with Company A (`comp-meridian`) and Company B (`comp-harborstone`) accounts.
- Full TypeScript compilation (`tsc -b`), Vite production build (`vite build`), and preview server HTTP 200 verification across all 9 Phase 4 dashboard routes.

---

## 16. Incomplete Features

By design for Phase 4 scope, the detailed operational CRUD modules for the 11 business divisions remain placeholder pages (`DivisionPlaceholderPage`) and will be implemented in subsequent phases alongside Django REST Framework API integration.

---

## 17. Remaining Issues

- **Production JS bundle size:** Adding Recharts brought the single entry chunk to `1,383.58 kB` minified (`387.63 kB` gzipped). Implementing route-level `React.lazy` code splitting and Vite `manualChunks` (separating `recharts`, `leaflet`, and `react` vendor chunks) is recommended in a future optimization pass.
- **Frontend mock persistence:** Role edits and employee creations currently persist in local frontend state/storage and will be backed by Django REST Framework RBAC endpoints in the backend phase.
