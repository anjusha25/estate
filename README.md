# Keystone Real Estate Management Platform

A full-stack, single-company Real Estate Management Platform built with **Django REST Framework**, **Supabase (PostgreSQL 15+ & Storage)**, and **React + TypeScript + Vite**, covering all **11 operational business divisions** with unified JWT authentication, granular role-based access control (RBAC), double-entry accounting, and standardized **Indian Rupee (₹ / INR)** currency formatting.

---

## A. Project Overview

- **Architecture:** Single-company shared management system with strict logical separation between Platform-level Administration (`11.1`) and Company-level Operations (`01`–`10`, `11.2`, `11.3`). No multi-tenant or multi-company registration.
- **Currency:** Standardized on **Indian Rupees (`₹` / `INR`)** using Indian numbering (`en-IN`, e.g., `₹1,000`, `₹25,000`, `₹1,00,000`, `₹1,00,00,000`) on the frontend and `DecimalField` arithmetic on the backend.
- **Six Account Categories (Single Unified Login):**
  1. Platform Owner / Super Admin
  2. Platform Employees
  3. Company Admin
  4. Company Employees
  5. Independent Agents / Brokers
  6. Customers / Property Owners
- **All 11 Business Divisions:**
  - **01** — Property Marketplace & Listings (`/api/v1/marketplace/`)
  - **02** — Property & Asset Management (`/api/v1/assets/`)
  - **03** — CRM, Sales & Customer Management (`/api/v1/crm/`)
  - **04** — Rental, Lease & Tenant Management (`/api/v1/rentals/`)
  - **05** — Project, Construction & Development Management (`/api/v1/construction/`)
  - **06** — Booking, Transactions & Documentation (`/api/v1/transactions/`)
  - **07** — Finance, Accounting & Investment Management (`/api/v1/finance/`)
  - **08** — Agent, Broker & Partner Management (`/api/v1/agents/`)
  - **09** — Marketing, Advertising & Service Marketplace (`/api/v1/marketing/`)
  - **10** — Analytics & Business Intelligence (`/api/v1/analytics/`)
  - **11** — Administration & HR Management (`/api/v1/administration/`)

---

## B. Technology Stack

- **Backend:** Python 3.12+, Django, Django REST Framework, SimpleJWT (with token blacklisting), `django-filter`, `django-cors-headers`, `drf-spectacular` (OpenAPI 3.0), `psycopg` (PostgreSQL), `dj-database-url`, `supabase` (Supabase Storage).
- **Frontend:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Redux Toolkit, React Router v7, Axios, Radix UI, Lucide React, Recharts, Vitest.

---

## C. Project Folder Structure

```text
.
├── backend/
│   ├── config/                 # Django settings, root URLs, WSGI/ASGI
│   ├── apps/
│   │   ├── core/               # BaseDomainModel, SoftDeleteModel, exception handler, validators
│   │   ├── accounts/           # Custom User, JWT auth, RBAC permissions, seed_demo_accounts command
│   │   ├── marketplace/        # Division 01
│   │   ├── assets/             # Division 02
│   │   ├── crm/                # Division 03
│   │   ├── rentals/            # Division 04
│   │   ├── construction/       # Division 05
│   │   ├── transactions/       # Division 06
│   │   ├── finance/            # Division 07
│   │   ├── agents/             # Division 08
│   │   ├── marketing/          # Division 09
│   │   ├── analytics/          # Division 10
│   │   └── administration/     # Division 11
│   ├── DATABASE_DESIGN.md      # Full MySQL schema & ER documentation
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/         # Shared UI, auth, dashboard, marketplace & division components
│   │   ├── constants/          # Divisions & navigation config
│   │   ├── hooks/              # useAuth, useNotifications
│   │   ├── layouts/            # PublicLayout, DashboardLayout (relative navbar), AuthLayout
│   │   ├── pages/              # Auth, role dashboards, public pages & Divisions 01-11
│   │   ├── routes/             # RouteGuard, routePaths, AppRouter
│   │   ├── services/           # apiClient, authService, platformApiService, endpoints
│   │   ├── store/              # Redux Toolkit store & slices
│   │   └── utils/              # formatCurrency (en-IN / INR), permissions, marketplace helpers
│   ├── package.json
│   └── .env.example
├── README.md
└── FINAL_PROJECT_REPORT.md
```

---

## D. Installation Requirements

- **Python** 3.12+
- **Node.js** 20+ and **npm** 10+
- **Supabase** project (PostgreSQL 15+ & Supabase Storage) or local **PostgreSQL 15+**

---

## E. Database & Supabase Setup

1. Create a Supabase project (or start a local PostgreSQL 15+ instance).
2. Copy `backend/.env.example` to `backend/.env` and configure:
   - `DATABASE_URL` (Supabase Postgres URI, port `6543` for Supavisor transaction pooler or `5432` for direct migrations)
   - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server-side only)
   - `USE_SUPABASE_STORAGE=True` (or `False` to use local `MEDIA_ROOT` in development)
