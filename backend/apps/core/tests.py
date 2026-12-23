from unittest.mock import MagicMock

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.db import IntegrityError
from django.test import TestCase
from rest_framework.test import APIClient

from apps.core.rls import rls_atomic_context
from apps.core.storage import SupabaseStorage

from apps.accounts.models import (
    AccountStatus,
    OrganizationType,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)


class HealthCheckTests(TestCase):
    def test_health_endpoint_returns_ok(self):
        client = APIClient()
        response = client.get("/api/v1/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(response.data["database"], "connected")


class SingleCompanyUserArchitectureTests(TestCase):
    def test_organization_type_and_logical_separation_for_all_categories(self):
        owner = User.objects.create_superuser(
            email="owner@keystone.local",
            username="owner_admin",
            password="StrongTestPassword!123",
            first_name="Platform",
            last_name="Owner",
        )
        self.assertEqual(owner.full_name, "Platform Owner")
        self.assertEqual(owner.organization_type, OrganizationType.PLATFORM)
        self.assertTrue(owner.is_platform_user)
        self.assertFalse(owner.is_company_staff)
        # Platform Owner must NOT automatically get private company operational access
        self.assertFalse(owner.has_automatic_company_record_access)

        platform_emp = User.objects.create_user(
            email="pemp@keystone.local",
            username="platform_emp",
            password="StrongTestPassword!123",
            first_name="Platform",
            last_name="Support",
            user_category=UserCategory.PLATFORM_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        self.assertEqual(platform_emp.organization_type, OrganizationType.PLATFORM)
        self.assertTrue(platform_emp.is_platform_user)
        self.assertFalse(platform_emp.is_company_staff)
        self.assertFalse(platform_emp.has_automatic_company_record_access)

        company_admin = User.objects.create_user(
            email="cadmin@keystone.local",
            username="company_admin",
            password="StrongTestPassword!123",
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.assertEqual(company_admin.organization_type, OrganizationType.COMPANY)
        self.assertFalse(company_admin.is_platform_user)
        self.assertTrue(company_admin.is_company_staff)
        self.assertTrue(company_admin.has_automatic_company_record_access)

        company_emp = User.objects.create_user(
            email="cemp@keystone.local",
            username="rental_emp",
            password="StrongTestPassword!123",
            first_name="Rental",
            last_name="Coordinator",
            user_category=UserCategory.COMPANY_EMPLOYEE,
            department_name="Rentals",
            designation="Rental Coordinator",
            account_status=AccountStatus.ACTIVE,
        )
        self.assertEqual(company_emp.organization_type, OrganizationType.COMPANY)
        self.assertFalse(company_emp.is_platform_user)
        self.assertTrue(company_emp.is_company_staff)
        self.assertFalse(company_emp.has_automatic_company_record_access)

        agent = User.objects.create_user(
            email="agent@keystone.local",
            username="ind_agent",
            password="StrongTestPassword!123",
            first_name="Independent",
            last_name="Agent",
            user_category=UserCategory.INDEPENDENT_AGENT,
        )
        self.assertEqual(agent.organization_type, OrganizationType.INDEPENDENT)
        self.assertFalse(agent.is_platform_user)
        self.assertFalse(agent.is_company_staff)

        customer = User.objects.create_user(
            email="cust@keystone.local",
            username="buyer_one",
            password="StrongTestPassword!123",
            first_name="Customer",
            last_name="Buyer",
            user_category=UserCategory.CUSTOMER_OWNER,
        )
        self.assertEqual(customer.organization_type, OrganizationType.CUSTOMER)
        self.assertFalse(customer.is_platform_user)
        self.assertFalse(customer.is_company_staff)

    def test_management_boundaries_between_platform_and_company_admins(self):
        owner = User.objects.create_superuser(
            email="owner2@keystone.local",
            username="owner_two",
            password="StrongTestPassword!123",
            first_name="Owner",
        )
        platform_emp = User.objects.create_user(
            email="pemp2@keystone.local",
            username="pemp_two",
            password="StrongTestPassword!123",
            first_name="Platform",
            user_category=UserCategory.PLATFORM_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        company_admin = User.objects.create_user(
            email="cadmin2@keystone.local",
            username="cadmin_two",
            password="StrongTestPassword!123",
            first_name="CompanyAdmin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        company_emp = User.objects.create_user(
            email="cemp2@keystone.local",
            username="cemp_two",
            password="StrongTestPassword!123",
            first_name="CompanyEmp",
            user_category=UserCategory.COMPANY_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )

        # Platform Owner manages Platform Employees, not Company Employees
        self.assertTrue(owner.can_manage_employee(platform_emp))
        self.assertFalse(owner.can_manage_employee(company_emp))

        # Company Admin manages Company Employees, not Platform Employees
        self.assertTrue(company_admin.can_manage_employee(company_emp))
        self.assertFalse(company_admin.can_manage_employee(platform_emp))

        # Valid permission grant by Company Admin to Company Employee
        valid_perm = UserDivisionPermission(
            user=company_emp,
            division_code="04",
            subsection_code="04.1",
            record_scope=RecordScope.ASSIGNED,
            can_view=True,
            granted_by=company_admin,
        )
        valid_perm.full_clean()
        valid_perm.save()

        # Invalid cross-boundary grant: Company Admin attempting to grant permissions to Platform Employee
        invalid_perm = UserDivisionPermission(
            user=platform_emp,
            division_code="11",
            subsection_code="11.1",
            can_view=True,
            granted_by=company_admin,
        )
        with self.assertRaises(ValidationError):
            invalid_perm.full_clean()

    def test_user_division_permission_unique_constraint(self):
        user = User.objects.create_user(
            email="perm@keystone.local",
            username="perm_user",
            password="StrongTestPassword!123",
            first_name="Perm",
            user_category=UserCategory.COMPANY_EMPLOYEE,
        )
        UserDivisionPermission.objects.create(
            user=user,
            division_code="04",
            subsection_code="04.1",
            can_view=True,
        )
        with self.assertRaises(IntegrityError):
            UserDivisionPermission.objects.create(
                user=user,
                division_code="04",
                subsection_code="04.1",
                can_view=True,
            )


class SupabaseStorageAndRlsTests(TestCase):
    def test_supabase_storage_save_open_url_delete(self):
        storage = SupabaseStorage(bucket_name="keystone-media", public=False, signed_url_expiry=600)
        mock_bucket = MagicMock()
        mock_bucket.upload.return_value = {"Key": "listings/doc.pdf"}
        mock_bucket.download.return_value = b"%PDF-1.4 test"
        mock_bucket.create_signed_url.return_value = {"signedURL": "https://example.supabase.co/signed/doc.pdf"}
        mock_bucket.list.return_value = [{"name": "doc.pdf", "metadata": {"size": 13}}]

        mock_client = MagicMock()
        mock_client.storage.from_.return_value = mock_bucket
        storage._client = mock_client

        saved_name = storage._save(r"listings\doc.pdf", ContentFile(b"%PDF-1.4 test"))
        self.assertEqual(saved_name, "listings/doc.pdf")
        mock_bucket.upload.assert_called_once()

        opened = storage._open("listings/doc.pdf")
        self.assertEqual(opened.read(), b"%PDF-1.4 test")
        self.assertEqual(storage.url("listings/doc.pdf"), "https://example.supabase.co/signed/doc.pdf")
        self.assertTrue(storage.exists("listings/doc.pdf"))
        self.assertEqual(storage.size("listings/doc.pdf"), 13)

        storage.delete("listings/doc.pdf")
        mock_bucket.remove.assert_called_once_with(["listings/doc.pdf"])

    def test_rls_atomic_context_noop_on_non_postgres(self):
        user = User.objects.create_user(
            email="rls@keystone.local",
            username="rls_user",
            password="StrongTestPassword!123",
            first_name="RLS",
            user_category=UserCategory.CUSTOMER_OWNER,
        )
        with rls_atomic_context(user):
            self.assertEqual(user.username, "rls_user")


class SingleUrlDeploymentTests(TestCase):
    def test_root_and_spa_nested_routes_serve_react_index(self):
        from django.conf import settings
        from django.test import Client

        index_path = settings.FRONTEND_DIST_DIR / "index.html"
        if not index_path.exists():
            self.skipTest("frontend/dist/index.html not built yet")

        client = Client(HTTP_HOST="localhost")
        for route in ("/", "/dashboard", "/marketplace", "/assets", "/crm", "/rentals", "/finance", "/marketing", "/administration"):
            res = client.get(route)
            self.assertEqual(res.status_code, 200, f"Route {route} failed")
            body = b"".join(res.streaming_content) if res.streaming else res.content
            self.assertIn(b'id="root"', body, f"Route {route} did not serve React index.html")

    def test_vite_assets_served_via_whitenoise(self):
        from django.conf import settings
        from django.test import Client

        assets_dir = settings.FRONTEND_DIST_DIR / "assets"
        if not assets_dir.exists():
            self.skipTest("frontend/dist/assets not built yet")
        js_files = list(assets_dir.glob("*.js"))
        self.assertTrue(js_files, "Expected at least one JS bundle in frontend/dist/assets")

        client = Client(HTTP_HOST="localhost")
        res = client.get(f"/assets/{js_files[0].name}")
        self.assertEqual(res.status_code, 200)

    def test_unknown_api_routes_return_json_404_not_index_html(self):
        from django.test import Client

        client = Client(HTTP_HOST="localhost")
        for bad_api in ("/api/v1/nonexistent-endpoint/", "/api/unknown/"):
            res = client.get(bad_api)
            self.assertEqual(res.status_code, 404)
            self.assertEqual(res["Content-Type"].split(";")[0], "application/json")
            self.assertEqual(res.json()["code"], "NOT_FOUND")

    def test_admin_and_health_routes_not_swallowed_by_spa(self):
        from django.test import Client

        client = Client(HTTP_HOST="localhost")
        admin_res = client.get("/admin/login/")
        self.assertEqual(admin_res.status_code, 200)
        self.assertIn(b"Django administration", admin_res.content)

        health_res = client.get("/api/v1/health/")
        self.assertEqual(health_res.status_code, 200)
        self.assertEqual(health_res.json()["database"], "connected")

