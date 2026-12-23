import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.models import (
    AccountStatus,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.assets.models import (
    AssetOwnershipType,
    OwnershipTransferStatus,
    PropertyAsset,
)
from apps.marketplace.models import PropertyCategoryGroup

PW = "KeystoneStrong!2026"
TEMP_MEDIA_ROOT = tempfile.mkdtemp(prefix="keystone_assets_media_")


@override_settings(MEDIA_ROOT=TEMP_MEDIA_ROOT)
class Division02AssetsTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.owner = User.objects.create_superuser(
            email="owner_a@keystone.local",
            username="owner_a",
            password=PW,
            first_name="Platform",
            last_name="Owner",
            account_status=AccountStatus.ACTIVE,
        )
        self.cadmin = User.objects.create_user(
            email="cadmin_a@keystone.local",
            username="cadmin_a",
            password=PW,
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.asset_emp = User.objects.create_user(
            email="emp_a@keystone.local",
            username="emp_a",
            password=PW,
            first_name="Asset",
            last_name="Officer",
            user_category=UserCategory.COMPANY_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        UserDivisionPermission.objects.create(
            user=self.asset_emp,
            division_code="02",
            subsection_code="",
            record_scope=RecordScope.COMPANY,
            can_view=True,
            can_create=True,
            can_edit=True,
            can_approve=False,
            granted_by=self.cadmin,
        )

    def _client_for(self, user: User) -> APIClient:
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_unverified_acquisition_does_not_create_asset_until_verified(self):
        emp_client = self._client_for(self.asset_emp)
        admin_client = self._client_for(self.cadmin)

        # Creating acquisition starts as 'initiated' and does NOT create a PropertyAsset
        acq_res = emp_client.post(
            "/api/v1/assets/acquisitions/",
            {
                "property_title": "Commercial Plaza Block A",
                "category_group": PropertyCategoryGroup.COMMERCIAL,
                "location": "Business District",
                "previous_owner_name": "Old Holdings LLC",
                "purchase_date": "2026-11-01",
                "purchase_amount": "2500000.00",
                "transaction_reference": "TXN-ACQ-9901",
            },
            format="json",
        )
        self.assertEqual(acq_res.status_code, 201)
        acq_id = acq_res.data["id"]
        self.assertEqual(acq_res.data["transfer_status"], OwnershipTransferStatus.INITIATED)
        self.assertEqual(PropertyAsset.objects.count(), 0)

        # Employee without `can_approve` cannot verify acquisition
        self.assertEqual(
            emp_client.post(f"/api/v1/assets/acquisitions/{acq_id}/verify/", {}, format="json").status_code,
            403,
        )

        # Company Admin verifies & completes acquisition -> creates company_owned PropertyAsset
        verify_res = admin_client.post(
            f"/api/v1/assets/acquisitions/{acq_id}/verify/",
            {"notes": "Deed and payment verified."},
            format="json",
        )
        self.assertEqual(verify_res.status_code, 200)
        self.assertEqual(PropertyAsset.objects.count(), 1)
        asset = PropertyAsset.objects.first()
        self.assertEqual(asset.ownership_type, AssetOwnershipType.COMPANY_OWNED)

    def test_valuations_documents_maintenance_expenses_and_rbac(self):
        admin_client = self._client_for(self.cadmin)
        owner_client = self._client_for(self.owner)

        # Platform Owner is denied private company Division 02 access
        self.assertEqual(owner_client.get("/api/v1/assets/portfolio/").status_code, 403)

        asset_res = admin_client.post(
            "/api/v1/assets/portfolio/",
            {
                "title": "Harbor Warehouse",
                "category_group": PropertyCategoryGroup.INDUSTRIAL,
                "ownership_type": AssetOwnershipType.COMPANY_OWNED,
                "location": "Port Zone",
                "city": "Houston",
                "acquisition_cost": "1500000.00",
            },
            format="json",
        )
        self.assertEqual(asset_res.status_code, 201)
        asset_id = asset_res.data["id"]

        # Record two valuations -> history preserved and asset.current_valuation updated to latest
        admin_client.post(
            "/api/v1/assets/valuations/",
            {"asset": asset_id, "valuation_amount": "1600000.00", "valuation_date": "2026-01-01"},
            format="json",
        )
        admin_client.post(
            "/api/v1/assets/valuations/",
            {"asset": asset_id, "valuation_amount": "1750000.00", "valuation_date": "2026-10-01"},
            format="json",
        )
        self.assertEqual(
            admin_client.get(f"/api/v1/assets/valuations/?asset_id={asset_id}").data["count"],
            2,
        )
        self.assertEqual(str(PropertyAsset.objects.get(id=asset_id).current_valuation), "1750000.00")

        # Document upload starts as 'uploaded', requires explicit verification
        doc_res = admin_client.post(
            "/api/v1/assets/documents/",
            {
                "asset": asset_id,
                "document_type": "ownership_deed",
                "title": "Warehouse Deed",
                "file": SimpleUploadedFile("warehouse_deed.pdf", b"%PDF-1.4 deed", content_type="application/pdf"),
            },
            format="multipart",
        )
        self.assertEqual(doc_res.status_code, 201)
        self.assertEqual(doc_res.data["verification_status"], "uploaded")
        doc_id = doc_res.data["id"]

        verify_doc = admin_client.patch(
            f"/api/v1/assets/documents/{doc_id}/verify/",
            {"verification_status": "verified"},
            format="json",
        )
        self.assertEqual(verify_doc.status_code, 200)
        self.assertEqual(verify_doc.data["verification_status"], "verified")

        # Maintenance expenses: pending vs paid strictly separated in reports
        admin_client.post(
            "/api/v1/assets/maintenance/",
            {"asset": asset_id, "title": "Roof Repair", "amount": "4500.00", "payment_status": "paid"},
            format="json",
        )
        admin_client.post(
            "/api/v1/assets/maintenance/",
            {"asset": asset_id, "title": "HVAC Quote", "amount": "3000.00", "payment_status": "pending"},
            format="json",
        )

        report = admin_client.get("/api/v1/assets/reports/")
        self.assertEqual(report.status_code, 200)
        self.assertEqual(report.data["currency"], "INR")
        from decimal import Decimal
        self.assertEqual(Decimal(str(report.data["maintenance_expenses"]["paid_total"])), Decimal("4500.00"))
        self.assertEqual(Decimal(str(report.data["maintenance_expenses"]["pending_total"])), Decimal("3000.00"))
        self.assertIn("by_category_group", report.data)
        self.assertIn("by_city", report.data)
        self.assertIn("by_status", report.data)

        # Unified asset detail profile returns ALL related records by Asset ID
        profile = admin_client.get(f"/api/v1/assets/portfolio/{asset_id}/")
        self.assertEqual(profile.status_code, 200)
        self.assertEqual(len(profile.data["valuations"]), 2)
        self.assertEqual(len(profile.data["documents"]), 1)
        self.assertEqual(len(profile.data["maintenance_records"]), 2)
        self.assertGreaterEqual(len(profile.data["status_history"]), 1)

        # Duplicate asset registration is blocked
        dup = admin_client.post(
            "/api/v1/assets/portfolio/",
            {
                "title": "Harbor Warehouse",
                "category_group": PropertyCategoryGroup.INDUSTRIAL,
                "ownership_type": AssetOwnershipType.COMPANY_OWNED,
                "location": "Port Zone",
                "city": "Houston",
            },
            format="json",
        )
        self.assertEqual(dup.status_code, 400)

        # CSV export succeeds
        csv_res = admin_client.get("/api/v1/assets/reports/?export=csv")
        self.assertEqual(csv_res.status_code, 200)
        self.assertIn("text/csv", csv_res["Content-Type"])
        self.assertIn(b"Harbor Warehouse", csv_res.content)
