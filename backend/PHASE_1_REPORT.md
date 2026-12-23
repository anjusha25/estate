# Backend Phase 1 Report — Complete Project Analysis, Backend Architecture & MySQL Database Foundation

**Project:** Keystone Real Estate Management Platform  
**Phase:** Backend Phase 1 — Analysis, Architecture, MySQL Design & Django Foundation  
**Workspace Root:** `estate 1/` (`frontend/` and `backend/` strictly separated)

---

## 1. Complete Frontend Analysis

A thorough inspection of the completed React + TypeScript + Vite frontend (`frontend/`) was performed prior to designing the backend:

- **Public Website & Marketplace:**
  - Landing page, Property Marketplace (`/properties`), Property Details (`/properties/:id` with gallery, Leaflet location map, enquiry & visit request forms, favourites), Company Directory (`/companies`), Agent & Broker Directory (`/agents`), About Us, and Contact Us.
  - Supports 5 property categories (Residential, Commercial, Land & Plots, Industrial, Agricultural) and 3 listing purposes (Sale, Rent, Lease), with approval-gated public visibility (`approved` + active only).
- **Authentication & User Categories:**
  - Single common login page (`/auth/login`) with no role selector; supports 6 user categories: Platform Owner / Super Admin, Platform Employees, Company Admin, Company Employees, Independent Agents / Brokers, and Customers / Property Owners.
  - Registration flows for Customers (multi-classification: Buyer, Seller, Tenant, Landlord, Property Owner), Independent Agents / Brokers, and (in legacy frontend mock state) Companies.
  - Account statuses: `pending`, `active`, `rejected`, `suspended`, `disabled`.
- **Dashboards & Role-Based Navigation:**
  - 6 category-specific dashboards under `/dashboard/*` with dynamic sidebar filtering driven by `permissions` and `assignedDivisions` / `assignedSubsections`.
  - Granular permissions: `view`, `create`, `edit`, `delete`, `approve`, `export` plus record visibility scopes.
- **All 11 Operational Divisions (Currently Redux Mock Slices):**
  - **Div 01 (`marketplace`):** Listings, Categories/Amenities, Search, Listing Approval, Featured/Promoted, Enquiries & Visit Requests, Performance.
  - **Div 02 (`assets`):** Portfolio, Ownership & Acquisition, Valuations, Property Documents, Maintenance & Expenses, Status History, Reports.
  - **Div 03 (`crm`):** Customers, Leads, Enquiries, Follow-ups, Site Visits, Sales Pipeline.
  - **Div 04 (`rentals`):** Rental Properties, Lease Agreements, Rent Invoices, Security Deposits, Maintenance Requests, Landlord Settlements.
  - **Div 05 (`construction`):** Projects, Land Acquisition, Planning & Approvals, Progress & Milestones, Contractors, Materials & Procurement, Budgets & Costs, Units & Inventory, Handover & Warranty, Reports.
  - **Div 06 (`transactions`):** Bookings, Sales, Purchases, Payments & Installments, Legal Documents, Customer KYC, Ownership Transfer, Cancellations & Refunds, History, Reports.
  - **Div 07 (`finance`):** Finance Dashboard, Income, Expenses, Chart of Accounts & Ledger, Payments, Budgets, Cash & Bank, Receivables & Payables, Loans & Investments, Financial Reports.
  - **Div 08 (`agents`):** Company Agents, Independent Agents & Brokers, Property Assignments, Commission Agreements, Commission Records & Payouts.
  - **Div 09 (`marketing`):** Marketing Dashboard, Campaigns, Content & Creatives, Lead Generation, Marketing Budgets & Expenses, Service Marketplace.
  - **Div 10 (`analytics`):** Consolidated Business Dashboard, Cross-Division Reports, Trend Analytics (read-only aggregation; no AI features).
  - **Div 11 (`administration`):** Platform Settings & Platform Employees (Platform scope) vs. Company Profile, Branches, Departments, Policies, Employee Records, Attendance, Leave, Payroll (Company scope).
- **Frontend API Preparation (`frontend/src/services/apiClient.ts`):**
  - Pre-configured Axios client expecting `VITE_API_BASE_URL` (default `http://localhost:8000/api/v1`), JWT Bearer tokens (`Authorization: Bearer <token>`), DRF `PageNumberPagination` (`count`, `next`, `previous`, `results`), and normalized error responses (`{ status, code, message, field_errors }`).

---

## 2. Backend Architecture

