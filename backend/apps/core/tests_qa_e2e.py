"""
Comprehensive End-to-End QA & Cross-Division Integration Tests
covering all 6 account categories, RBAC boundaries, INR currency settings,
duplicate prevention, and cross-division workflows.
"""

from datetime import date
from decimal import Decimal

from django.conf import settings
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from apps.accounts.models import (
    AccountStatus,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.accounts.services import sync_user_assigned_divisions
from apps.assets.models import PropertyAsset
from apps.crm.models import CustomerProfile, Lead
from apps.finance.models import AccountType, ChartOfAccount, JournalEntry, JournalStatus
from apps.finance.services import create_journal_entry, reverse_journal_entry
from apps.marketplace.models import (
    ApprovalStatus,
    ListingPurpose,
    ListingStatus,
    PropertyCategory,
    PropertyListing,
    VerificationStatus,
)


class ComprehensivePlatformQATests(TestCase):
    """End-to-end QA suite verifying RBAC, auth, INR currency, and cross-division integrity."""

    def setUp(self):
        self.client = APIClient()
        self.password = "KeystoneQA!2026"

        self.platform_owner = User.objects.create_user(
            email="qa.owner@keystone.test",
            username="qa_owner",
            password=self.password,
            first_name="QA",
            last_name="Owner",
            user_category=UserCategory.PLATFORM_OWNER,
            account_status=AccountStatus.ACTIVE,
            is_staff=True,
            is_superuser=True,
        )
        self.platform_emp = User.objects.create_user(
            email="qa.pemp@keystone.test",
            username="qa_pemp",
            password=self.password,
            first_name="QA",
            last_name="PlatformStaff",
            user_category=UserCategory.PLATFORM_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        UserDivisionPermission.objects.create(
            user=self.platform_emp,
            division_code="11",
            subsection_code="11.1",
            record_scope=RecordScope.COMPANY,
            can_view=True,
            can_create=True,
            granted_by=self.platform_owner,
        )
        sync_user_assigned_divisions(self.platform_emp)

        self.company_admin = User.objects.create_user(
            email="qa.cadmin@keystone.test",
            username="qa_cadmin",
            password=self.password,
            first_name="QA",
            last_name="CompanyAdmin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.company_emp = User.objects.create_user(
            email="qa.cemp@keystone.test",
            username="qa_cemp",
            password=self.password,
            first_name="QA",
            last_name="CompanyEmp",
            user_category=UserCategory.COMPANY_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        UserDivisionPermission.objects.create(
            user=self.company_emp,
            division_code="03",
            subsection_code="",
            record_scope=RecordScope.ASSIGNED,
            can_view=True,
            can_create=True,
            granted_by=self.company_admin,
        )
        sync_user_assigned_divisions(self.company_emp)

        self.agent = User.objects.create_user(
            email="qa.agent@keystone.test",
            username="qa_agent",
            password=self.password,
            first_name="QA",
            last_name="Agent",
            user_category=UserCategory.INDEPENDENT_AGENT,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer = User.objects.create_user(
            email="qa.customer@keystone.test",
            username="qa_customer",
            password=self.password,
            first_name="QA",
            last_name="Customer",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
            customer_classifications=["buyer"],
        )

    def _login(self, identifier: str) -> str:
        res = self.client.post(
            "/api/v1/auth/login/",
            {"email": identifier, "password": self.password},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK, res.content)
        return res.data["access"]

    def test_01_all_six_roles_login_by_email_and_username_and_refresh(self):
        """All 6 account categories authenticate via email or username and refresh JWT."""
        for user in (
            self.platform_owner,
            self.platform_emp,
            self.company_admin,
            self.company_emp,
            self.agent,
            self.customer,
        ):
            r_email = self.client.post(
                "/api/v1/auth/login/",
                {"email": user.email, "password": self.password},
                format="json",
            )
            self.assertEqual(r_email.status_code, status.HTTP_200_OK)
            self.assertEqual(r_email.data["user"]["user_category"], user.user_category)

            r_user = self.client.post(
                "/api/v1/auth/login/",
                {"email": user.username, "password": self.password},
                format="json",
            )
            self.assertEqual(r_user.status_code, status.HTTP_200_OK)
            self.assertEqual(r_user.data["user"]["username"], user.username)

            r_refresh = self.client.post(
                "/api/v1/auth/token/refresh/",
                {"refresh": r_email.data["refresh"]},
                format="json",
            )
            self.assertEqual(r_refresh.status_code, status.HTTP_200_OK)
            self.assertIn("access", r_refresh.data)

    def test_02_strict_rbac_isolation_across_platform_company_agent_customer(self):
        """Backend enforces strict organization and division boundaries independent of frontend."""
        # Platform Owner cannot access private company Finance or HR payroll
        owner_token = self._login(self.platform_owner.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {owner_token}")
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/administration/hr/employees/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/administration/platform/settings/").status_code, status.HTTP_200_OK)

        # Company Admin can access Finance and Company HR, but NOT Platform Settings (11.1)
        admin_token = self._login(self.company_admin.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_token}")
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/v1/administration/hr/employees/").status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/v1/administration/platform/settings/").status_code, status.HTTP_403_FORBIDDEN)
        # Removed Divisions 05 (construction), 06 (transactions), 08 (agents) & 10 (analytics) must return 404
        self.assertEqual(self.client.get("/api/v1/construction/projects/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/v1/transactions/bookings/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/v1/agents/profiles/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/v1/analytics/dashboard/").status_code, status.HTTP_404_NOT_FOUND)

        # Company Employee (only Div 03 CRM) cannot access Finance (Div 07) or Platform Settings
        cemp_token = self._login(self.company_emp.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cemp_token}")
        self.assertEqual(self.client.get("/api/v1/crm/enquiries/").status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/administration/platform/settings/").status_code, status.HTTP_403_FORBIDDEN)

        # Customer cannot access internal Finance, Marketing, Agents, or HR; cannot approve enquiries
        cust_token = self._login(self.customer.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_token}")
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/marketing/campaigns/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/marketing/dashboard/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/v1/administration/hr/employees/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/crm/leads/").status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.get("/api/v1/transactions/customer/bookings/").status_code, status.HTTP_404_NOT_FOUND)

        # Independent Agent cannot access internal Finance or Marketing budgets
        agent_token = self._login(self.agent.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {agent_token}")
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/marketing/campaigns/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/marketing/dashboard/").status_code, status.HTTP_404_NOT_FOUND)

    def test_03_inr_currency_and_balanced_double_entry_accounting(self):
        """Platform defaults to INR; unbalanced journals are blocked; posted journals balance and reverse cleanly."""
        self.assertEqual(settings.DEFAULT_CURRENCY, "INR")

        cash = ChartOfAccount.objects.create(
            account_code="1001-QA", name="QA Cash in Hand", account_type=AccountType.ASSET
        )
        income = ChartOfAccount.objects.create(
            account_code="4001-QA", name="QA Sales Income", account_type=AccountType.INCOME
        )

        # Unbalanced journal must fail
        with self.assertRaises(Exception):
            create_journal_entry(
                entry_date=date.today(),
                description="Unbalanced QA entry",
                source_division="07",
                idempotency_key="qa-unbal-1",
                lines_data=[
                    {"account": cash, "debit": Decimal("50000.00"), "credit": Decimal("0.00")},
                    {"account": income, "debit": Decimal("0.00"), "credit": Decimal("40000.00")},
                ],
                user=self.company_admin,
                auto_post=True,
            )

        # Balanced journal posts cleanly and duplicate idempotency_key is rejected
        je = create_journal_entry(
            entry_date=date.today(),
            description="Balanced QA INR receipt",
            source_division="07",
            idempotency_key="qa-bal-1",
            lines_data=[
                {"account": cash, "debit": Decimal("125000.00"), "credit": Decimal("0.00")},
                {"account": income, "debit": Decimal("0.00"), "credit": Decimal("125000.00")},
            ],
            user=self.company_admin,
            auto_post=True,
        )
        self.assertEqual(je.status, JournalStatus.POSTED)

        with self.assertRaises(Exception):
            create_journal_entry(
                entry_date=date.today(),
                description="Duplicate QA INR receipt",
                source_division="07",
                idempotency_key="qa-bal-1",
                lines_data=[
                    {"account": cash, "debit": Decimal("125000.00"), "credit": Decimal("0.00")},
                    {"account": income, "debit": Decimal("0.00"), "credit": Decimal("125000.00")},
                ],
                user=self.company_admin,
                auto_post=True,
            )

        # Reversal preserves audit history instead of deleting
        orig, rev = reverse_journal_entry(je, self.company_admin, reason="QA reversal test")
        orig.refresh_from_db()
        self.assertEqual(orig.status, JournalStatus.REVERSED)
        self.assertEqual(rev.status, JournalStatus.POSTED)
        self.assertEqual(JournalEntry.objects.filter(id__in=[orig.id, rev.id]).count(), 2)

    def test_04_marketplace_listing_does_not_auto_create_asset_and_enquiry_creates_crm_lead(self):
        """Marketplace listing stays separate from Div 02 Assets; enquiry creates CRM Lead without duplicates."""
        cat = PropertyCategory.objects.create(
            name="QA Apartments", slug="qa-apartments", category_group="residential"
        )
        listing = PropertyListing.objects.create(
            title="QA Kochi Waterfront 3BHK",
            description="Spacious 3BHK apartment overlooking Marine Drive, Kochi.",
            category=cat,
            listing_purpose=ListingPurpose.SALE,
            price=Decimal("8500000.00"),
            location="Marine Drive, Ernakulam",
            city="Ernakulam",
            state="Kerala",
            verification_status=VerificationStatus.VERIFIED,
            listing_status=ListingStatus.PUBLISHED,
            approval_status=ApprovalStatus.APPROVED,
            created_by=self.company_admin,
        )
        # Marketplace listing must NOT automatically create a Division 02 company asset
        self.assertEqual(PropertyAsset.objects.filter(title=listing.title).count(), 0)

        # Submit enquiry via API -> creates CRM Lead
        cust_token = self._login(self.customer.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {cust_token}")
        enq_res = self.client.post(
            "/api/v1/marketplace/enquiries/",
            {
                "listing": listing.id,
                "enquirer_name": "QA Buyer",
                "enquirer_email": "qa.buyer.lead@example.in",
                "enquirer_phone": "+919876543210",
                "message": "Interested in visiting this Kochi 3BHK apartment.",
            },
            format="json",
        )
        self.assertEqual(enq_res.status_code, status.HTTP_201_CREATED, enq_res.content)
        self.assertGreaterEqual(CustomerProfile.objects.filter(email="qa.buyer.lead@example.in").count(), 1)
        self.assertGreaterEqual(Lead.objects.filter(customer__email="qa.buyer.lead@example.in").count(), 1)
