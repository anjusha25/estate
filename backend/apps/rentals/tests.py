from django.test import TestCase
from rest_framework.test import APIClient

from apps.accounts.models import AccountStatus, User, UserCategory
from apps.rentals.models import RentalProperty, RentalPropertyStatus

PW = "KeystoneStrong!2026"


class Division04SimplifiedRentalsTests(TestCase):
    def setUp(self):
        self.cadmin = User.objects.create_user(
            email="cadmin_r4@keystone.local",
            username="cadmin_r4",
            password=PW,
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer = User.objects.create_user(
            email="cust_r4@keystone.local",
            username="cust_r4",
            password=PW,
            first_name="Customer",
            last_name="User",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
        )

    def _client_for(self, user: User) -> APIClient:
        c = APIClient()
        c.force_authenticate(user=user)
        return c

    def test_removed_legacy_rental_endpoints_return_404(self):
        admin = self._client_for(self.cadmin)
        for path in ("landlords", "tenants", "agreements", "payments", "deposits", "maintenance", "settlements", "reports"):
            self.assertEqual(admin.get(f"/api/v1/rentals/{path}/").status_code, 404)

    def test_available_to_occupied_and_back_preserves_single_record_and_history(self):
        admin = self._client_for(self.cadmin)
        cust = self._client_for(self.customer)

        # 1. Add Rental Property -> appears in Available Properties
        res = admin.post(
            "/api/v1/rentals/properties/",
            {
                "title": "Marine Drive 2BHK Flat",
                "category_group": "residential",
                "location": "Marine Drive, Kochi",
                "city": "Ernakulam",
                "monthly_rent": "28000.00",
                "security_deposit": "84000.00",
                "owner_name": "Keystone Real Estate",
                "is_company_owned": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201, res.data)
        prop_id = res.data["id"]
        prop_ref = res.data["reference_number"]
        self.assertEqual(res.data["rental_status"], RentalPropertyStatus.AVAILABLE)

        # Visible in Available, absent from Occupied
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=available").data["count"], 1)
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=occupied").data["count"], 0)

        # Customer cannot move to Occupied
        self.assertEqual(
            cust.post(
                f"/api/v1/rentals/properties/{prop_id}/move-to-occupied/",
                {"tenant_name": "Hack", "tenant_phone": "999", "occupancy_start_date": "2026-12-01", "agreed_monthly_rent": "28000.00"},
                format="json",
            ).status_code,
            403,
        )

        # 2. Move to Occupied -> same record, unique ID preserved
        occ = admin.post(
            f"/api/v1/rentals/properties/{prop_id}/move-to-occupied/",
            {
                "tenant_name": "Meera Nair",
                "tenant_phone": "+919876543211",
                "tenant_email": "meera@example.in",
                "occupancy_start_date": "2026-12-01",
                "agreed_monthly_rent": "27500.00",
                "deposit_received": "82500.00",
                "agreement_reference": "AGR-KOCHI-2026-01",
            },
            format="json",
        )
        self.assertEqual(occ.status_code, 200, occ.data)
        self.assertEqual(occ.data["reference_number"], prop_ref)
        self.assertEqual(occ.data["rental_status"], RentalPropertyStatus.OCCUPIED)
        self.assertEqual(RentalProperty.objects.count(), 1)

        # Cannot move an already occupied property to Occupied again
        self.assertEqual(
            admin.post(
                f"/api/v1/rentals/properties/{prop_id}/move-to-occupied/",
                {"tenant_name": "Dup", "tenant_phone": "123", "occupancy_start_date": "2026-12-02", "agreed_monthly_rent": "27500.00"},
                format="json",
            ).status_code,
            400,
        )

        # Now absent from Available, visible in Occupied
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=available").data["count"], 0)
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=occupied").data["count"], 1)

        # 3. Move Back to Available -> previous tenant history preserved!
        back = admin.post(
            f"/api/v1/rentals/properties/{prop_id}/move-to-available/",
            {"end_date": "2027-06-30", "remarks": "Lease ended peacefully."},
            format="json",
        )
        self.assertEqual(back.status_code, 200, back.data)
        self.assertEqual(back.data["rental_status"], RentalPropertyStatus.AVAILABLE)
        self.assertEqual(back.data["current_tenant_name"], "")
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=available").data["count"], 1)
        self.assertEqual(admin.get("/api/v1/rentals/properties/?rental_status=occupied").data["count"], 0)

        # History contains property_created, moved_to_occupied (with Meera Nair), moved_to_available
        hist = back.data["occupancy_history"]
        self.assertEqual(len(hist), 3)
        self.assertTrue(any(h["action"] == "moved_to_occupied" and h["tenant_name"] == "Meera Nair" for h in hist))
