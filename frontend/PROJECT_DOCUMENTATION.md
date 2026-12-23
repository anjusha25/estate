# KEYSTONE REAL ESTATE MANAGEMENT PLATFORM — COMPLETE PROJECT DOCUMENTATION

**Version:** 0.1.0 (Frontend Implementation — Phases 1–9)  
**Date:** December 22, 2026  
**Status:** Complete Frontend Application with Mock Data & Redux State (Backend Not Yet Implemented)

---

## 1. Project Overview

### 1.1 Project Name & Purpose
**Keystone Real Estate Management Platform** is a centralized, multi-tenant Real Estate Management Platform and Public Property Marketplace built to unify real estate discovery, company administration, employee operations, independent brokerage collaboration, and customer/owner self-service under one web application.

### 1.2 Problem Statement
Real estate operations are frequently fragmented across separate listing portals, spreadsheets for CRM/leads, standalone rental trackers, isolated construction logs, and disconnected accounting tools. This fragmentation causes duplicate customer records, inconsistent property availability, mixed landlord/company funds, and weak role-based access governance.

### 1.3 Project Objectives
- Provide a centralized **Public Property Marketplace** aggregating approved listings from registered real estate companies, authorized independent agents/brokers, and verified property owners.
- Deliver **one unified authentication system** serving six distinct user categories without separate division login pages or role selectors.
- Enforce **multi-company data isolation** and **granular RBAC** (divisions, subsections, and `view`/`create`/`edit`/`delete`/`approve`/`export` actions).
- Implement all **11 operational business divisions** with cross-division workflows and financial consistency rules.
- Maintain a clean `frontend/` architecture prepared for future **Python / Django / Django REST Framework / PostgreSQL** backend integration.

---

## 2. Technology Stack (Actual Installed Packages & Versions)

Source of truth: `frontend/package.json`.

### 2.1 Core Frontend Stack
| Technology | Package | Installed Version | Role in Platform |
| --- | --- | --- | --- |
| React | `react`, `react-dom` | `^19.0.0` | Component UI library |
| TypeScript | `typescript` | `^5.8.2` | Strict static typing |
| Vite | `vite`, `@vitejs/plugin-react` | `^6.2.3`, `^4.3.4` | Dev server & production bundler |
| Tailwind CSS | `tailwindcss`, `@tailwindcss/vite` | `^4.0.17` | Design system & responsive utility styling |
| React Router | `react-router-dom` | `^7.4.1` | SPA routing, nested layouts, protected routes |
| Redux Toolkit | `@reduxjs/toolkit`, `react-redux` | `^2.6.1`, `^9.2.0` | Global auth, marketplace, notification & 11-division state |
| Axios | `axios` | `^1.8.4` | Configured DRF-ready HTTP client & interceptors |
| Recharts | `recharts` | `^3.11.3` | Responsive KPI, revenue, expense, category & analytics charts |
| Leaflet & React Leaflet | `leaflet`, `react-leaflet` | `^1.9.4`, `^5.0.0` | Interactive property location maps |
| Lucide React | `lucide-react` | `^0.487.0` | Consistent icon library |
| shadcn/ui & Radix Primitives | `class-variance-authority`, `clsx`, `tailwind-merge`, `@radix-ui/react-*` | `^0.7.1`, `^2.1.1`, `^3.0.2`, `^1.1–2.1` | Accessible UI primitives & component variants |
| Vitest | `vitest` | `^5.1.2` | Automated frontend integration test runner |

> **Packages Not Installed:** `react-hook-form`, `zod`, `@tanstack/react-table`, `sonner`, `react-day-picker`, and `embla-carousel-react` are **not** installed in `frontend/package.json`. Forms, validation, tables, toast notifications (`ToastContainer`), date inputs, and galleries (`PropertyGallery`) are implemented directly with lightweight React + TypeScript + Tailwind CSS components to keep dependencies minimal.

### 2.2 Backend Stack (Planned — Not Yet Implemented)
- **Planned:** Python, Django, Django REST Framework (DRF), SimpleJWT, and PostgreSQL.
- **Current Status:** No backend server or production database exists yet; all frontend features operate using isolated mock data modules and Redux Toolkit state.

---

## 3. Complete System Architecture

