# Keystone — MySQL to Supabase (PostgreSQL & Storage) Migration Guide

## 1. Architecture Overview

### Original Architecture
- **Backend:** Django REST Framework + SimpleJWT + `PyMySQL` (`django.db.backends.mysql`)
- **Database:** MySQL 8.0 (`keystone_real_estate`)
- **Media Storage:** Local filesystem (`MEDIA_ROOT = backend/media/`)

### Target Supabase Architecture
- **Backend:** Django REST Framework + SimpleJWT (preserved 100%, including custom `accounts.User`, 6 user categories, approval lifecycle, and `UserDivisionPermission` RBAC)
- **Database:** Supabase PostgreSQL 15+ via `psycopg[binary]` (`django.db.backends.postgresql`) and `dj-database-url`
- **Connection Pooling:** Supports Supabase Supavisor transaction pooler (port `6543`, `CONN_MAX_AGE=0`, `DISABLE_SERVER_SIDE_CURSORS=True`) and direct connections (port `5432`)
- **Media Storage:** `apps.core.storage.SupabaseStorage` (via `supabase` SDK + `SUPABASE_SERVICE_ROLE_KEY`), with automatic `FileSystemStorage` fallback for local dev/testing when `USE_SUPABASE_STORAGE=False`
- **Row Level Security (RLS):** Default-deny RLS enabled on all application tables (`backend/supabase/migrations/0002_rls_policies.sql`) plus transaction-scoped `SET LOCAL` helpers (`apps/core/rls.py`)

---

## 2. Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and fill in your Supabase project values:

| Variable | Required | Description |
|---|---|---|
| `DJANGO_SECRET_KEY` | Yes | Django cryptographic signing key |
| `DJANGO_DEBUG` | Yes | `True` for local dev, `False` for production |
| `DATABASE_URL` | Yes | Supabase Postgres URI (`postgresql://postgres.<ref>:<pass>@...`) |
| `SUPABASE_DB_USE_POOLER` | Yes | `True` for port `6543` (Supavisor), `False` for direct port `5432` |
| `SUPABASE_DB_SSLMODE` | Yes | `require` for Supabase |
| `SUPABASE_URL` | Storage | `https://<project-ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Optional | Supabase publishable/anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Storage | Server-side secret key (NEVER expose to frontend) |
| `USE_SUPABASE_STORAGE` | Yes | `True` for Supabase Storage, `False` for local `MEDIA_ROOT` |
| `SUPABASE_STORAGE_BUCKET` | Storage | Bucket name (default: `keystone-media`) |
| `SUPABASE_STORAGE_PUBLIC` | Storage | `False` (uses signed URLs) or `True` |

---

## 3. Schema & RLS Setup on Supabase

1. **Apply Django Migrations to Supabase PostgreSQL** (use direct port `5432` in `DATABASE_URL` for DDL migrations):
   ```powershell
   cd backend
   .\venv\Scripts\python.exe manage.py migrate
   ```
   *(Reference DDL is also versioned in `backend/supabase/migrations/0001_initial_schema.sql`.)*

2. **Apply Row Level Security & Storage Bucket Policies**:
   Run `backend/supabase/migrations/0002_rls_policies.sql` in the **Supabase SQL Editor** (or via `psql "$DATABASE_URL" -f supabase/migrations/0002_rls_policies.sql`).

3. **Initialize Storage Bucket**:
   ```powershell
   .\venv\Scripts\python.exe manage.py init_supabase_storage
   ```

---

## 4. Migrating Existing MySQL Data

The migration script (`backend/scripts/migrate_mysql_to_postgres.py`) reads from MySQL in **read-only** mode, inserts rows into Supabase PostgreSQL in topological foreign-key order preserving primary keys and timestamps, synchronizes all PostgreSQL `IDENTITY` sequences, and verifies row counts.

1. Temporarily install `pymysql` in your migration environment if needed:
   ```powershell
   .\venv\Scripts\python.exe -m pip install pymysql
   ```
2. Set `MYSQL_HOST`, `MYSQL_PORT`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` and `DATABASE_URL` in `backend/.env`.
3. Dry-run to inspect MySQL table counts:
   ```powershell
   .\venv\Scripts\python.exe scripts/migrate_mysql_to_postgres.py --dry-run
   ```
4. Run the migration:
   ```powershell
   .\venv\Scripts\python.exe scripts/migrate_mysql_to_postgres.py
   ```
5. If migrating local `backend/media/` files to Supabase Storage, upload them to the `keystone-media` bucket preserving their relative paths (matching `FileField`/`ImageField` values).

---

## 5. Production Deployment Checklist

- Set `DJANGO_DEBUG=False` and configure `DJANGO_ALLOWED_HOSTS` and `CORS_ALLOWED_ORIGINS`.
- Use Supabase Supavisor transaction pooler (`port 6543`, `SUPABASE_DB_USE_POOLER=True`) for web workers.
- Keep `SUPABASE_SERVICE_ROLE_KEY` and `DATABASE_URL` strictly in server environment variables.
- Run `python manage.py collectstatic --noinput` and `python manage.py check --deploy`.