3. See [backend/SUPABASE_MIGRATION_GUIDE.md](backend/SUPABASE_MIGRATION_GUIDE.md) for RLS setup, storage bucket initialization, and MySQL-to-PostgreSQL data migration.

---

## F. Backend Setup

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
python manage.py migrate
python manage.py check
python manage.py runserver 8000
```

Run backend tests (against PostgreSQL, or with `TEST_USE_SQLITE=True` for offline runs):

```powershell
python manage.py test
```

---

## G. Frontend & Single-URL Production Setup

### Development Mode (Vite Proxy + Django)
1. Ensure `frontend/.env` has `VITE_API_BASE_URL=/api/v1`.
2. Start Django on port `8000` and Vite on port `5173` (Vite proxies `/api`, `/admin`, and `/media` to Django):
   ```powershell
   cd frontend
   npm install
   npm run dev
   ```
   Run frontend checks:
   ```powershell
   npm run lint
   npm run test
   npm run build
   ```

### Single-URL Production Mode (Django + WhiteNoise + Gunicorn)
Django serves the compiled React build (`frontend/dist/`) at `/` and all client-side React Router routes, while serving `/api/v1/*`, `/admin/`, `/static/`, and `/assets/` under **one domain**:

1. Build the React frontend:
   ```powershell
   cd frontend
   npm run build
   ```
2. Collect Django static files:
   ```powershell
   cd ../backend
   .\venv\Scripts\python.exe manage.py collectstatic --noinput
   ```
3. Configure `backend/.env` for production (`DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS=yourdomain.com`, `CSRF_TRUSTED_ORIGINS=https://yourdomain.com`).
4. Start the production WSGI server (Linux/Docker):
   ```bash
   gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --timeout 120
   ```
   *(On Windows local testing, you can also verify the single-URL build at `http://127.0.0.1:8000/`.)*

---

## H. Login & Development Demo Credentials

All six account categories sign in through the single unified login page (`http://localhost:5173/auth/login`) backed by `POST /api/v1/auth/login/` (accepts either **email** or **username**).

To recreate or refresh all six local development demo accounts in a development environment (`DJANGO_DEBUG=True`):

```powershell
cd backend
.\venv\Scripts\python.exe manage.py seed_demo_accounts
```

> **Note:** The credentials below are **local development demo accounts only** generated by `seed_demo_accounts`. Change or disable these accounts before any production deployment, and never place real database passwords, `.env` values, or Django `SECRET_KEY` values in this README.

#### Platform Owner / Super Admin (Primary Superuser)

- **Role Name:** Platform Owner / Super Admin
- **Username:** `platform_owner_demo`
- **Email:** `platform.owner@keystone.demo`
- **Password:** `KeystoneDemo!Owner2026`
- **Web App Login URL:** `http://localhost:5173/auth/login`
- **Expected Dashboard URL:** `http://localhost:5173/platform-admin`
- **Django Admin URL:** `http://localhost:8000/admin/`

#### All 6 Main Demo Accounts

| #   | Account Category | Role Name | Username | Email | Password | Login URL | Expected Dashboard URL |
| --- | ---------------- | --------- | -------- | ----- | -------- | --------- | ---------------------- |

| 1 | **Company Admin** | Company Administrator | `company_admin_demo` | `KeystoneDemo!CAdmin2026` | `KeystoneDemo!CAdmin2026` | `http://localhost:5173/auth/login` | `http://localhost:5173/company-admin` |
| 2 | **Company Employee** | Sales & Operations Executive | `company_emp_demo` | `company.employee@keystone.demo` | `KeystoneDemo!CEmp2026` | `http://localhost:5173/auth/login` | `http://localhost:5173/employee` |

| 3 | **Customer / Property Owner** | Customer / Property Owner | `customer_owner_demo` | `customer.owner@keystone.demo` | `KeystoneDemo!Cust2026` | `http://localhost:5173/auth/login` | `http://localhost:5173/customer` |

A standalone local copy is also generated in the gitignored [`DEMO_CREDENTIALS.md`](./DEMO_CREDENTIALS.md) file whenever `seed_demo_accounts` is run.

---

## I. API Documentation

With the backend running on port `8000`:

- **Swagger UI:** `http://localhost:8000/api/v1/docs/`
- **ReDoc:** `http://localhost:8000/api/v1/redoc/`
- **OpenAPI 3.0 Schema:** `http://localhost:8000/api/v1/schema/`

---

## J. Testing

- **Backend (all 11 divisions + core + auth):** `cd backend && .\venv\Scripts\python.exe manage.py test`
- **Frontend (Vitest unit & integration checks):** `cd frontend && npm run test`
- **Frontend (TypeScript & production build):** `cd frontend && npm run build`

---

## K. Known Limitations

- Live payment gateways, live bank feeds, and external government KYC/tax filing APIs are intentionally omitted; payments, KYC, and tax records use internal verification workflows with idempotency keys and audit trails.
- Analytics reports support JSON and CSV downloads; binary PDF rendering is not bundled.
- AI predictive analytics are intentionally excluded.
