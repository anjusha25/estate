from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User, UserCategory
from apps.crm.models import CRMEnquiry, CRMEnquirySource, CRMEnquiryStatus, CustomerProfile

PW = "KeystoneStrong!2026"


class Division03SimplifiedCRMTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_superuser(
            email="owner_c3@keystone.local",
            username="owner_c3",
            password=PW,
            first_name="Platform",
            last_name="Owner",
            account_status=AccountStatus.ACTIVE,
        )
        self.cadmin = User.objects.create_user(
            email="cadmin_c3@keystone.local",
            username="cadmin_c3",
            password=PW,
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer_user = User.objects.create_user(
            email="buyer_c3@keystone.local",
            username="buyer_c3",
            password=PW,
            first_name="Buyer",
            last_name="User",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
        )

    def _client_for(self, user: User) -> APIClient:
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_removed_legacy_crm_endpoints_return_404(self):
        admin_client = self._client_for(self.cadmin)
        for path in ("leads", "pipeline", "follow-ups", "site-visits", "sales", "reports"):
            self.assertEqual(admin_client.get(f"/api/v1/crm/{path}/").status_code, 404)

    def test_enquiry_review_approval_dedup_rejection_and_sales_support(self):
        admin_client = self._client_for(self.cadmin)
        cust_client = self._client_for(self.customer_user)
        owner_client = self._client_for(self.owner)

        # Platform Owner cannot access private company CRM
        self.assertEqual(owner_client.get("/api/v1/crm/customers/").status_code, 403)

        # 1. Create Enquiry #1 (manual plot requirement)
        e1 = admin_client.post(
            "/api/v1/crm/enquiries/",
            {
                "customer_name": "Arun Nair",
                "mobile_number": "+919876500001",
                "email": "arun.nair@example.in",
                "property_type": "Plot",
                "preferred_location": "Kochi",
                "budget_inr": "4500000.00",
                "property_purpose": "buying",
                "enquiry_source": "website",
                "property_requirements": "10 cent residential plot",
            },
            format="json",
        )
        self.assertEqual(e1.status_code, 201, e1.data)
        e1_id = e1.data["id"]
        self.assertEqual(e1.data["status"], CRMEnquiryStatus.NEW)

        # Customer cannot approve enquiries
        self.assertEqual(
            cust_client.post(f"/api/v1/crm/enquiries/{e1_id}/review/", {"action": "approve"}, format="json").status_code,
            403,
        )

        # Move to Under Review
        ur = admin_client.post(
            f"/api/v1/crm/enquiries/{e1_id}/review/",
            {"action": "under_review", "reason": "Checking requirements."},
            format="json",
        )
        self.assertEqual(ur.status_code, 200)
        self.assertEqual(ur.data["enquiry"]["status"], CRMEnquiryStatus.UNDER_REVIEW)

        # Approve -> auto-creates CustomerProfile
        app1 = admin_client.post(
            f"/api/v1/crm/enquiries/{e1_id}/review/",
            {"action": "approve", "reason": "Verified enquiry."},
            format="json",
        )
        self.assertEqual(app1.status_code, 200)
        self.assertTrue(app1.data["customer_created"])
        cust_id = app1.data["customer"]["id"]
        self.assertEqual(CustomerProfile.objects.count(), 1)

        # 2. Sales Support request enters same Enquiry Management with source=sales_support
        e2 = admin_client.post(
            "/api/v1/crm/enquiries/support/",
            {
                "customer_name": "Arun Nair",
                "mobile_number": "+919876500001",
                "email": "arun.nair@example.in",
                "subject": "Need commercial floorplan info",
                "property_purpose": "buying",
            },
            format="json",
        )
        self.assertEqual(e2.status_code, 201)
        self.assertEqual(e2.data["enquiry_source"], CRMEnquirySource.SALES_SUPPORT)

        # Approve second enquiry from same customer -> NO duplicate CustomerProfile created!
        app2 = admin_client.post(
            f"/api/v1/crm/enquiries/{e2.data['id']}/review/",
            {"action": "approve"},
            format="json",
        )
        self.assertEqual(app2.status_code, 200)
        self.assertFalse(app2.data["customer_created"])
        self.assertEqual(app2.data["customer"]["id"], cust_id)
        self.assertEqual(CustomerProfile.objects.count(), 1)

        # Customer profile displays BOTH linked approved enquiries
        cust_detail = admin_client.get(f"/api/v1/crm/customers/{cust_id}/")
        self.assertEqual(cust_detail.status_code, 200)
        self.assertEqual(cust_detail.data["linked_enquiries_count"], 2)

        # 3. Rejected enquiry requires reason and NEVER creates a CustomerProfile
        e3 = admin_client.post(
            "/api/v1/crm/enquiries/",
            {
                "customer_name": "Spam Entry",
                "mobile_number": "+919000099999",
                "email": "spam@example.in",
            },
            format="json",
        )
        self.assertEqual(e3.status_code, 201)
        self.assertEqual(
            admin_client.post(f"/api/v1/crm/enquiries/{e3.data['id']}/review/", {"action": "reject"}, format="json").status_code,
            400,
        )
        rej = admin_client.post(
            f"/api/v1/crm/enquiries/{e3.data['id']}/review/",
            {"action": "reject", "reason": "Incomplete contact details."},
            format="json",
        )
        self.assertEqual(rej.status_code, 200)
        self.assertEqual(rej.data["enquiry"]["status"], CRMEnquiryStatus.REJECTED)
        self.assertEqual(CustomerProfile.objects.count(), 1)
        self.assertEqual(CRMEnquiry.objects.count(), 3)