The backend is implemented as a modular **Django 5 + Django REST Framework** monolithic API inside `backend/`:

- **Strict Frontend/Backend Separation:** All Django project files, apps, migrations, virtual environment, configuration, and backend docs reside inside `backend/`. `frontend/` remains untouched.
- **Modular App-Per-Division Pattern:** Each of the 11 business divisions is isolated in its own Django application under `backend/apps/<division>/` with standardized modules (`models.py`, `serializers.py`, `views.py`, `permissions.py`, `services.py`, `urls.py`, `tests.py`).
- **Shared Core Foundation (`apps.core`):**
  - `TimeStampedModel` (`created_at`, `updated_at`)
  - `SoftDeleteModel` + `SoftDeleteManager` (`is_deleted`, `deleted_at`)
  - `BaseDomainModel` combining timestamps + soft delete
  - `custom_exception_handler` normalizing all DRF exceptions to `{ status, code, message, field_errors }` to match the frontend Axios contract
  - `GET /api/v1/health/` endpoint verifying API and MySQL database connectivity
- **Cross-Division Service Layer Pattern:** Inter-division workflows (e.g., Enquiry → CRM Lead, Verified Purchase → Asset Acquisition, Paid Operational Events → Finance Ledger with deduplication) will live in `services.py` modules using `django.db.transaction.atomic()`.
- **Central API Routing:** All endpoints are versioned under `/api/v1/<division>/`.

---

## 3. Technology Stack & Actual Installed Package Versions

Verified inside `backend/venv/` (`Python 3.12.10`, `pip 25.0.1`):

| Package | Installed Version | Purpose |
|---|---|---|
| `Django` | `5.1.7` | Web framework & ORM |
| `djangorestframework` | `3.15.2` | REST API serialization, views, pagination, permissions |
| `djangorestframework-simplejwt` | `5.5.0` | JWT authentication foundation (access + refresh tokens) |
| `PyJWT` | `2.9.0` | JWT encoding/decoding dependency |
| `django-cors-headers` | `4.7.0` | CORS support for React Vite dev server (`localhost:5173`) |
| `django-filter` | `25.1` | Declarative query filtering for marketplace/division APIs |
| `python-dotenv` | `1.0.1` | Environment variable loading from `backend/.env` |
| `PyMySQL` | `1.1.1` | Pure-Python MySQL driver (registered via `install_as_MySQLdb()`) |
| `cryptography` | `44.0.2` | Required by MySQL 8 `caching_sha2_password` authentication |
| `MySQL Server` | `8.0.46` | Local relational database server (`utf8mb4_unicode_ci`) |

---

## 4. Backend Folder Structure

```text
backend/
├── .env                          # Local environment variables (gitignored)
├── .env.example                  # Placeholder environment template (safe to commit)
├── .gitignore                    # Ignores venv/, .env, __pycache__/, logs, etc.
├── DATABASE_DESIGN.md            # Complete MySQL schema & ER documentation
├── PHASE_1_REPORT.md             # This Phase 1 report
├── manage.py                     # Django CLI entrypoint
├── requirements.txt              # Pinned Python dependencies
├── venv/                         # Isolated Python 3.12 virtual environment
├── config/                       # Django project configuration
│   ├── __init__.py               # PyMySQL compatibility shim
│   ├── asgi.py
│   ├── settings.py               # DRF, SimpleJWT, CORS, MySQL, AUTH_USER_MODEL
│   ├── urls.py                   # Central /api/v1/ URL router
│   └── wsgi.py
└── apps/
    ├── core/                     # Shared base models, exception handler, health check
    ├── accounts/                 # Custom User model & UserDivisionPermission RBAC
    │   └── migrations/
    │       └── 0001_initial.py
    ├── marketplace/              # Division 01 scaffold
    ├── assets/                   # Division 02 scaffold
    ├── crm/                      # Division 03 scaffold
    ├── rentals/                  # Division 04 scaffold
    ├── construction/             # Division 05 scaffold
    ├── transactions/             # Division 06 scaffold
    ├── finance/                  # Division 07 scaffold
    ├── agents/                   # Division 08 scaffold
    ├── marketing/                # Division 09 scaffold
    ├── analytics/                # Division 10 scaffold
    └── administration/           # Division 11 scaffold
```

---

## 5. Database Design & ER Diagram

The complete table-by-table MySQL schema—covering `accounts` and all 11 divisions, including primary/foreign keys, 1:1 / 1:N / M:N relationships, unique constraints, composite indexes, nullability, timestamps, and soft-deletion strategy—is documented in [`backend/DATABASE_DESIGN.md`](./DATABASE_DESIGN.md).

