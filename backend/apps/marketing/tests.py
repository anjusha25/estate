"""Tests for simplified Marketing module: Campaigns & Advertisements + CRM Enquiries + Finance sync."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AccountStatus, User, UserCategory
from apps.crm.models import CRMEnquiry, CRMEnquirySource
from apps.finance.models import CompanyExpense, FinanceExpenseStatus


class SimplifiedMarketingTests(APITestCase):
    def setUp(self):
        self.company_admin = User.objects.create_user(
            username="mkt_admin",
            email="mkt_admin@keystone.in",
            password="StrongPassword123!",
            first_name="Marketing",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.client.force_authenticate(user=self.company_admin)

    def test_campaign_syncs_idempotently_to_finance_and_enquiry_creates_crm_record(self):
        # 1. Create campaign with payable_amount and payment_status=not_paid
        c_res = self.client.post(
            "/api/v1/marketing/campaigns/",
            {
                "name": "Onam Villa Promotion",
                "campaign_type": "campaign",
                "category": "property_sale",
                "channel": "social_media",
                "start_date": str(date.today()),
                "status": "active",
                "planned_budget": "50000.00",
                "payable_amount": "35000.00",
                "vendor_name": "Kochi Digital Agency",
                "payment_status": "not_paid",
                "ad_text": "Luxury villas in Trivandrum!",
            },
            format="json",
        )
        self.assertEqual(c_res.status_code, status.HTTP_201_CREATED, c_res.data)
        camp_id = c_res.data["id"]
        camp_code = c_res.data["campaign_code"]

        # Verify Finance expense synced as PENDING (not paid)
        key = f"MKT-CAMP-{camp_id}"
        self.assertEqual(CompanyExpense.objects.filter(idempotency_key=key).count(), 1)
        exp = CompanyExpense.objects.get(idempotency_key=key)
        self.assertEqual(exp.payment_status, FinanceExpenseStatus.PENDING)
        self.assertEqual(exp.amount, Decimal("35000.00"))

        dash = self.client.get("/api/v1/finance/dashboard/")
        self.assertEqual(Decimal(dash.data["total_expenses_paid"]), Decimal("0.00"))
        self.assertEqual(Decimal(dash.data["pending_payments"]), Decimal("35000.00"))

        # 2. Update campaign payment_status -> paid (MUST update same expense, no duplicate)
        u_res = self.client.patch(
            f"/api/v1/marketing/campaigns/{camp_id}/",
            {"payment_status": "paid"},
            format="json",
        )
        self.assertEqual(u_res.status_code, status.HTTP_200_OK, u_res.data)
        self.assertEqual(CompanyExpense.objects.filter(idempotency_key=key).count(), 1)
        exp.refresh_from_db()
        self.assertEqual(exp.payment_status, FinanceExpenseStatus.PAID)

        dash2 = self.client.get("/api/v1/finance/dashboard/")
        self.assertEqual(Decimal(dash2.data["total_expenses_paid"]), Decimal("35000.00"))
        self.assertEqual(Decimal(dash2.data["pending_payments"]), Decimal("0.00"))

        # 3. Create marketing enquiry -> stored directly in CRMEnquiry
        e_res = self.client.post(
            "/api/v1/marketing/enquiries/",
            {
                "customer_name": "Arun Nair",
                "mobile_number": "+919876543210",
                "email": "arun@example.com",
                "campaign_code": camp_code,
                "property_type": "Villa",
                "preferred_location": "Trivandrum",
                "budget_inr": "8500000.00",
                "subject": "Villa Enquiry from Ad",
                "enquiry_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(e_res.status_code, status.HTTP_201_CREATED, e_res.data)
        self.assertEqual(
            CRMEnquiry.objects.filter(
                campaign_code=camp_code, enquiry_source=CRMEnquirySource.MARKETING_CAMPAIGN
            ).count(),
            1,
        )

        # Listing marketing enquiries returns the newly created CRM enquiry
        list_res = self.client.get(f"/api/v1/marketing/enquiries/?campaign_code={camp_code}")
        self.assertEqual(list_res.status_code, status.HTTP_200_OK)
        self.assertEqual(list_res.data["count"], 1)

    def test_removed_marketing_endpoints_return_404(self):
        for url in [
            "/api/v1/marketing/dashboard/",
            "/api/v1/marketing/content/",
            "/api/v1/marketing/leads/",
            "/api/v1/marketing/expenses/",
            "/api/v1/marketing/service-providers/",
            "/api/v1/marketing/service-requests/",
        ]:
            self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND, url)
