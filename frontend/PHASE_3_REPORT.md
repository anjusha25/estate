# PHASE 3 REPORT — AUTHENTICATION AND REGISTRATION SYSTEM

**Platform:** Keystone Real Estate Management Platform  
**Phase:** Phase 3 — Unified Authentication, Registration, RBAC & Route Protection (Frontend Mock Auth)  
**Date:** December 22, 2026

---

## 1. Authentication Overview

Phase 3 implements one unified frontend authentication and registration system serving all six main user categories on top of the Phase 1 foundation and Phase 2 public website/property marketplace. Authentication logic is decoupled from UI pages in `src/services/authService.ts`, `src/hooks/useAuth.ts`, `src/utils/permissions.ts`, and Redux Toolkit (`src/store/slices/authSlice.ts`).

The system automatically identifies each signed-in user's category, organization, role, subcategory, department, assigned divisions/subsections, permissions, and account status—redirecting active users to their appropriate dashboard (or back to their originally requested property/page) while blocking non-active accounts.

---

## 2. Common Login Implementation

- **Route:** `/auth/login` (`LoginPage` in `src/pages/auth/LoginPage.tsx`)
- **Single Login Form:** One common login form for all 6 user categories with **no role selector** and **no separate division/department login pages**.
- **Fields & Controls:** Email or Username input, Password input with show/hide visibility toggle, Remember Me checkbox (`localStorage` vs `sessionStorage` persistence), Forgot Password link, Sign In button, Registration Hub link, and Registration Status lookup link.
- **Validation & Feedback:** Inline field validation, invalid credential error banner, and distinct status alerts for `pending`, `rejected`, `suspended`, and `disabled` accounts (including application reference links where applicable).
- **Automatic Routing:** Calls `authenticateUser()` in `src/services/authService.ts`, dispatches `setAuthenticatedSession`, syncs user/RBAC slices, and navigates either to `?redirect=...` (when returning from a public property/favourites/protected route) or to the category's default dashboard via `getDashboardPathForCategory()`.

---

## 3. Six User Categories

Defined in `src/types/user.ts` and `src/constants/roles.ts`:

| # | Category Code | Display Name | Default Dashboard Route | Self-Registration |
| --- | --- | --- | --- | --- |
| 1 | `platform_owner` | Platform Owner / Super Admin | `/platform-admin` | No (Seeded / Governance) |
| 2 | `platform_employee` | Platform Employee | `/platform-employee` | No (Created by Platform Owner) |
| 3 | `company_admin` | Registered Real Estate Company Admin | `/company-admin` | Yes (`/auth/register/company`, Pending Approval) |
| 4 | `company_employee` | Company Employee | `/employee` | No (Created by Company Admin) |
| 5 | `independent_agent` | Independent Agent / Broker | `/agent` | Yes (`/auth/register/agent`, Pending Verification) |
| 6 | `customer_owner` | Customer / Property Owner | `/customer` | Yes (`/auth/register/customer`, Instant Active) |

---

## 4. Registration Workflows

- **Registration Hub** (`/auth/register` — `RegisterHubPage`): Presents the three public self-registration workflows and explicitly informs visitors that Platform Employees and Company Employees do not self-register.
- **Company Registration** (`/auth/register/company` — `CompanyRegisterPage`): Captures company name, registration number, company type, email, phone, office address, state & district, optional website, company logo file metadata, authorized representative details, username, password/confirm password, and supporting document filenames. Creates a `pending` company registration record with an `APP-COMP-2026-XXXX` reference number and blocks dashboard access until Platform Owner approval.
- **Independent Agent / Broker Registration** (`/auth/register/agent` — `AgentRegisterPage`): Captures full name, email, phone, address, years of experience, multi-select service locations, agent or broker category (`independent_agent` / `licensed_broker`), identification type & number, documents, profile image metadata, and credentials. Sets verification status to `pending` with an `APP-AGT-2026-XXXX` reference number.
- **Customer / Property Owner Registration** (`/auth/register/customer` — `CustomerRegisterPage`): Captures full name, email, phone, address, username, password/confirm password, and multi-select classifications (`buyer`, `seller`, `tenant`, `landlord`, `property_owner`) on one unified account. Activates immediately for login.
- **Registration Status Lookup** (`/auth/registration-status` — `RegistrationStatusPage`): Looks up any seeded or newly registered application by reference number, email, or username.