### High-Level ER Overview

```mermaid
erDiagram
    ACCOUNTS_USER ||--o{ ACCOUNTS_USER_DIVISION_PERMISSION : "has RBAC"
    ACCOUNTS_USER ||--o| ADMIN_EMPLOYEE_PROFILE : "employment"
    ACCOUNTS_USER ||--o| AGENTS_PROFILE : "agent profile"
    ACCOUNTS_USER ||--o| CRM_CUSTOMER : "customer link"

    ADMIN_COMPANY_PROFILE ||--o{ ADMIN_BRANCH : "branches"
    ADMIN_COMPANY_PROFILE ||--o{ ADMIN_DEPARTMENT : "departments"

    ASSETS_PROPERTY ||--o{ MARKETPLACE_LISTING : "listed in Div 01"
    ASSETS_PROPERTY ||--o{ RENTALS_LEASE_AGREEMENT : "leased in Div 04"
    ASSETS_PROPERTY ||--o{ TRANSACTIONS_BOOKING : "booked in Div 06"

    MARKETPLACE_LISTING ||--o{ MARKETPLACE_ENQUIRY : "enquiries"
    MARKETPLACE_ENQUIRY ||--o| CRM_LEAD : "converts to Div 03"
    MARKETING_CAMPAIGN ||--o{ CRM_LEAD : "generates from Div 09"

    CONSTRUCTION_PROJECT ||--o{ CONSTRUCTION_UNIT : "inventory Div 05"
    CONSTRUCTION_UNIT ||--o| MARKETPLACE_LISTING : "published to Div 01"

    TRANSACTIONS_BOOKING ||--o| TRANSACTIONS_SALE : "closes sale"
    TRANSACTIONS_SALE ||--o{ AGENTS_COMMISSION_RECORD : "triggers Div 08"
    FINANCE_JOURNAL_ENTRY ||--o{ FINANCE_JOURNAL_LINE : "consolidates Div 07"
```

---

## 6. User & Organization Architecture

Implemented in `backend/apps/accounts/models.py` and configured as `AUTH_USER_MODEL = "accounts.User"` **before** the first migration:

- **Six User Categories (`UserCategory`):**
  1. `platform_owner` — Platform Owner / Super Admin
  2. `platform_employee` — Platform Employee
  3. `company_admin` — Company Admin
  4. `company_employee` — Company Employee
  5. `independent_agent` — Independent Agent / Broker
  6. `customer_owner` — Customer / Property Owner (supports multi-label `customer_classifications` JSON array: buyer, seller, tenant, landlord, property_owner)
- **Single-Company Environment with Logical Separation:**
  - No multi-company tenant foreign keys, no multi-company registrations, no SaaS subscription tables, and no separate company workspaces.
  - `organization_type` (`platform`, `company`, `independent`, `customer`), `is_platform_user`, and `is_company_staff` are automatically synchronized from `user_category` on user creation and save.
  - Platform-level users (`platform_owner`, `platform_employee`) have `has_automatic_company_record_access == False` — they do **not** automatically receive access to private company operational records.
  - `can_manage_employee(target_user)` enforces strict administrative boundaries: Platform Owner manages Platform Employees; Company Admin manages Company Employees, departments, roles, and permissions.
- **Granular RBAC (`UserDivisionPermission`):**
  - Stores per-user, per-division, and optional per-subsection permissions: `can_view`, `can_create`, `can_edit`, `can_delete`, `can_approve`, `can_export`, `record_scope` (`all`, `company`, `assigned`, `own`), `is_active`, and `granted_by` (FK to granting admin with cross-boundary validation in `clean()`).
  - Enforces `UniqueConstraint(fields=["user", "division_code", "subsection_code"], name="uq_user_division_subsection_perm")`.

---

## 7. Django Application Structure

Every operational app under `backend/apps/` (`marketplace`, `assets`, `crm`, `rentals`, `construction`, `transactions`, `finance`, `agents`, `marketing`, `analytics`, `administration`) contains a clean, uniform scaffold:

- `apps.py` — AppConfig registered in `INSTALLED_APPS`
- `models.py` — Database models (ready for Phase 3+ implementation)
- `serializers.py` — DRF serializers
- `views.py` — DRF viewsets / APIViews
- `permissions.py` — Division-specific DRF permission classes
- `services.py` — Business logic & cross-division transactional workflows
- `urls.py` — Mounted under `/api/v1/<app_name>/` in `config/urls.py`
- `tests.py` — Unit & integration test module

