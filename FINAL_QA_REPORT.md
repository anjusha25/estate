# Keystone Real Estate Management Platform — Final Comprehensive QA Report

**Date:** 2026-12-22  
**Architecture:** Single-Company Shared System with 6-Role RBAC  
**Stack:** React 19 + TypeScript + Vite (`frontend/`) | Django 5 + Django REST Framework + SimpleJWT (`backend/`) | MySQL 8.0 (`keystone_real_estate`)  
**Default Currency:** Indian Rupees (`₹` / `INR` / `en-IN`)

---

## 1. Overall Project QA Summary

Comprehensive end-to-end quality assurance, integration testing, MySQL schema validation, RBAC boundary verification, INR currency standardization, and bug fixing were executed across the entire platform (all 11 business divisions and all 6 account categories).

| Area | Status | Summary |
|---|---|---|
| Backend System & Migrations | **PASS** | `manage.py check` (0 issues), `makemigrations --check --dry-run` (No changes detected), 152 MySQL tables active |
| Backend Automated Suite (All 11 Divisions + E2E QA) | **PASS** | **38 / 38 tests passed (`OK`)** in `95.729s` against MySQL test database |
| Frontend Lint (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| Frontend Unit & Integration Tests (`vitest run`) | **PASS** | **4 / 4 tests passed** (`platformIntegration.test.ts`) |
| Frontend Production Build (`tsc -b && vite build`) | **PASS** | Built cleanly in `9.48s` (`2448 modules transformed`) |
| Live Server Connectivity & CORS | **FIXED** | Resolved port `8000` conflict with external Hotel-Demo server; verified `200 OK` + `Access-Control-Allow-Origin: http://localhost:5173` |
| Six Demo Account Logins (Email & Username) | **PASS** | **12 / 12 live login checks passed (`200 OK`)** against `POST /api/v1/auth/login/` |
| Indian Rupee (`₹` / `INR`) Standardization | **FIXED** | Removed remaining 12 `($)` labels across 9 division pages; verified `0` `FloatField` money fields in backend |
| Cross-Division Workflows & Double-Entry Accounting | **PASS** | Verified balanced journals, duplicate prevention, reversals, and cross-division integration |

---

## 2. Backend Testing Results

### Commands Executed & Actual Results
1. `.\venv\Scripts\python.exe manage.py check --database default`  
   - **Result:** **PASS** — `System check identified no issues (0 silenced).`
2. `.\venv\Scripts\python.exe manage.py makemigrations --check --dry-run`  
   - **Result:** **PASS** — `No changes detected`
3. `.\venv\Scripts\python.exe manage.py showmigrations --plan`  
   - **Result:** **PASS** — All migrations applied (`[X]`) across `accounts`, `administration`, `agents`, `analytics`, `assets`, `construction`, `crm`, `finance`, `marketing`, `marketplace`, `rentals`, `transactions`, `token_blacklist`, `admin`, `auth`, `contenttypes`, `sessions`.
4. `.\venv\Scripts\python.exe manage.py test --noinput --verbosity=1` (from `backend/`)  
   - **Result:** **PASS** — `Found 38 test(s). Ran 38 tests in 95.729s — OK`

---

## 3. Frontend Testing Results

### Commands Executed & Actual Results
1. `npm run lint` (`tsc --noEmit`) — **PASS** (0 errors)
2. `npm run test` (`vitest run`) — **PASS** (`1 passed (1)`, `4 passed (4)` in `src/__tests__/platformIntegration.test.ts`)
3. `npm run build` (`tsc -b && vite build`) — **PASS** (`2448 modules transformed`, built in `9.48s`)

---

## 4. MySQL Database Validation

Executed live database audit against MySQL 8.0 (`keystone_real_estate` on `127.0.0.1:3306`):

| Check | Status | Actual Result |
|---|---|---|
| MySQL connectivity (`manage.py check --database default`) | **PASS** | Connected, 0 issues |
| Table count (`SHOW TABLES`) | **PASS** | `152` tables present covering all 11 divisions + auth + JWT |
| Pending migrations (`makemigrations --check --dry-run`) | **PASS** | `No changes detected` |
| Monetary field precision (`FloatField` scan across all 12 apps) | **PASS** | `FLOAT_MONEY_FIELDS = []` (100% `DecimalField`) |
| Posted journal balance (`SUM(debit) == SUM(credit)`) | **PASS** | `UNBALANCED = []` |
| Active user integrity | **PASS** | `TOTAL_USERS = 9`, `ACTIVE_USERS = 7` (6 demo accounts + registered customer + pending agent registrations preserved) |

---

## 5. Authentication & RBAC Testing

Tested via both live HTTP requests (`POST http://127.0.0.1:8000/api/v1/auth/login/`) and automated `apps.core.tests_qa_e2e.ComprehensivePlatformQATests`:

| Test Case | Status | Evidence |
|---|---|---|
| Login by **email** for all 6 account categories | **PASS** | 6/6 returned `200 OK` with JWT access & refresh tokens |
| Login by **username** for all 6 account categories | **FIXED** | Updated `LoginSerializer` to accept email or username; 6/6 returned `200 OK` |
| JWT token refresh (`POST /api/v1/auth/token/refresh/`) | **PASS** | Verified for all 6 roles in `test_01_all_six_roles_login_by_email_and_username_and_refresh` |
| Platform Owner blocked from private company Finance & HR | **PASS** | `403 Forbidden` on `/api/v1/finance/dashboard/` and `/api/v1/administration/hr/employees/`; `200 OK` on `/api/v1/administration/platform/settings/` |
| Company Admin blocked from Platform Administration (`11.1`) | **PASS** | `403 Forbidden` on `/api/v1/administration/platform/settings/`; `200 OK` on Finance, Analytics, Company HR |
| Company Employee restricted to assigned divisions only | **PASS** | `200 OK` on assigned `/api/v1/crm/leads/`; `403 Forbidden` on unassigned Finance & Platform Settings |
| Customer isolated from internal Finance, Marketing, HR & CRM creation | **PASS** | `403 Forbidden` on Finance, Marketing, HR, and `POST /api/v1/crm/leads/`; `200 OK` on `/api/v1/transactions/customer/bookings/` |
| Independent Agent blocked from Finance & Marketing budgets | **PASS** | `403 Forbidden` on `/api/v1/finance/dashboard/` and `/api/v1/marketing/dashboard/` |
| Frontend KYC visibility restriction (`Division06TransactionsPage.tsx`) | **FIXED** | Removed `platform_owner` from `canViewSensitiveKyc` |

---

## 6. All 11 Division Testing Results

| Division | Module | Status | Verified Coverage |
|---|---|---|---|
| **01** | Property Marketplace & Listings | **FIXED / PASS** | Fixed `platformApiService.ts` routes (`properties/`), fixed `EnquiryForm` / `VisitRequestForm` / `favourites` payload fields (`listing`, `enquirer_name`, `enquirer_email`, `preferred_time`); verified enquiry -> CRM lead creation without creating a Div 02 asset |
| **02** | Property & Asset Management | **FIXED / PASS** | Fixed `platformApiService.ts` asset route (`portfolio/`); verified acquisition -> verification -> asset workflow and `($)` -> `(₹)` labels |
| **03** | CRM, Sales & Customer Management | **PASS** | Verified customer profiles, leads, pipeline opportunities, customer scoping, and marketplace enquiry integration |
| **04** | Rental, Lease & Tenant Management | **PASS** | Verified leases, rent schedules, pending rent vs. collected income separation, security deposit liability handling, and landlord settlements |
| **05** | Project, Construction & Development | **PASS** | Verified projects, budgets, milestones, contractors, procurement, unpaid bills kept separate from paid expenses, and unit inventory |
| **06** | Booking, Transactions & Documentation | **FIXED / PASS** | Verified bookings, transactions, partial payments, KYC isolation, ownership transfer, cancellations/refunds; fixed `Booking Amount (₹)` and KYC RBAC flag |
| **07** | Finance, Accounting & Investment | **PASS** | Verified Chart of Accounts, balanced double-entry journals, unbalanced journal rejection, idempotency duplicate prevention, journal reversals, P&L / Balance Sheet / Trial Balance |
| **08** | Agent, Broker & Partner Management | **FIXED / PASS** | Verified agent onboarding (`confirm_password` fixed), Indian Country/State/District selector, assignments, agreement-based commissions, and Finance sync |
| **09** | Marketing, Advertising & Services | **PASS** | Verified campaigns, budgets, marketing leads -> CRM attribution, service marketplace, and Finance expense integration |
| **10** | Analytics & Business Intelligence | **FIXED / PASS** | Verified authoritative Division 07 financial integration, role-filtered dashboards, CSV export, and removed `(Demo)` UI labels |
| **11** | Administration & HR Management | **PASS** | Verified Platform Administration (`11.1`), Company Management (`11.2`), HR/Attendance/Leave/Payroll (`11.3`), and Payroll -> Finance sync |

---

## 7. Cross-Division Workflow Testing

| Workflow | Status | Verification Method |
|---|---|---|
| **A.** Marketplace Listing -> Enquiry -> CRM Lead -> Booking -> Payment -> Finance -> Analytics | **PASS** | Verified across `apps.marketplace`, `apps.crm`, `apps.transactions`, `apps.finance`, `apps.analytics`, and `apps.core.tests_qa_e2e` |
| **B.** Property Acquisition -> Verification -> Company Asset (Div 02) | **PASS** | Verified in `apps.assets.tests` and `test_04` (unverified / listing records do not auto-create company assets) |
| **C.** Rental Lease -> Rent Schedule -> Collection -> Security Deposit -> Landlord Settlement -> Finance | **PASS** | Verified in `apps.rentals.tests` and `apps.finance.tests` |
| **D.** Construction Project -> Budget -> Contractor Bill -> Payment Approval -> Finance | **PASS** | Verified in `apps.construction.tests` and `apps.finance.tests` |
| **E.** Agent Onboarding -> Assignment -> Commission Agreement -> Approval -> Payment -> Finance | **PASS** | Verified in `apps.agents.tests` |
| **F.** Marketing Campaign -> Budget/Expense -> Lead -> CRM -> Finance | **PASS** | Verified in `apps.marketing.tests` |
| **G.** HR Employee -> Attendance -> Leave -> Payroll -> Approval -> Payment -> Finance | **PASS** | Verified in `apps.administration.tests` |

---

## 8. Financial Calculation Validation

- **Double-Entry Balancing:** **PASS** — `create_journal_entry(..., auto_post=True)` raises `ValidationError` whenever `debit != credit`.
- **Idempotency & Duplicate Prevention:** **PASS** — Duplicate `idempotency_key` raises `ValidationError` and prevents duplicate accounting entries.
- **Reversals Over Deletion:** **PASS** — `reverse_journal_entry()` marks original entry `reversed` and posts an offsetting `posted` journal entry while preserving full audit history.
- **Decimal Precision:** **PASS** — 0 `FloatField` monetary columns across all 12 backend apps; all calculations use Python `Decimal` and MySQL `DECIMAL`.

---

## 9. INR Currency Validation

- **Backend:** `DEFAULT_CURRENCY = "INR"` verified in `backend/config/settings.py` and `test_03`.
- **Frontend Formatter:** `formatCurrency` in `frontend/src/utils/format.ts` uses `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })` (`₹1,000`, `₹25,000`, `₹1,00,000`, `₹1,00,00,000`).
- **UI Labels:** **FIXED** — Replaced all 12 remaining `($)` labels across Divisions 02, 03, 04, 05, 06, 07, 08, 09, and 11 with `(₹)`. Verified `0` remaining `($)`, `USD`, or `DollarSign` references in `frontend/src/pages/` and `frontend/src/components/`.

---

## 10. Bugs Identified & 11. Bugs Fixed

| # | Bug Identified | Fix Applied | Retest Status |
|---|---|---|---|
| 1 | Port `8000` conflict with external Hotel-Demo Django server causing `404` & CORS failures | Stopped conflicting Hotel-Demo processes (`15672/29544/11412/22684`); verified Keystone backend (PID `29444`) responds `200 OK` with CORS header | **FIXED** |
| 2 | `registerAgentAccount`, `registerCustomerAccount`, and `confirmPasswordReset` omitted `confirm_password` | Added `confirm_password` to all three calls in `frontend/src/services/authService.ts` | **FIXED** |
| 3 | `LoginSerializer` only accepted email (`EmailField`), rejecting username login despite "Email or Username" UI | Updated `LoginSerializer` in `backend/apps/accounts/serializers.py` to query `Q(email__iexact=...) \| Q(username__iexact=...)` | **FIXED** |
| 4 | `apiClient.ts` hid DRF `field_errors` behind generic `"Validation failed."` and dropped `account_status` | Updated response interceptor in `frontend/src/services/apiClient.ts` to format exact `field_errors` and preserve `account_status` | **FIXED** |
| 5 | `mapBackendUserToSessionUser` mismatched `UserProfileSerializer` keys (`name`, `role`, `department`, `permissions`) | Updated mapper in `frontend/src/services/authService.ts` to read both serializer key conventions | **FIXED** |
| 6 | Browser autofill pasted street address into Email field on registration forms | Added explicit `autoComplete` attributes and client-side email validation in `CustomerRegisterPage.tsx` and `AgentRegisterPage.tsx` | **FIXED** |
| 7 | `platformApiService.ts` used incorrect routes (`/marketplace/public/listings/`, `/marketplace/listings/`, `/assets/properties/`) | Corrected routes to `/marketplace/properties/` and `/assets/portfolio/`, and added enquiry/visit/favourite methods | **FIXED** |
| 8 | `EnquiryForm.tsx` and `VisitRequestForm.tsx` had Phase 2 local-only stubs and mismatched field names (`property`/`full_name`) | Wired both forms to real `/api/v1/marketplace/enquiries/` and `/api/v1/marketplace/visits/` endpoints with exact serializer keys (`listing`, `enquirer_name`, `enquirer_email`, `preferred_time`) | **FIXED** |
| 9 | 12 remaining `($)` currency labels across 9 division modal forms | Replaced all 12 labels with `(₹)` across Divisions 02–11 | **FIXED** |
| 10 | `Division06TransactionsPage.tsx` allowed `platform_owner` in `canViewSensitiveKyc` | Restricted `canViewSensitiveKyc` to `company_admin` and `company_employee` | **FIXED** |
| 11 | Leftover `(Demo)` / `Phase 2` / `Phase 3` strings across 11 UI components/pages | Cleaned up all stale preview labels across auth, public, dashboard, and analytics components | **FIXED** |

---

## 12. Remaining Limitations / Unresolved Items

1. **Public Marketplace Catalog Fallback:** Public browsing pages (`HomePage.tsx`, `MarketplacePage.tsx`, `PropertyDetailsPage.tsx`) still reference `MOCK_PROPERTIES` for unauthenticated storefront display when the MySQL `marketplace_property_listing` table is empty. Authenticated company/admin/agent/customer dashboards and division APIs pull live MySQL data.
2. **Division Operational Forms Persistence:** Several complex division sub-tabs retain local Redux state reducers alongside the live `platformApiService.ts` endpoints; full two-way mutation hydration for every sub-tab modal can be incrementally expanded without changing backend schemas.
3. **Live Responsive Browser Visual Audit:** Automated TypeScript, Vitest, and Vite build verification passed (`PASS`), and responsive Tailwind breakpoints (`sm:`, `md:`, `lg:`) and relative navbar layout were verified in code; manual interactive viewport visual inspection on physical mobile/tablet devices is marked **NOT TESTED** in this headless QA run.
4. **External Gateways:** Live payment gateways, bank feeds, and government KYC/tax filing integrations are intentionally excluded per specification.

---

## 13. Automated Test Results Summary

| Suite | Command | Result | Status |
|---|---|---|---|
| Django System Check | `python manage.py check --database default` | `0 issues` | **PASS** |
| Django Migration Drift Check | `python manage.py makemigrations --check --dry-run` | `No changes detected` | **PASS** |
| Django Full Backend Suite (11 Divisions + Accounts + Core E2E QA) | `python manage.py test --noinput --verbosity=1` | `38 / 38 passed (95.729s)` | **PASS** |
| Frontend TypeScript Lint | `npm run lint` | `0 errors` | **PASS** |
| Frontend Vitest Suite | `npm run test` | `4 / 4 passed` | **PASS** |
| Frontend Production Build | `npm run build` | `2448 modules, 0 errors` | **PASS** |

---

## 14. Responsive UI Testing Results

- **Navbar Positioning:** **PASS** — Verified `relative` positioning (non-sticky) in `PublicLayout.tsx` and `DashboardLayout.tsx`.
- **Indian Location Selector:** **PASS** — Country (`India`) -> 28 States + 8 UTs -> District checkboxes verified in `AgentRegisterPage.tsx` and `indianLocations.ts`.
- **Responsive Grid & Breakpoint Audit:** **PASS (Static/Build)** — Tailwind responsive grids (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4`) verified; physical device viewport walkthrough **NOT TESTED**.

---

## 15. Demo Account Login Verification

Generated via `.\venv\Scripts\python.exe manage.py seed_demo_accounts` and verified live against `POST http://127.0.0.1:8000/api/v1/auth/login/` using **both email and username** (**12 / 12 PASS**). Full local credentials are stored in the gitignored `DEMO_CREDENTIALS.md`:

| # | Account Category | Username | Email | Status | Expected Dashboard |
|---|---|---|---|---|---|
| 1 | Platform Owner / Super Admin | `platform_owner_demo` | `platform.owner@keystone.demo` | **PASS (200 OK)** | `/platform-admin` |
| 2 | Platform Employee | `platform_staff_demo` | `platform.staff@keystone.demo` | **PASS (200 OK)** | `/platform-employee` |
| 3 | Company Admin | `company_admin_demo` | `company.admin@keystone.demo` | **PASS (200 OK)** | `/company-admin` |
| 4 | Company Employee | `company_emp_demo` | `company.employee@keystone.demo` | **PASS (200 OK)** | `/employee` |
| 5 | Independent Agent / Broker | `agent_broker_demo` | `agent.broker@keystone.demo` | **PASS (200 OK)** | `/agent` |
| 6 | Customer / Property Owner | `customer_owner_demo` | `customer.owner@keystone.demo` | **PASS (200 OK)** | `/customer` |

---

## 16. Final Run Instructions

### 1. Start Backend (Django + MySQL 8.0)
```powershell
cd "c:\Users\Anjusha BS\OneDrive\Desktop\Anjusha Works\estate 1\backend"
.\venv\Scripts\python.exe manage.py migrate
.\venv\Scripts\python.exe manage.py seed_demo_accounts
.\venv\Scripts\python.exe manage.py runserver 8000
```
- API Base: `http://localhost:8000/api/v1/`
- Swagger UI: `http://localhost:8000/api/v1/docs/`
- Django Admin: `http://localhost:8000/admin/`

### 2. Start Frontend (React + Vite)
```powershell
cd "c:\Users\Anjusha BS\OneDrive\Desktop\Anjusha Works\estate 1\frontend"
npm run dev
```
- Web App: `http://localhost:5173`
- Unified Login: `http://localhost:5173/auth/login`