---

## 5. Employee Account Creation Workflows

Implemented in `EmployeeInvitePanel` (`src/components/auth/EmployeeInvitePanel.tsx`) and `createInvitedEmployeeAccount()` (`src/services/authService.ts`):

- **Platform Employees (Platform Owner Only):** Accessible inside `/platform-admin` for `platform_owner`. Captures employee name, employee ID, email, phone, department, designation, role, assigned responsibilities, CRUD/workflow permissions, and account status. Stored under `org-keystone-platform` (`Keystone Platform Operations`).
- **Company Employees (Company Admin Only):** Accessible inside `/company-admin` for `company_admin`. Captures employee name, employee ID, email, phone, department, designation, role, assigned division, assigned subsection, CRUD/workflow permissions, and account status. Bound strictly to the Company Admin's `organizationId` and never granted platform-level access.

---

## 6. Role and Subcategory Structure

Every `AuthSessionUser` carries:
- `userCategory` (1 of 6 main categories)
- `role` (e.g., `Platform Verification Officer`, `Rental Operations Manager`, `Finance Analyst`, `Independent Commercial Broker`)
- `subcategory` (e.g., `super_admin`, `company_and_agent_verification`, `listing_moderation`, `rental_management`, `accounts_and_payouts`, `independent_agent`, `licensed_broker`, `buyer_tenant`, `property_owner_landlord`)
- `department` and `designation` (for platform & company employees)
- `organizationId` and `organizationName` (keeping Platform Operations, each Company, Independent Agents, and Customers cleanly separated)
- `customerClassifications` (multi-capability array for `customer_owner`)

---

## 7. Permission Management

Defined in `src/types/auth.ts` (`PermissionRule`, `PermissionAction`) and enforced centrally via `src/utils/permissions.ts`:

- **Supported Actions:** `view`, `create`, `edit`, `delete`, `approve`, `export`.
- **Supported Scopes:** `all`, `organization`, `assigned`, `own`.
- **Granular Division & Subsection Control:**
  - `canAccessDivision(auth, divisionId)` checks assigned divisions and permission rules.
  - `hasDivisionAction(auth, divisionId, action)` checks specific CRUD/approval/export actions.
  - Example enforced in demo accounts: `rentals@meridian.demo` has access to `rentals` and `properties` (read) and is blocked from `/divisions/finance` and `/divisions/employees`; `finance@meridian.demo` has access to `finance` and is blocked from `/divisions/employees` and `/divisions/rentals`; independent agents have `assigned`/`own` scopes only.

---

## 8. Authentication State Structure

Managed in Redux Toolkit (`src/store/slices/authSlice.ts`):

- `isAuthenticated`, `isInitialized`, `status`, `rememberMe`, `error`
- `userId`, `username`, `userName`, `email`
- `userCategory`, `role`, `subcategory`, `department`, `designation`
- `organizationId`, `organizationName`
- `assignedDivisions`, `assignedSubsections`
- `permissions` (`PermissionRule[]`), `permissionCodes` (`string[]`)
- `accountStatus`, `customerClassifications`
- `tokens` (`accessToken`, `refreshToken`, `expiresAt` — mock JWT structure ready for Django SimpleJWT)

Hydrates automatically from `localStorage` (when Remember Me is enabled) or `sessionStorage` on page load. `src/App.tsx` wires `registerApiAuthProviders` to inject `Authorization: Bearer <token>` and `X-Company-ID: <organizationId>` headers into `apiClient`.

---

## 9. Protected Route Implementation

Implemented in `RouteGuard` (`src/routes/RouteGuard.tsx`) and applied across all internal routes in `src/routes/index.tsx`:

