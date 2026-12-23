# Estate Complete QA & Single-URL Deployment Report

**Date:** 2026-12-23  
**Stack:** Django 6.1.4 + DRF + SimpleJWT + WhiteNoise + Gunicorn | React 19 + TypeScript 5.8 + Vite 6 | Supabase (PostgreSQL 17.12 & Storage)

---

## 1. Executive Summary

| Metric | Result |
|---|---|
| **Live Supabase QA Audit (`qa_audit_live.py`)** | **47 / 47 passed** (0 failed) |
| **Django Automated Test Suite (`manage.py test`)** | **39 / 39 passed** (0 failed; run with `TEST_USE_SQLITE=True` for isolated test DB) |
| **Frontend Vitest Suite (`npm run test`)** | **4 / 4 passed** (0 failed) |
| **TypeScript Check (`npm run lint`)** | **Passed** (0 errors) |
| **Vite Production Build (`npm run build`)** | **Passed** (2,439 modules → `frontend/dist/`) |
| **Live Single-URL Routing Verification** | **Passed** (`/`, nested SPA routes, `/assets/*.js`, `/admin/login/`, `/api/v1/health/`, JSON 404 on `/api/*`) |
| **Browser UI Automation (`browser` subagent)** | **Blocked** (Chrome remote debugging `DevToolsActivePort` not enabled on host) |

---

## 2. Bugs Identified & Fixed

| Severity | Issue | Root Cause | Fix & Regression Test |
|---|---|---|---|
| **Medium** | `Division01MarketplaceTests` failed (`IntegrityError: UNIQUE constraint failed: marketplace_property_category.slug`) on fresh databases | Migration `0005_seed_property_categories` seeds `"villa"`, and `tests.py` called `PropertyCategory.objects.create(slug="villa")` instead of `get_or_create`. | Updated `apps/marketplace/tests.py` to use `PropertyCategory.objects.get_or_create(...)`. Verified in 39-test suite. |
| **Medium** | Missing Django migration files for `assets` and `rentals` `category_group` choices | Model choices were updated without generating `0002` / `0003` migrations. | Generated `apps/assets/migrations/0002_alter_propertyacquisition_category_group_and_more.py` and `apps/rentals/migrations/0003_alter_rentalproperty_category_group.py`. |
| **Medium** | `0002_rls_policies.sql` only enabled RLS on a hardcoded list of ~59 tables | Remaining Django/auth/blacklist/M2M tables in `public` (out of 97 total) were not included in the loop. | Updated `backend/supabase/migrations/0002_rls_policies.sql` to dynamically enable RLS on **all 97/97 tables** in `pg_tables WHERE schemaname = 'public'`. |
| **Low** | `assets/tests.py` string-compared `paid_total` (`"4500.00"`), failing on SQLite `Sum()` (`"4500"`) | SQLite returns unpadded numeric strings on aggregate sums whereas PostgreSQL returns `Decimal('4500.00')`. | Updated assertion in `apps/assets/tests.py` to compare `Decimal(str(...))`. |
| **Low (Open)** | `drf-spectacular` emits warnings for `APIView` classes without `serializer_class` and `get_queryset()` accessing `request.user.user_category` during anonymous schema generation | Schema introspection runs without an authenticated user. | OpenAPI schema still generates (`200 OK`); adding `@extend_schema` / `swagger_fake_view` guards is recommended as a cleanup. |

**Remaining Bugs:** 0 critical/high/medium bugs; 1 low-severity OpenAPI schema warning item noted above.

---

## 3. Detailed Verification Results

### Backend & Database (Supabase PostgreSQL 17.12)
- **System Check:** `python manage.py check` → `0` issues.
- **Schema & Migrations:** `makemigrations --check --dry-run` → `No changes detected`. All migrations applied to Supabase PostgreSQL (`97` tables, `949` indexes, `243` foreign keys).
- **Storage:** `SupabaseStorage` (`keystone-media` bucket) verified live with `USE_SUPABASE_STORAGE=True` (upload, `exists`, `size`, signed URL, download, delete, and `ImageField` multipart upload via `/api/v1/marketplace/properties/<id>/images/`).

### Authentication & RBAC (All 6 User Categories)
- Verified live against Supabase PostgreSQL: `platform_owner`, `platform_employee`, `company_admin`, `company_employee`, `independent_agent`, `customer_owner`.
- Verified customer registration, pending agent login block (`403`), suspended/disabled account login blocks (`403`), invalid credentials (`401`), JWT refresh, logout token blacklisting, invalid JWT rejection (`401`), and forgot-password flow (`200`).
- Verified RBAC boundaries: unauthenticated (`401`), `platform_owner` blocked from private company `assets`/`finance` (`403`), `company_admin` blocked from `11.1` platform settings (`403`), `customer_owner` blocked from `/api/v1/users/` (`403`).

### Domain Workflows & Single-URL Routing
- Verified live CRUD across **Marketplace, Assets, CRM, Rentals, Finance, Marketing, and Administration**.
- Verified Single-URL deployment (`frontend/dist/` + WhiteNoise + `config/urls.py`):
  - `/`, `/dashboard`, `/marketplace`, `/assets`, `/crm`, `/rentals`, `/finance`, `/marketing`, `/administration` → `200 OK` serving React `index.html`.
  - `/assets/*.js` → `200 OK` via WhiteNoise (`WHITENOISE_ROOT`).
  - `/admin/login/` → `200 OK` Django Admin.
  - `/api/v1/does-not-exist/` → `404` JSON (`{"status": 404, "code": "NOT_FOUND", ...}`), not `index.html`.

### Security & Performance
- **Security:** RLS enabled on **97 / 97** `public` tables; `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` absent from `frontend/`; SQLi payload in search safely parameterized (`200`); `.exe` file upload rejected (`400`); `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, and `SECURE_PROXY_SSL_HEADER` configured.
- **Performance (Remote Supabase):** Paginated marketplace list (`381.1ms`, `2` queries), Finance dashboard (`1406.8ms`, `7` queries), Assets report (`3067.5ms`, `16` queries).

### Browser Testing Results
- Automated Chrome DevTools browser testing was **blocked** because Chrome remote debugging (`DevToolsActivePort`) was not enabled on the host machine.

---

## 4. Recommended Next Steps

1. Start the application and manually verify the UI at `http://127.0.0.1:8000/` (or enable Chrome remote debugging via `chrome://inspect/#remote-debugging` for automated browser QA).
2. If migrating existing MySQL records, run `backend/scripts/migrate_mysql_to_postgres.py --dry-run` first after setting `MYSQL_*` in `backend/.env`.
3. For production deployment, set `DJANGO_DEBUG=False`, `DJANGO_ALLOWED_HOSTS`, and `CSRF_TRUSTED_ORIGINS` in `backend/.env`, and run `gunicorn config.wsgi:application --bind 0.0.0.0:8000 --workers 3 --timeout 120`.