```mermaid
flowchart TD
    Visitor["Public Visitor / Authenticated User"] --> Router["React Router (AppRouter)"]
    Router --> Public["PublicLayout (Home, Marketplace, Directories, Details)"]
    Router --> Auth["AuthLayout (Common Login, Company/Agent/Customer Registration, Reset)"]
    Router --> Guard["RouteGuard (Active Session + Category + Division + Action RBAC)"]
    Guard --> Dash["DashboardLayout (Dynamic Sidebar + Subsections + Topbar)"]
    Dash --> SixDash["6 Role-Specific Dashboards"]
    Dash --> ElevenDiv["11 Lazy-Loaded Business Divisions"]

    Public --> Store["Redux Toolkit Store"]
    Auth --> AuthSvc["authService.ts (Mock Auth + Storage)"]
    AuthSvc --> Store
    SixDash --> Store
    ElevenDiv --> Store
    Store --> ApiClient["Axios apiClient (DRF & JWT Ready)"]
```

### 3.1 Key Architectural Pillars
- **Single Authentication Entry:** `/auth/login` automatically identifies `userCategory`, `organizationId`, `role`, `subcategory`, `assignedDivisions`, `assignedSubsections`, `permissions`, and `accountStatus`.
- **Multi-Company Data Isolation:** Every operational record carries `companyId` (e.g., `comp-meridian`, `comp-harborstone`). Company Admins and Employees only see records matching `auth.organizationId`.
- **Dynamic Sidebar & Route Protection:** `DashboardLayout` dynamically filters divisions and nested subsections via `hasAnyRole()` and `canAccessDivision()`, while `RouteGuard` enforces the same rules on direct URL navigation and redirects unauthorized access to `/unauthorized`.
- **Code Splitting:** All 11 division pages load lazily via `React.lazy`, and vendor libraries split into dedicated chunks via `vite.config.ts` `manualChunks`.

---

## 4. Six Main User Categories

| # | Category Code | Name | Default Route | Self-Registration | Access Scope |
| --- | --- | --- | --- | --- | --- |
| 1 | `platform_owner` | Platform Owner / Super Admin | `/platform-admin` | No | Platform governance, company approvals, subscriptions, platform staff, platform-level analytics (isolated from private company ledgers) |
| 2 | `platform_employee` | Platform Employee | `/platform-employee` | No (Platform Owner only) | Scoped platform responsibilities (e.g., Compliance & Verification vs. Marketplace Support) |
| 3 | `company_admin` | Registered Real Estate Company Admin | `/company-admin` | Yes (Pending Approval) | Full management of own company's divisions, branches, departments, staff, RBAC, and reports |
| 4 | `company_employee` | Company Employee | `/employee` | No (Company Admin only) | Strictly assigned divisions, subsections, and actions within own company only |
| 5 | `independent_agent` | Independent Agent / Broker | `/agent` | Yes (Pending Verification) | Assigned/shared listings, leads, site visits, multi-company collaborations, and own commissions |
| 6 | `customer_owner` | Customer / Property Owner | `/customer` | Yes (Instant Active) | Unified account supporting `buyer`, `seller`, `tenant`, `landlord`, and `property_owner` classifications |

---

## 5. Documentation of All 11 Business Divisions

### Division 01 — Property Marketplace & Listings (`/divisions/properties`)
- **Purpose:** Manage property listings, classifications, moderation approvals, promotions, enquiries, visit requests, and listing performance.
- **Subsections:** Listings & Discovery (3.1, 3.3), Approval & Verification (3.4), Featured & Promoted (3.5), Enquiries & Visits (3.6), Categories & Classification (3.2), Performance & Reports (3.7).
- **Business Rules:** Only `approved` listings appear publicly; pending/rejected/returned listings are excluded from public search; enquiries retain property & listing source info.
- **Integrations:** Enquiries convert to Division 03 CRM leads without duplicating customers; receives published project units from Division 05.

### Division 02 — Property & Asset Management (`/divisions/companies`)
- **Purpose:** Manage company-owned, company-managed, listed, and external-owner real estate assets.
- **Subsections:** Property Portfolio (4.1, 4.6), Ownership & Acquisition (4.2), Valuations (4.3), Documents (4.4), Maintenance & Expenses (4.5), Portfolio Reports (4.7).
- **Business Rules:** Pending company purchases (`pending_division_06`) do not count as completed owned assets; uploaded documents are explicitly marked not legally verified.
- **Integrations:** Receives verified purchases from Division 06; syncs occupancy statuses from Division 04.