1. Verifies `auth.isAuthenticated` and `isAccountActive(auth)` (blocks `pending`, `rejected`, `suspended`, `disabled`); unauthenticated requests redirect to `/auth/login?redirect=<encodedPath>`.
2. Verifies `allowedCategories` via `hasAnyRole()`.
3. Verifies `requiredDivision` and `requiredAction` via `canAccessDivision()` and `hasDivisionAction()`.
4. Unauthorized access redirects to `/unauthorized` (`UnauthorizedPage`, `src/pages/errors/UnauthorizedPage.tsx`) with contextual reason and navigation back to the user's own dashboard or public site.
5. `DashboardLayout` also filters sidebar navigation dynamically using `hasAnyRole` and `canAccessDivision`, ensuring UI navigation and route-level protection stay aligned without relying on sidebar hiding alone.

---

## 10. Password Reset Workflow

- **Forgot Password** (`/auth/forgot-password` — `ForgotPasswordPage`): Validates email, calls `requestPasswordResetDemo()`, displays confirmation, and provides a demo reset link with a generated token.
- **Reset Password** (`/auth/reset-password` — `ResetPasswordPage`): Reads token/email query params, enforces password rules (minimum 8 characters, at least one uppercase letter and one number, matching confirmation), shows/hides password, and displays a demo completion message.

---

## 11. Account Status Handling

Supported statuses across `authService.ts`, `LoginPage`, and `RouteGuard`:

- **`active`**: Full access to authorized dashboard and assigned divisions.
- **`pending`**: Login blocked with amber **Account Pending Approval** banner and link to `/auth/registration-status?ref=...`.
- **`rejected`**: Login blocked with red **Application Rejected** banner and reference number.
- **`suspended`**: Login blocked with red **Account Suspended** banner.
- **`disabled`**: Login blocked with red **Account Disabled** banner.

---

## 12. Demo Account Credentials

All seeded accounts in `src/mock/mockAuthAccounts.ts` use the demo passphrase **`Demo@2026!`** (fictional data only; not production credentials):

| User Category | Role / Subcategory | Email | Username | Status | Expected Result |
| --- | --- | --- | --- | --- | --- |
| Platform Owner | Super Admin | `owner@keystone.demo` | `owner.super` | `active` | Redirects to `/platform-admin` (all 11 divisions + Platform Employee creation) |
| Platform Employee | Verification Officer | `compliance@keystone.demo` | `plat.compliance` | `active` | Redirects to `/platform-employee` (`companies`, `agents`, `operations`) |
| Platform Employee | Marketplace Support | `support@keystone.demo` | `plat.support` | `active` | Redirects to `/platform-employee` (`properties`, `customers`) |
| Company Admin | Meridian Urban Realty | `admin@meridian.demo` | `meridian.admin` | `active` | Redirects to `/company-admin` (company divisions + Company Employee creation) |
| Company Employee | Rental Manager | `rentals@meridian.demo` | `meridian.rentals` | `active` | Redirects to `/employee` (`rentals`, `properties` only; blocked from `finance`/`employees`) |
| Company Employee | Finance Analyst | `finance@meridian.demo` | `meridian.finance` | `active` | Redirects to `/employee` (`finance` only; blocked from `rentals`/`employees`) |
| Independent Agent | Independent Agent | `claire.agent@agents.demo` | `claire.agent` | `active` | Redirects to `/agent` (`properties`, `customers`, `transactions`, `agents`) |
| Independent Agent | Licensed Broker | `marcus.broker@agents.demo` | `marcus.broker` | `active` | Redirects to `/agent` (`properties`, `customers`, `transactions`, `agents`, `finance:view`) |
| Customer / Owner | Buyer & Tenant | `buyer@customer.demo` | `alex.buyer` | `active` | Redirects to `/customer` (`buyer`, `tenant`) |
| Customer / Owner | Owner, Landlord & Seller | `owner.client@customer.demo` | `hannah.owner` | `active` | Redirects to `/customer` (`property_owner`, `landlord`, `seller`) |
| Company Admin | Pending Company | `pending.company@demo.example` | `pending.comp` | `pending` | Blocked at login (`APP-COMP-2026-0412`) |
| Independent Agent | Pending Agent | `pending.agent@demo.example` | `pending.agent` | `pending` | Blocked at login (`APP-AGT-2026-0198`) |
| Company Admin | Rejected Company | `rejected.company@demo.example` | `rejected.comp` | `rejected` | Blocked at login (`APP-COMP-2026-0301`) |
| Company Employee | Suspended Staff | `suspended@demo.example` | `suspended.user` | `suspended` | Blocked at login (Suspended message) |
| Customer / Owner | Disabled Customer | `disabled@demo.example` | `disabled.user` | `disabled` | Blocked at login (Disabled message) |

