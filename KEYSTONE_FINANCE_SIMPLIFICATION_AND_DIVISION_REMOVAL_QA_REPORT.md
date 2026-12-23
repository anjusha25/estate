# Keystone Real Estate Management Platform
## Finance Simplification & Division 05/06 Removal QA Report

**Date:** 2026-12-22  
**Database:** MySQL 8.0 (`keystone_real_estate`, `127.0.0.1:3306`)  
**Default Currency:** INR (`₹` / `en-IN`)  
**Architecture:** Single-company shared system with 6 account categories & RBAC

---

## 1. Summary of Changes

### A. Finance Simplification (Now Displayed as Division 05 — `/divisions/finance`)
- Replaced legacy complex Finance routes with **3 streamlined sections only**:
  1. **Finance Dashboard** (`/api/v1/finance/dashboard/`)
     - Live calculated KPIs from MySQL: Total Company Income Received, Total Company Expenses Paid, Net Profit / Loss (`Received − Paid`), Pending Income, Pending Payments, Current Cash Balance, Current Bank Balance, and Total Liquid Balance.
     - Monthly Income vs Expenses & Profit/Loss Recharts bar chart.
     - Recent financial activity feed across connected divisions.
  2. **Company Income** (`/api/v1/finance/incomes/`, `/api/v1/finance/incomes/<pk>/`)
     - Auto-generated `KST-INC-...` reference numbers, INR Decimal arithmetic, `pending` / `partially_received` / `received` statuses, customer/asset/rental property links, search & filters.
     - Strict validation: third-party-owned `RentalProperty` records are **blocked** from being recorded as `rental_company_owned` income.
     - Pending income is excluded from Total Income Received and Net Profit / Loss.
  3. **Company Expenses & Payments** (`/api/v1/finance/expenses/`, `/api/v1/finance/expenses/<pk>/`)
     - Auto-generated `KST-EXP-...` reference numbers, categories including **Marketing & Advertising**, vendor/payee details, supporting document uploads, `pending` / `partially_paid` / `paid` statuses.
     - Automatically satisfies MySQL check constraint `ck_fexp_paid_requires_details` when marking an expense as `paid` (sets `paid_date` and ensures `payment_reference` is populated).
     - Pending expenses are excluded from Total Expenses Paid and Net Profit / Loss.
- Removed standalone Finance endpoints (`/journals/`, `/accounts/`, `/budgets/`, `/ar-ap/`, `/cash-bank/`, `/taxes/`, `/investments/`, `/loans/`).

### B. Complete Removal of Divisions 05 (`construction`) & 06 (`transactions`)
- **Backend:**
  - Removed `apps.construction` and `apps.transactions` from `INSTALLED_APPS` (`config/settings.py`) and URL routes (`config/urls.py`).
  - Removed all `ConstructionProject` imports and 6 FK columns (`finance_budget.project_id`, `finance_expense.project_id`, `finance_income.project_id`, `finance_journal_line.project_id`, `finance_receivable_payable.project_id`, `marketing_campaign.linked_project_id`).
  - Cleaned up `apps/finance/services.py` and deleted `backend/apps/construction/` and `backend/apps/transactions/`.
- **MySQL Database:**
  - Backed up all 52 `construction_*` and `transactions_*` tables plus metadata (`django_migrations`, `django_content_type`, `auth_permission`) to `scratch/backup_removed_div05_div06.json`.
  - Dropped the 6 external FK constraints and columns, verified zero remaining external FKs, and dropped all 52 obsolete tables (`149 → 97` tables).
  - Cleaned up `django_migrations`, `django_content_type`, `auth_permission`, and `UserDivisionPermission` (`1` row removed for codes `05`/`06`).
  - Applied incremental migration `finance.0002_companyexpense_paid_amount_companyexpense_remarks_and_more`.
- **Frontend:**
  - Removed `'construction'` and `'transactions'` from `types/division.ts`, `routes/routePaths.ts`, `routes/index.tsx`, `constants/divisions.ts`, `services/endpoints.ts`, `services/authService.ts`, `services/platformApiService.ts`, `components/divisions/index.ts`, `constants/roles.ts`, `mock/mockAuthAccounts.ts`, `CompanyAdminDashboard.tsx`, `CustomerOwnerDashboard.tsx`, `IndependentAgentDashboard.tsx`, and `RolePermissionManagementPage.tsx`.
  - Deleted `Division05ConstructionPage.tsx` and `Division06TransactionsPage.tsx`.
  - Rebuilt `Division07FinancePage.tsx` as the live MySQL-backed 3-section INR Finance module.

### C. Final 7-Division Navigation
| Display # | Division | Frontend Path | Backend API Base |
| :--- | :--- | :--- | :--- |
| 01 | Property Marketplace & Listings | `/divisions/properties` | `/api/v1/marketplace/` |
| 02 | Property Portfolio | `/divisions/companies` | `/api/v1/assets/` |
| 03 | CRM & Customers | `/divisions/customers` | `/api/v1/crm/` |
| 04 | Rentals | `/divisions/rentals` | `/api/v1/rentals/` |
| 05 | Finance (Dashboard, Income, Expenses) | `/divisions/finance` | `/api/v1/finance/` |
| 06 | Marketing & Ads | `/divisions/marketing` | `/api/v1/marketing/` |
| 07 | Admin & HR | `/divisions/operations` | `/api/v1/administration/` |

---

## 2. Verification Results

### Backend Checks & Tests
- `manage.py check`: **0 issues** (`System check identified no issues (0 silenced).`)
- `manage.py makemigrations --check --dry-run`: **No changes detected**
- `manage.py test apps.finance apps.core.tests_qa_e2e --noinput`: **8/8 passed (`OK`)**
  - Confirmed dashboard calculations exclude pending items and handle partial received/paid amounts accurately.
  - Confirmed third-party rental properties are blocked from `rental_company_owned` income (`400 Bad Request`).
  - Confirmed removed Finance, Div 05, Div 06, Div 08, and Div 10 endpoints return `404 Not Found`.
  - Confirmed customer RBAC restrictions on Finance (`403 Forbidden`).

### Frontend Checks & Build
- `npm run lint` (`tsc --noEmit`): **Passed (0 errors)**
- `npm run test` (`vitest run`): **1/1 test file, 4/4 tests passed**
- `npm run build` (`tsc -b && vite build`): **Passed (built in 12.80s, no `Division05ConstructionPage` or `Division06TransactionsPage` chunks)**

### Live Server Probes
| Target | URL | Status |
| :--- | :--- | :--- |
| Frontend App | `http://localhost:5173/` | `200 OK` |
| Finance Dashboard | `http://127.0.0.1:8000/api/v1/finance/dashboard/` | `200 OK` (`"currency":"INR"`) |
| Finance Incomes | `http://127.0.0.1:8000/api/v1/finance/incomes/` | `200 OK` |
| Finance Expenses | `http://127.0.0.1:8000/api/v1/finance/expenses/` | `200 OK` |
| Removed Finance Journals | `http://127.0.0.1:8000/api/v1/finance/journals/` | `404 Not Found` |
| Removed Div 05 Construction | `http://127.0.0.1:8000/api/v1/construction/projects/` | `404 Not Found` |
| Removed Div 06 Transactions | `http://127.0.0.1:8000/api/v1/transactions/bookings/` | `404 Not Found` |
| Removed Div 08 Agents | `http://127.0.0.1:8000/api/v1/agents/profiles/` | `404 Not Found` |
| Removed Div 10 Analytics | `http://127.0.0.1:8000/api/v1/analytics/dashboard/` | `404 Not Found` |