### Division 03 — CRM, Sales & Customer Management (`/divisions/customers`)
- **Purpose:** Manage customer profiles, leads, enquiries, 9-stage sales pipeline, follow-ups, site visits, sales records, and support tickets.
- **Subsections:** Leads (5.2), Sales Pipeline (5.4), Customers (5.1), Enquiries (5.3), Follow-ups (5.5), Site Visits (5.6), Sales (5.7), Support (5.8), CRM Reports (5.9).
- **Business Rules:** Customers support multiple classifications; CRM `closed_won` queues a pending Division 06 transaction and is not treated as a completed financial transaction.
- **Integrations:** Receives enquiries from Division 01 and marketing leads from Division 09; hands off confirmed sales to Division 06.

### Division 04 — Rental, Lease & Tenant Management (`/divisions/rentals`)
- **Purpose:** Manage rental units, landlords, tenants, lease agreements, rent collection, refundable security deposits, renewals, maintenance, and landlord settlements.
- **Subsections:** Rental Units (6.1), Landlords (6.2), Tenants (6.3), Agreements & Renewals (6.4, 6.7), Rent Collection (6.5), Security Deposits (6.6), Maintenance (6.8), Landlord Settlements (6.9), Rental Reports (6.10).
- **Business Rules:** Pending/overdue rent is never counted as collected income; refundable deposits are liabilities, not revenue; landlord funds are segregated from company management fees.
- **Integrations:** Occupancy syncs linked Division 02 assets; settlements sync management fees & landlord payouts to Division 07.

### Division 05 — Project, Construction & Development Management (`/divisions/construction`)
- **Purpose:** Manage residential, commercial, and mixed-use development projects from land acquisition to handover.
- **Subsections:** Projects (5.1), Land Acquisition (5.2), Planning & Approvals (5.3), Progress & Milestones (5.4), Contractors (5.5), Materials & POs (5.6), Budgets & Costs (5.7), Unit Inventory (5.8), Handover & Warranty (5.9), Project Reports (5.10).
- **Business Rules:** Pending contractor bills are separated from paid construction expenses.
- **Integrations:** Units publish to Division 01 listings; paid project costs sync deduplicated expenses to Division 07.

### Division 06 — Booking, Transactions & Documentation (`/divisions/transactions`)
- **Purpose:** Formalize bookings, sales transactions, property purchases, payment installments, agreements, KYC, ownership transfers, and cancellations/refunds.
- **Subsections:** Bookings (6.1), Sales Transactions (6.2), Property Purchases (6.3), Payments & Installments (6.4), Agreements & Docs (6.5), Customer KYC (6.6), Ownership Transfer (6.7), Cancellations & Refunds (6.8), Reports & History (6.9, 6.10).
- **Business Rules:** Document upload/review does not equal completed legal clearance; sensitive KYC is restricted by role; only verified purchases become Division 02 assets.
- **Integrations:** Connects CRM leads from Division 03; updates Division 02 assets on verified purchase; syncs paid installments & separate refund entries to Division 07.

### Division 07 — Finance, Accounting & Investment Management (`/divisions/finance`)
- **Purpose:** Centralized company-wide accounting, general ledger, budgets, bank accounts, receivables/payables, taxes, investments/loans, and financial reports.
- **Subsections:** Finance Dashboard (7.1), Income & Expenses (7.2, 7.3), Accounting Ledger (7.4, 7.5), Budgets (7.6), Cash & Banks (7.7), Receivables & Payables (7.8), Tax & Compliance (7.9), Investments & Loans (7.10), Financial Reports (7.11).
- **Business Rules:** Deduplicates entries via `(sourceDivision, sourceRecordId)`; excludes pending payments, pending bills, refundable deposits, landlord funds, and loans from revenue/expenses; tracks refunds separately.
- **Integrations:** Consolidates accounting records from Divisions 04, 05, 06, 08, 09, and 11.

### Division 08 — Agent, Broker & Partner Management (`/divisions/agents`)
- **Purpose:** Manage company agents, verified independent brokers, channel partners, assignments, commission agreements, payouts, and performance.
- **Subsections:** Company Agents (8.1), Independent Brokers (8.2), Channel Partners (8.3), Assignments (8.4), Agreements (8.5), Commissions & Payouts (8.6, 8.7), Performance & Reports (8.8, 8.9).
- **Business Rules:** Independent agents see only assigned/shared records; commissions are calculated strictly from **Approved** agreements.
- **Integrations:** Paid commissions sync deduplicated expense entries to Division 07.