---

## 13. Testing Results

- **TypeScript Strict Compilation (`tsc -b`):** Passed with 0 errors.
- **Production Build (`vite build`):** Passed in 10.46s (`dist/index.html`, CSS `61.46 kB`, JS `814.96 kB`).
- **Preview Server Route Verification (`vite preview` on `127.0.0.1:4174`):** Verified HTTP 200 responses across all 14 Phase 3 routes (`/auth/login`, `/auth/register`, `/auth/register/company`, `/auth/register/agent`, `/auth/register/customer`, `/auth/registration-status`, `/auth/forgot-password`, `/auth/reset-password`, `/unauthorized`, `/platform-admin`, `/company-admin`, `/employee`, `/agent`, `/customer`).
- **Public Website Integration:** Verified `PublicLayout` header login/register/dashboard/logout states, `EnquiryForm` and `VisitRequestForm` `?redirect=` return-to-property links and authenticated prefill, and `FavouritesPage` sign-in return flow.

---

## 14. Completed Features

- Common login page without role selector, with automatic category/organization/role/permission detection and status blocking.
- Company, Independent Agent/Broker, and Customer/Property Owner registration workflows plus Registration Status lookup page.
- Admin-only Platform Employee and Company Employee creation/invitation workflows with strict organization isolation.
- Flexible RBAC permission model (`view`, `create`, `edit`, `delete`, `approve`, `export`, scopes, divisions, subsections).
- Redux Toolkit `authSlice` with Remember Me (`localStorage`) and session (`sessionStorage`) persistence.
- `RouteGuard` and `UnauthorizedPage` (403) protecting all workspaces and 11 division routes.
- Forgot Password and Password Reset demo workflows.
- Seamless Phase 2 public website & marketplace integration (header auth controls, return-to-property login redirect, logout to `/`).

---

## 15. Incomplete Features

Scheduled for later phases per project plan:
- Full operational dashboards for all 6 user categories and the 11 business divisions.
- Live Platform Owner approval UI in Division 11 for approving/rejecting pending company and agent registrations.
- Real server-side authentication, password hashing, email delivery, and JWT refresh rotation.

---

## 16. Remaining Issues

- **Production JS bundle size:** Vite reports a chunk-size advisory (`814.96 kB` minified / `234.75 kB` gzipped) because routes and Leaflet are currently bundled into one entry chunk. Route-based code splitting with `React.lazy` is recommended in a future optimization pass.
- **Mock frontend security boundary:** As documented throughout the code and UI, mock authentication and `localStorage`/`sessionStorage` persistence are strictly for frontend demonstration and do not provide production security.

---

## 17. Future Backend Integration Requirements

When connecting to the Python / Django / Django REST Framework / PostgreSQL backend:
1. Replace `authService.ts` mock functions with calls to `apiClient` endpoints defined in `src/services/endpoints.ts` (`/auth/token/`, `/auth/token/refresh/`, `/auth/logout/`, `/auth/me/`, `/auth/password-reset/`).
2. Implement server-side password hashing (Argon2/PBKDF2), JWT access/refresh token issuance and rotation (e.g., `djangorestframework-simplejwt`), and HTTP-only cookie or secure token refresh handling.
3. Enforce multi-tenant organization isolation (`organizationId`) and division/subsection/action permissions on every DRF viewset and queryset—never trusting frontend route guards alone.
4. Handle file uploads (company logos, verification documents, agent IDs/licenses) via multipart form endpoints and object storage.
5. Connect transactional email delivery for password reset tokens, employee invitations, and company/agent approval notifications.