---

## 8. MySQL Configuration & Verification Results

- **Database Engine:** `django.db.backends.mysql` via `PyMySQL==1.1.1` (`pymysql.install_as_MySQLdb()` in `config/__init__.py`)
- **Character Set & Strict Mode:** `charset: utf8mb4`, `init_command: SET sql_mode='STRICT_TRANS_TABLES'`
- **Verified Locally:**
  - Connected to **MySQL 8.0.46** on `127.0.0.1:3306`.
  - Created database `keystone_real_estate` (`CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`).
  - Executed `python manage.py check` → `System check identified no issues (0 silenced).`
  - Executed `python manage.py makemigrations accounts` → Generated `apps/accounts/migrations/0001_initial.py` and incremental migration `apps/accounts/migrations/0002_user_organization_type_and_more.py` (adding `organization_type`, `granted_by`, `is_active`, and composite index without resetting existing data).
  - Executed `python manage.py migrate` → All migrations (`contenttypes`, `auth`, `accounts.0001_initial`, `accounts.0002_user_organization_type_and_more`, `admin`, `sessions`) applied cleanly.
  - Verified 11 MySQL tables in `keystone_real_estate`, including `accounts_user` and `accounts_user_division_permission`.
  - Executed `python manage.py test apps.core --verbosity=2` → **4/4 tests passed** (Health endpoint with live MySQL connection check, `organization_type` & logical separation across all 6 user categories, Platform vs. Company Admin management boundaries + private company record isolation, and `UserDivisionPermission` unique constraint enforcement).

---

## 9. Installation & Local Setup Instructions

```powershell
# 1. Navigate to backend directory
cd backend

# 2. Create and activate virtual environment
python -m venv venv
.\venv\Scripts\Activate.ps1

# 3. Install dependencies
python -m pip install -r requirements.txt

# 4. Configure environment variables
Copy-Item .env.example .env
# Edit backend/.env with your local MySQL credentials and a secure DJANGO_SECRET_KEY

# 5. Ensure MySQL database exists (utf8mb4)
# CREATE DATABASE IF NOT EXISTS keystone_real_estate CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

# 6. Apply migrations
python manage.py migrate

# 7. Run verification tests
python manage.py test apps.core

# 8. Start development server
python manage.py runserver 127.0.0.1:8000
```

Health check URL: `http://127.0.0.1:8000/api/v1/health/`

---

## 10. Environment Variable Explanation (`backend/.env.example`)

| Variable | Description |
|---|---|
| `DJANGO_SECRET_KEY` | Django cryptographic signing key (must be a strong random value in production; never committed) |
| `DJANGO_DEBUG` | `True` for local development, `False` in production |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated allowed hostnames (e.g., `localhost,127.0.0.1`) |
| `MYSQL_DATABASE` | Target MySQL database name (e.g., `keystone_real_estate`) |
| `MYSQL_USER` | MySQL username |
| `MYSQL_PASSWORD` | MySQL password (stored only in local gitignored `.env`) |
| `MYSQL_HOST` | MySQL host (e.g., `127.0.0.1`) |
| `MYSQL_PORT` | MySQL port (default `3306`) |
| `CORS_ALLOWED_ORIGINS` | Comma-separated frontend origins allowed to call the API (e.g., `http://localhost:5173,http://127.0.0.1:5173`) |
| `JWT_ACCESS_TOKEN_LIFETIME_MINUTES` | Access token lifetime in minutes (default `60`) |
| `JWT_REFRESH_TOKEN_LIFETIME_DAYS` | Refresh token lifetime in days (default `7`) |

---

## 11. Completed Tasks (Phase 1)

- [x] Full inspection and data-flow analysis of `frontend/` across all 6 user categories and 11 divisions.
- [x] Created isolated `backend/` folder structure with 13 modular Django apps (`core`, `accounts`, + 11 division scaffolds).
- [x] Designed complete single-company MySQL database schema and ER diagram (`backend/DATABASE_DESIGN.md`).
- [x] Configured Django 5.1.7, DRF 3.15.2, SimpleJWT 5.5.0, CORS headers, `django-filter`, `python-dotenv`, and PyMySQL 1.1.1.
- [x] Implemented `apps.core` base models (`TimeStampedModel`, `SoftDeleteModel`, `BaseDomainModel`), normalized exception handler, and `/api/v1/health/` endpoint.
- [x] Implemented custom `accounts.User` model and `UserDivisionPermission` RBAC model before initial migrations.
- [x] Verified live MySQL 8.0.46 connection, created `keystone_real_estate`, ran initial migrations, and passed all 3 foundation tests.

