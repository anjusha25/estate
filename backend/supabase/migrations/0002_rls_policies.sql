-- Keystone Real Estate Management Platform
-- Supabase PostgreSQL Row Level Security (RLS) & Storage Policies
--
-- Architecture Notes:
-- 1. Django REST Framework connects to Supabase PostgreSQL using its configured
--    database role and enforces primary RBAC in Python (apps.accounts.permissions).
-- 2. Enabling RLS on all application tables ensures Supabase PostgREST (`anon` /
--    `authenticated` API keys) CANNOT access private tables by default (deny-all).
-- 3. For deployments using a non-superuser PostgreSQL role with RLS enforced,
--    apps/core/rls.py sets transaction-scoped (`SET LOCAL`) variables:
--      - app.current_user_id
--      - app.current_user_category
--      - app.is_authenticated
--    Transaction-local settings are automatically cleared on COMMIT/ROLLBACK and
--    never leak across Supavisor / PgBouncer pooled connections.

BEGIN;

-- ---------------------------------------------------------------------------
-- 1. Transaction-scoped context helper functions
-- ---------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS app;

CREATE OR REPLACE FUNCTION app.current_user_id()
RETURNS bigint
LANGUAGE sql
STABLE
AS $$
    SELECT NULLIF(current_setting('app.current_user_id', true), '')::bigint;
$$;

CREATE OR REPLACE FUNCTION app.current_user_category()
RETURNS text
LANGUAGE sql
STABLE
AS $$
    SELECT COALESCE(NULLIF(current_setting('app.current_user_category', true), ''), '');
$$;

CREATE OR REPLACE FUNCTION app.is_company_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
    SELECT app.current_user_category() = 'company_admin';
$$;

CREATE OR REPLACE FUNCTION app.is_platform_owner()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
    SELECT app.current_user_category() = 'platform_owner';
$$;

-- ---------------------------------------------------------------------------
-- 2. Enable RLS on ALL tables in public schema (default-deny for anon/authenticated)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
    rec RECORD;
BEGIN
    FOR rec IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', rec.tablename);
    END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 3. Scoped RLS policies for transaction-local context (when enforced)
-- ---------------------------------------------------------------------------
-- Accounts: users can read their own row; Platform Owner & Company Admin can manage their pools
DROP POLICY IF EXISTS accounts_user_self_or_admin ON public.accounts_user;
CREATE POLICY accounts_user_self_or_admin ON public.accounts_user
    FOR ALL
    USING (
        id = app.current_user_id()
        OR app.is_platform_owner()
        OR app.is_company_admin()
    )
    WITH CHECK (
        id = app.current_user_id()
        OR app.is_platform_owner()
        OR app.is_company_admin()
    );

-- Marketplace: published & approved listings are publicly readable; drafts/private only to creator/agent/company_admin
DROP POLICY IF EXISTS marketplace_listing_scoped_select ON public.marketplace_property_listing;
CREATE POLICY marketplace_listing_scoped_select ON public.marketplace_property_listing
    FOR SELECT
    USING (
        (listing_status = 'published' AND approval_status = 'approved' AND is_deleted = false)
        OR created_by_id = app.current_user_id()
        OR assigned_agent_id = app.current_user_id()
        OR app.is_company_admin()
    );

-- Favourites: strictly scoped to the owning user
DROP POLICY IF EXISTS marketplace_favourite_own ON public.marketplace_property_favourite;
CREATE POLICY marketplace_favourite_own ON public.marketplace_property_favourite
    FOR ALL
    USING (user_id = app.current_user_id())
    WITH CHECK (user_id = app.current_user_id());

-- ---------------------------------------------------------------------------
-- 4. Supabase Storage Bucket & Policies (keystone-media)
-- ---------------------------------------------------------------------------
-- Create private bucket by default; Django backend issues signed URLs via service_role.
INSERT INTO storage.buckets (id, name, public)
VALUES ('keystone-media', 'keystone-media', false)
ON CONFLICT (id) DO NOTHING;

-- Restrict direct anon/authenticated writes to storage.objects; all uploads go
-- through the authenticated Django API using the server-side service_role key.
DROP POLICY IF EXISTS keystone_media_service_role_all ON storage.objects;
CREATE POLICY keystone_media_service_role_all ON storage.objects
    FOR ALL
    TO service_role
    USING (bucket_id = 'keystone-media')
    WITH CHECK (bucket_id = 'keystone-media');

COMMIT;
