# Keystone Real Estate Management Platform
## Seven Company Divisions Visibility & Access QA Report

**Date:** 2026-12-23  
**Database:** MySQL 8.0 (`keystone_real_estate`, `127.0.0.1:3306`)  
**Backend:** `http://127.0.0.1:8000` (Django REST Framework + SimpleJWT)  
**Frontend:** `http://localhost:5173` (React + TypeScript + Vite)

---

## 1. Root Cause of Missing Seven Divisions
1. **Active Browser Session Was Platform Owner (Not Company Admin):**
   - The screenshot showed **`Arjun Mehta — Platform Owner` (`platform.owner@keystone.demo`)** logged into `/dashboard/permissions`.
   - As intentionally enforced by our single-company RBAC security model, **Platform Owner** is scoped strictly to platform administration (`Platform Owner`, `Platform Staff`, `Roles & Permissions`, `Profile`, `Settings`) and does **not** automatically access private company operational divisions (`403 Forbidden` on backend).
2. **Stale `assigned_divisions` on `company.admin@keystone.demo` in MySQL:**
   - Although the frontend `authService.ts` maps `company_admin` to all 7 divisions on login, `company.admin@keystone.demo` had `assigned_divisions = []` in MySQL.
   - Updated `company.admin@keystone.demo` directly in MySQL to `assigned_divisions = ['01', '02', '03', '04', '07', '09', '11']` so both the database and `/api/v1/auth/login/` return all 7 company divisions cleanly.

---

## 2. Role & Permission Alignment
- **`frontend/src/utils/permissions.ts`:** `canAccessDivision()` grants `company_admin` access to all 7 company divisions; `platform_owner` only sees explicitly assigned divisions.
- **`frontend/src/constants/divisions.ts`:** All 7 company divisions include `'company_admin'` in `allowedCategories`, and private company divisions exclude `'platform_owner'`.
- **`frontend/src/services/apiClient.ts`:** Prefers latest persisted `accessToken`, refreshes on `401`, and clears stale session + redirects to `/auth/login` on failed refresh.
- **`frontend/src/pages/divisions/Division11AdminHrPage.tsx`:** `canEdit` matches backend RBAC (`company_admin` only).

---

## 3. Live Verification Results

### Test A — Platform Owner (`platform.owner@keystone.demo`)
- `POST /api/v1/auth/login/` → **`200 OK`** (`user_category="platform_owner"`, `assigned_divisions=[]`)
- `GET /api/v1/administration/platform/settings/` → **`200 OK`**
- `GET /api/v1/administration/platform/audit-logs/` → **`200 OK`**
- `GET /api/v1/administration/hr/employees/` → **`403 Forbidden`** (private company data protected)
- `GET /api/v1/assets/portfolio/` → **`403 Forbidden`** (private company data protected)

### Test B — Company Admin (`company.admin@keystone.demo`)
- `POST /api/v1/auth/login/` → **`200 OK`** (`user_category="company_admin"`, `assigned_divisions=['01', '02', '03', '04', '07', '09', '11']`)
- `GET /api/v1/auth/me/` → **`200 OK`**

| # | Division | Frontend Path | Live API Endpoints | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Property Marketplace & Listings | `/divisions/properties` | `/marketplace/properties/?scope=manage`, `/marketplace/enquiries/` | **`200 OK`** |
| 2 | Property & Asset Management | `/divisions/companies` | `/assets/portfolio/`, `/assets/reports/` | **`200 OK`** |
| 3 | CRM & Customer Management | `/divisions/customers` | `/crm/enquiries/`, `/crm/customers/` | **`200 OK`** |
| 4 | Rental & Lease Management | `/divisions/rentals` | `/rentals/properties/?status=available`, `?status=occupied` | **`200 OK`** |
| 5 | Finance | `/divisions/finance` | `/finance/dashboard/`, `/finance/incomes/`, `/finance/expenses/` | **`200 OK`** |
| 6 | Marketing & Advertising | `/divisions/marketing` | `/marketing/campaigns/`, `/marketing/enquiries/` | **`200 OK`** |
| 7 | Administration → Employee Management | `/divisions/operations` | `/administration/hr/employees/` | **`200 OK`** |

### Previously Removed Divisions (Confirmed Still Removed)
- `/api/v1/construction/projects/` → **`404 Not Found`**
- `/api/v1/transactions/bookings/` → **`404 Not Found`**
- `/api/v1/agents/profiles/` → **`404 Not Found`**
- `/api/v1/analytics/dashboard/` → **`404 Not Found`**

---

## 4. Build, Test & Server Status
- **Backend:** Running on `http://127.0.0.1:8000` (`manage.py check`: 0 issues; `makemigrations --check --dry-run`: no changes detected).
- **Frontend:** Running on `http://localhost:5173` (`npm run lint`: 0 errors; `npm run test`: 4/4 passed; `npm run build`: passed).
- **Note on Chrome Browser Verification:** Automated Chrome DevTools check could not attach because remote debugging (`chrome://inspect/#remote-debugging`) is not enabled on the local Chrome instance. All live API, auth, RBAC, and frontend build checks passed.

---

## 5. How to View All 7 Company Divisions
1. In the left sidebar bottom, click **Logout** (to sign out of **Platform Owner / Arjun Mehta**).
2. Open `http://localhost:5173/auth/login`.
3. Log in with **`company.admin@keystone.demo`** and its password from [DEMO_CREDENTIALS.md](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/DEMO_CREDENTIALS.md).
4. You will be redirected to `/company-admin` with all **7 company divisions** visible in the sidebar and persisting across page refreshes.