### Division 09 — Marketing, Advertising & Service Marketplace (`/divisions/marketing`)
- **Purpose:** Manage campaigns, creative assets, marketing lead tracking, marketing budgets/expenses, and external marketing service providers.
- **Subsections:** Marketing Dashboard (9.1), Campaigns & Ads (9.2), Content & Creatives (9.3), Lead Tracking (9.4), Budgets & Expenses (9.5), Service Marketplace (9.6).
- **Integrations:** Syncs marketing leads to Division 03 CRM (deduplicated); syncs paid marketing expenses to Division 07 Finance.

### Division 10 — Analytics & Business Intelligence (`/divisions/employees`)
- **Purpose:** Centralized read-only consolidation of KPIs, 10 division business reports, and monthly/quarterly/yearly trend charts (without AI predictions).
- **Subsections:** Business Dashboard (10.1), Business Reports (10.2), Trend Analytics (10.3).
- **Business Rules:** Zero duplicate operational data; strict separation between Platform-level analytics and Company-level analytics.

### Division 11 — Administration & HR Management (`/divisions/operations`)
- **Purpose:** Platform governance (11.1), Company organization management (11.2), and Company HR & Payroll (11.3).
- **Subsections:** Platform Administration (Company Verification, Subscriptions & Plans, Platform Staff, Platform Settings), Company Management (Branches, Departments, Policies), Employee & HR (Records, Documents, Attendance, Leave, Salary & Payroll, Agreements, Performance, RBAC).
- **Business Rules:** Platform employees and company employees are strictly separated; processed payroll syncs deduplicated `div11` expense entries to Division 07; no separate Billing & Payments division.

---

## 6. Data Structures (Frontend Mock Data)

> **Important:** All data currently resides in frontend TypeScript mock modules (`frontend/src/mock/`) and Redux Toolkit slices (`frontend/src/store/slices/`). No production database is implemented yet.

| Entity Group | Primary Key Pattern | Tenant / Foreign Keys | Source Files |
| --- | --- | --- | --- |
| Auth Users & Roles | `usr-*` | `organizationId`, `assignedDivisions[]` | `src/mock/mockAuthAccounts.ts`, `src/types/auth.ts` |
| Public Listings, Companies & Agents | `prop-*`, `comp-*`, `agent-*` | `companyId`, `agentId`, `ownerId` | `src/mock/mockProperties.ts`, `mockCompanies.ts`, `mockAgents.ts` |
| Divisions 01–04 Records | `enq-*`, `ast-*`, `cust-*`, `lead-*`, `rp-*`, `agr-*`, `pay-*` | `companyId`, `linkedAssetId`, `linkedLeadId`, `agreementId` | `src/mock/divisions/mockDiv01–04*.ts` |
| Divisions 05–08 Records | `prj-*`, `unit-*`, `BK-*`, `TX-DIV06-*`, `led-*`, `com-*` | `companyId`, `sourceDivision`, `sourceRecordId`, `agreementId` | `src/mock/divisions/mockDiv05–08*.ts` |
| Divisions 09 & 11 Records | `cmp-*`, `mlead-*`, `br-*`, `hr-*`, `pr-*` | `companyId`, `linkedCrmLeadId`, `planId` | `src/mock/divisions/mockDiv09Marketing.ts`, `mockDiv11AdminHr.ts` |

---

## 7. API & Future Backend Integration

- **Configured Client:** `frontend/src/services/apiClient.ts` initializes an Axios instance targeting `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`) with request interceptors injecting `Authorization: Bearer <token>` and `X-Company-ID: <organizationId>`, plus response error normalization into `ApiError`.
- **Endpoint Registry:** `frontend/src/services/endpoints.ts` defines DRF-style trailing-slash URL paths for auth and all 11 divisions.
- **DRF Contracts:** `frontend/src/services/types.ts` defines `PaginatedResponse<T>` (`count`, `next`, `previous`, `results`), `ApiError`, and `ListQueryParams`.
- **Future Backend Work:** Replace `authService.ts` mock functions and Redux initial mock slices with async thunks / Axios calls to Django REST Framework endpoints backed by PostgreSQL, real Argon2/PBKDF2 password hashing, SimpleJWT token rotation, S3/GCS file storage, and server-side multi-tenant queryset filtering.