---

## 12. Pending Tasks (Future Phases)

- **Backend Phase 2:** Full JWT authentication endpoints (login, refresh, logout, password reset), customer & independent agent registration workflows, admin-driven employee account creation, and server-side DRF RBAC permission classes.
- **Backend Phases 3+:** Implement models, serializers, viewsets, and transactional cross-division services for Divisions 01–11.
- **Frontend–Backend Integration Phase:** Connect `frontend/` Redux/Axios services to live Django REST API endpoints and remove mock auth/data fallbacks.

---

## 13. Issues & Discrepancies Discovered in the Existing Frontend

1. **Multi-Company SaaS vs. Single-Company Backend Architecture (Major Discrepancy):**  
   The existing `frontend/` (developed during Frontend Phases 1–9) includes multi-company mock constructs (`comp-meridian`, `comp-harborstone`, public Company Registration at `/auth/register/company`, Company Directory at `/companies`, Subscription Plans in Division 11.1, and an `X-Company-ID` header in `apiClient.ts`). However, Backend Phase 1 explicitly mandates **one real estate company's shared management environment** without multi-company SaaS workspaces or independent company registrations.
2. **Legacy Route Naming Mismatches in `frontend/src/constants/divisions.ts`:**  
   Division 02 (Property & Asset Management) routes to `/divisions/companies` and Division 10 (Analytics & BI) routes to `/divisions/employees` due to Phase 1 placeholder URLs. The backend uses clean semantic prefixes (`/api/v1/assets/`, `/api/v1/analytics/`, `/api/v1/administration/`).
3. **Mock-Only Auth & Data Persistence:**  
   Frontend authentication currently uses `localStorage`/`sessionStorage` mock sessions and in-memory Redux slices; no real backend token validation or database persistence is wired yet.
4. **User Name Representation:**  
   Frontend mock auth uses a single `name` string, while Django's custom `User` model stores `first_name` and `last_name` with a computed `full_name` property (Phase 2 serializers should expose `full_name` alongside `first_name`/`last_name` for seamless frontend compatibility).

---

## 14. Architectural Decisions for Later Phases

1. **Maintain Single-Company Shared Environment:** Do not introduce `company_id` tenant partitioning across operational tables. Model the single company via `admin_company_profile`, `admin_branch`, and `admin_department`. When integrating the frontend later, retire or simplify legacy multi-company UI routes (e.g., `/auth/register/company` and company-subscription screens) to align with the single-company backend.
2. **Enforce Backend RBAC on Every Endpoint:** Never rely on frontend sidebar hiding. Every DRF ViewSet must enforce both `account_status == "active"`, `is_platform_user` / `is_company_staff` scope separation, and `UserDivisionPermission` action flags (`view`, `create`, `edit`, `delete`, `approve`, `export`, `record_scope`).
3. **Guarantee Financial Deduplication:** All financial postings into Division 07 (`finance_journal_entry`) must go through a centralized `finance/services.py` helper enforcing `UNIQUE(source_division, source_record_id, entry_type)` and separating pending bills/payments, refundable deposits, landlord funds, and loans from operating revenue/expenses.
4. **Preserve Status vs. Legal Verification Separation:** Uploading a document in Divisions 02, 05, 06, or 11 must default to `review_status="uploaded"` and require an explicit authorized review action to become `"verified"`.
5. **Keep Division 10 Read-Only:** Analytics endpoints must compute metrics dynamically from Divisions 01–09 and 11 without creating duplicate operational tables.
6. **Frontend–Backend Compatibility Contract:**
   - The backend ignores the frontend's optional `X-Company-ID` header (`frontend/src/services/apiClient.ts`) rather than rejecting requests, preserving seamless compatibility.
   - Phase 2 auth serializers will return `organization_type`, `user_category`, `full_name` (computed from `first_name` + `last_name`), `assigned_divisions`, `assigned_subsections`, and `permissions` in the format expected by the React/Redux auth slice.
   - When wiring the frontend to the live backend in later phases, multi-company UI routes (`/auth/register/company`, multi-company directory, and SaaS subscription screens) will be retired or simplified to reflect the single real estate company workspace.
