# Keystone Real Estate Management Platform
## Administration — Simplified Employee Management QA Report

**Date:** 2026-12-22  
**Database:** MySQL 8.0 (`keystone_real_estate`, `127.0.0.1:3306`)  
**Default Currency:** INR (`₹` / `en-IN`)

---

## 1. Summary of Changes

### A. Backend Restructuring (`backend/apps/administration/`)
- **Reused existing `EmployeeProfile` (`admin_employee_profile`)** — no duplicate tables created and all existing user links preserved.
- Added incremental migration `administration.0002_employeeprofile_date_of_birth_and_more`:
  - Made `user` optional (`null=True, blank=True`) so directory employees can be added before login creation while preserving existing linked accounts.
  - Added `full_name`, `email`, `profile_photo`, `gender`, `date_of_birth`, `department_name`, `reporting_manager`, `salary_effective_date`, `remarks`.
  - Added `inactive` to `EmploymentStatus` (`active`, `inactive`, `resigned`).
- Created [simple_api.py](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/backend/apps/administration/simple_api.py) exposing **only**:
  - `GET / POST /api/v1/administration/hr/employees/` (search, filter by department/role/status, sort, paginate, auto-generate `KST-EMP-...` ID)
  - `GET / PATCH / PUT / DELETE /api/v1/administration/hr/employees/<pk>/` (soft delete)
- **Removed all unnecessary HR API routes** (now return `404 Not Found`):
  - `/hr/documents/`, `/hr/attendance/`, `/hr/leave-types/`, `/hr/leaves/`, `/hr/payroll/`, `/hr/performance/`.
- **Strict Role-Based Permissions (`EmployeeManagementPermission`):**
  - **Company Admin:** Full CRUD access to company employee records.
  - **Company Employee:** Read-only (`GET`) access; cannot modify salary or administrative details (`403 Forbidden`).
  - **Platform Owner:** Retains platform-level endpoints (`/platform/settings/`, `/platform/audit-logs/`); denied access to private company employee records (`403 Forbidden`).
  - **Independent Agents & Customers:** Denied (`403 Forbidden`).
- **Finance Separation:** Salary is stored strictly as employee information in INR (`₹`); creating/updating employees does **not** create Finance `CompanyExpense` records.

### B. Frontend Restructuring (`frontend/`)
- Rebuilt [Division11AdminHrPage.tsx](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/pages/divisions/Division11AdminHrPage.tsx) into a single **Employee Management** page featuring:
  - Live MySQL-backed table displaying Employee ID, Name, Profile Photo, Role, Department, Email, Phone, Joining Date, Monthly Salary (₹), Employment Status, and View/Edit/Archive actions.
  - Search, Department/Role/Status filters, sorting, and pagination.
  - Add/Edit Employee modal with Basic, Employment, and Salary Information (INR) plus optional photo upload.
  - Single Employee Profile modal displaying full personal, contact, job, salary, linked login, and timestamp details with inline Edit action.
- Updated [divisions.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/constants/divisions.ts), [platformApiService.ts](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/services/platformApiService.ts), and [CompanyAdminDashboard.tsx](file:///c:/Users/Anjusha%20BS/OneDrive/Desktop/Anjusha%20Works/estate%201/frontend/src/pages/dashboard/CompanyAdminDashboard.tsx) to keep only **Employee Management** under Administration.

---

## 2. Verification Results

- **Django Check & Migrations:** `manage.py check` (0 issues), `makemigrations --check --dry-run` (no changes detected), `administration.0002` applied cleanly to MySQL.
- **Backend Tests:** `apps.administration` + `apps.core.tests_qa_e2e` (**7/7 passed**).
  - Verified auto-generated `KST-EMP-...` Employee ID, CRUD, search/filter, zero duplicate Finance expenses, Company Employee read-only enforcement, Platform Owner boundary (`403`), Customer denial (`403`), and `404` on all removed HR endpoints.
- **Frontend:** `npm run lint` (0 errors), `npm run test` (**4/4 passed**), `npm run build` (**passed** in 8.24s).
- **Live Server Probes:**
  - `http://localhost:5173/` → `200 OK`
  - `GET /api/v1/administration/hr/employees/` (Company Admin JWT) → `200 OK`
  - All 6 removed HR routes (`/hr/documents/`, `/hr/attendance/`, `/hr/leave-types/`, `/hr/leaves/`, `/hr/payroll/`, `/hr/performance/`) → `404 Not Found`

---

## 3. Issues Found & Fixed
- **RBAC boundary fix:** Tightened `EmployeeManagementPermission` so Platform Owner receives `403 Forbidden` on private company employee records (`/api/v1/administration/hr/employees/`), preserving strict platform vs. company isolation.
- **Live DB 500 fix:** In `SimpleEmployeeSerializer.get_display_name()`, replaced `obj.user.get_full_name()` with the custom `User` model's `obj.user.full_name` property so existing user-linked employee records (e.g., `Priya Sharma`, `KST-EMP-9BF1EC8D`) serialize cleanly (`200 OK`).
