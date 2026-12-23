from io import BytesIO
import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from PIL import Image
from rest_framework.test import APIClient

from apps.accounts.models import (
    AccountStatus,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.crm.models import CRMSiteVisit, Lead
from apps.marketplace.models import (
    ApprovalStatus,
    ListingPurpose,
    ListingStatus,
    PropertyCategory,
    PropertyCategoryGroup,
    PropertyListing,
    VerificationStatus,
)

PW = "KeystoneStrong!2026"
TEMP_MEDIA_ROOT = tempfile.mkdtemp(prefix="keystone_test_media_")


def _make_test_image(name="sample.png") -> SimpleUploadedFile:
    buf = BytesIO()
    Image.new("RGB", (20, 20), color=(40, 120, 200)).save(buf, format="PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


@override_settings(MEDIA_ROOT=TEMP_MEDIA_ROOT)
class Division01MarketplaceTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA_ROOT, ignore_errors=True)

    def setUp(self):
        self.cadmin = User.objects.create_user(
            email="cadmin_m@keystone.local",
            username="cadmin_m",
            password=PW,
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.agent = User.objects.create_user(
            email="agent_m@keystone.local",
            username="agent_m",
            password=PW,
            first_name="Alex",
            last_name="Agent",
            user_category=UserCategory.INDEPENDENT_AGENT,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer = User.objects.create_user(
            email="cust_m@keystone.local",
            username="cust_m",
            password=PW,
            first_name="Casey",
            last_name="Buyer",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
            customer_classifications=["buyer"],
        )
        self.category, _ = PropertyCategory.objects.get_or_create(
            slug="villa",
            defaults={
                "name": "Villa",
                "category_group": PropertyCategoryGroup.RESIDENTIAL,
            },
        )

    def _client_for(self, user: User) -> APIClient:
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_listing_lifecycle_public_visibility_and_search_filters(self):
        admin_client = self._client_for(self.cadmin)
        public_client = APIClient()

        # Create listing (starts as pending_approval -> NOT publicly visible)
        create_res = admin_client.post(
            "/api/v1/marketplace/properties/",
            {
                "title": "Sunset Luxury Villa",
                "description": "Modern 4BHK villa with pool",
                "category": self.category.id,
                "subtype": "Villa",
                "listing_purpose": ListingPurpose.SALE,
                "price": "850000.00",
                "location": "Palm Grove",
                "city": "Austin",
                "district": "Travis",
                "latitude": "30.267153",
                "longitude": "-97.743057",
                "bedrooms": 4,
                "bathrooms": 4,
                "built_up_area": "3200.00",
                "amenities": ["Pool", "Gym"],
                "assigned_agent": self.agent.id,
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, 201, create_res.data)
        listing_id = create_res.data["id"]

        # Pending listing is hidden from public marketplace
        self.assertEqual(public_client.get("/api/v1/marketplace/properties/").data["count"], 0)
        self.assertEqual(public_client.get(f"/api/v1/marketplace/properties/{listing_id}/").status_code, 403)

        # Separate /approvals/ endpoint removed
        self.assertEqual(
            admin_client.get("/api/v1/marketplace/approvals/").status_code,
            404,
        )

        # Cannot publish before approval
        pub_early = admin_client.post(
            f"/api/v1/marketplace/properties/{listing_id}/review/",
            {"action": "publish"},
            format="json",
        )
        self.assertEqual(pub_early.status_code, 400)

        # Cannot approve before verification
        app_early = admin_client.post(
            f"/api/v1/marketplace/properties/{listing_id}/review/",
            {"action": "approve"},
            format="json",
        )
        self.assertEqual(app_early.status_code, 400)

        # Agents and customers cannot verify or approve
        agent_client = self._client_for(self.agent)
        self.assertEqual(
            agent_client.post(
                f"/api/v1/marketplace/properties/{listing_id}/verify/",
                {"verification_status": "verified", "verification_notes": "Attempt"},
                format="json",
            ).status_code,
            403,
        )

        # Verify, approve, then publish inside unified properties workflow
        self.assertEqual(
            admin_client.post(
                f"/api/v1/marketplace/properties/{listing_id}/verify/",
                {
                    "verification_status": "verified",
                    "verification_notes": "Ownership documents and location verified.",
                    "verification_checklist": {"ownership_docs": True, "location": True},
                },
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            admin_client.post(
                f"/api/v1/marketplace/properties/{listing_id}/review/",
                {"action": "approve"},
                format="json",
            ).status_code,
            200,
        )
        self.assertEqual(
            admin_client.post(
                f"/api/v1/marketplace/properties/{listing_id}/review/",
                {"action": "publish"},
                format="json",
            ).status_code,
            200,
        )

        # Now visible in public search with filters & nearby lat/lng; internal fields hidden
        res = public_client.get(
            "/api/v1/marketplace/properties/?city=Austin&min_price=500000&bedrooms=4&amenity=pool&lat=30.27&lng=-97.74&radius_km=10"
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 1)
        pub_item = res.data["results"][0]
        self.assertNotIn("documents", pub_item)
        self.assertNotIn("verification_notes", pub_item)
        self.assertNotIn("rejection_reason", pub_item)
        self.assertNotIn("approval_history", pub_item)

        # History endpoint records all actions
        hist = admin_client.get(f"/api/v1/marketplace/properties/{listing_id}/history/")
        self.assertEqual(hist.status_code, 200)
        self.assertGreaterEqual(len(hist.data), 3)

        # Mark as SOLD -> no longer appears in public search
        admin_client.post(
            f"/api/v1/marketplace/properties/{listing_id}/review/",
            {"action": "sold", "reason": "Sold to buyer"},
            format="json",
        )
        self.assertEqual(public_client.get("/api/v1/marketplace/properties/").data["count"], 0)

    def test_image_and_document_validation_and_favourites(self):
        admin_client = self._client_for(self.cadmin)
        listing = PropertyListing.objects.create(
            title="Downtown Loft",
            description="Central loft",
            category=self.category,
            listing_purpose=ListingPurpose.RENT,
            price="3200.00",
            location="Center",
            city="Austin",
            created_by=self.cadmin,
            verification_status=VerificationStatus.VERIFIED,
            approval_status=ApprovalStatus.APPROVED,
            listing_status=ListingStatus.PUBLISHED,
        )

        # Valid PNG upload succeeds
        img_ok = admin_client.post(
            f"/api/v1/marketplace/properties/{listing.id}/images/",
            {"image": _make_test_image("front.png"), "caption": "Front view", "is_primary": True},
            format="multipart",
        )
        self.assertEqual(img_ok.status_code, 201)

        # Invalid document extension (.exe) rejected
        bad_doc = admin_client.post(
            f"/api/v1/marketplace/properties/{listing.id}/documents/",
            {
                "document_type": "title_deed",
                "title": "Malicious",
                "file": SimpleUploadedFile("bad.exe", b"MZ...", content_type="application/octet-stream"),
            },
            format="multipart",
        )
        self.assertEqual(bad_doc.status_code, 400)

        # Valid PDF document defaults to 'uploaded' (not legally verified)
        good_doc = admin_client.post(
            f"/api/v1/marketplace/properties/{listing.id}/documents/",
            {
                "document_type": "title_deed",
                "title": "Deed Copy",
                "file": SimpleUploadedFile("deed.pdf", b"%PDF-1.4 sample", content_type="application/pdf"),
            },
            format="multipart",
        )
        self.assertEqual(good_doc.status_code, 201)
        self.assertEqual(good_doc.data["verification_status"], "uploaded")

        # Customer can favourite & view performance (admin)
        cust_client = self._client_for(self.customer)
        fav = cust_client.post("/api/v1/marketplace/favourites/", {"listing": listing.id}, format="json")
        self.assertEqual(fav.status_code, 201)

        perf = admin_client.get(f"/api/v1/marketplace/performance/?listing_id={listing.id}")
        self.assertEqual(perf.status_code, 200)
        self.assertEqual(perf.data["listings"][0]["favourites"], 1)

    def test_enquiry_and_visit_request_auto_sync_to_crm_without_duplicates(self):
        listing = PropertyListing.objects.create(
            title="Lakeview Estate",
            description="Scenic property",
            category=self.category,
            listing_purpose=ListingPurpose.SALE,
            price="1200000.00",
            location="Lakefront",
            city="Austin",
            created_by=self.cadmin,
            assigned_agent=self.agent,
            verification_status=VerificationStatus.VERIFIED,
            approval_status=ApprovalStatus.APPROVED,
            listing_status=ListingStatus.PUBLISHED,
        )

        cust_client = self._client_for(self.customer)
        payload = {
            "listing": listing.id,
            "enquirer_name": "Casey Buyer",
            "enquirer_email": self.customer.email,
            "enquirer_phone": "+1-555-2222",
            "message": "Interested in Lakeview Estate.",
            "idempotency_key": "enq-idem-001",
        }
        res1 = cust_client.post("/api/v1/marketplace/enquiries/", payload, format="json")
        res2 = cust_client.post("/api/v1/marketplace/enquiries/", payload, format="json")
        self.assertEqual(res1.status_code, 201)
        self.assertEqual(res2.status_code, 200)
        self.assertEqual(res1.data["id"], res2.data["id"])
        # Exactly 1 CRM lead created and assigned to listing's agent
        self.assertEqual(Lead.objects.filter(source_enquiry_id=res1.data["id"]).count(), 1)
        lead = Lead.objects.get(source_enquiry_id=res1.data["id"])
        self.assertEqual(lead.assigned_agent_id, self.agent.id)

        # Visit request creates 1:1 CRM site visit and updating it does NOT create duplicates
        v_res = cust_client.post(
            "/api/v1/marketplace/visits/",
            {
                "listing": listing.id,
                "visitor_name": "Casey Buyer",
                "visitor_email": self.customer.email,
                "preferred_date": "2027-01-15",
                "preferred_time": "10:30:00",
                "notes": "Morning visit",
            },
            format="json",
        )
        self.assertEqual(v_res.status_code, 201)
        visit_id = v_res.data["id"]
        self.assertEqual(CRMSiteVisit.objects.filter(source_visit_request_id=visit_id).count(), 1)

        admin_client = self._client_for(self.cadmin)
        upd = admin_client.patch(
            f"/api/v1/marketplace/visits/{visit_id}/",
            {"status": "confirmed", "notes": "Confirmed with agent"},
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(CRMSiteVisit.objects.filter(source_visit_request_id=visit_id).count(), 1)
        self.assertEqual(CRMSiteVisit.objects.get(source_visit_request_id=visit_id).status, "confirmed")
