"""Tests for simplified Division 07 — Finance (3 sections only) and removed Divisions 05/06."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AccountStatus, User, UserCategory
from apps.finance.models import (
    CashBankAccount,
    CashBankKind,
    CompanyExpense,
    CompanyIncome,
    ExpenseCategory,
    FinanceExpenseStatus,
    IncomeCategory,
    IncomePaymentStatus,
)
from apps.rentals.models import RentalProperty


class SimplifiedFinanceTests(APITestCase):
    def setUp(self):
        self.company_admin = User.objects.create_user(
            username="fin_admin",
            email="fin_admin@keystone.in",
            password="StrongPassword123!",
            first_name="Finance",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer = User.objects.create_user(
            username="fin_cust",
            email="fin_cust@keystone.in",
            password="StrongPassword123!",
            first_name="Finance",
            last_name="Customer",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
        )
        self.client.force_authenticate(user=self.company_admin)

        CashBankAccount.objects.create(
            account_name="Main Cash Drawer",
            account_kind=CashBankKind.CASH,
            opening_balance=Decimal("100000.00"),
        )
        CashBankAccount.objects.create(
            account_name="Primary Operating Bank",
            account_kind=CashBankKind.BANK,
            bank_name="HDFC Bank",
            opening_balance=Decimal("500000.00"),
        )

    def test_dashboard_calculations_exclude_pending_and_handle_partials(self):
        # Fully received income (bank)
        r1 = self.client.post(
            "/api/v1/finance/incomes/",
            {
                "title": "Booking Fee Received",
                "income_category": IncomeCategory.BROKERAGE_SERVICE,
                "source_division": "03",
                "description": "Brokerage fee from buyer",
                "amount": "150000.00",
                "income_date": str(date.today()),
                "payment_method": "bank_transfer",
                "payment_status": IncomePaymentStatus.RECEIVED,
            },
            format="json",
        )
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED, r1.data)

        # Partially received income (cash)
        r2 = self.client.post(
            "/api/v1/finance/incomes/",
            {
                "title": "Consulting Fee Partial",
                "income_category": IncomeCategory.OTHER,
                "source_division": "07",
                "description": "Partial consulting payment",
                "amount": "50000.00",
                "received_amount": "20000.00",
                "income_date": str(date.today()),
                "payment_method": "cash",
                "payment_status": IncomePaymentStatus.PARTIALLY_RECEIVED,
            },
            format="json",
        )
        self.assertEqual(r2.status_code, status.HTTP_201_CREATED, r2.data)

        # Pending income — MUST NOT count as received
        r3 = self.client.post(
            "/api/v1/finance/incomes/",
            {
                "title": "Future Rental Income",
                "income_category": IncomeCategory.RENTAL_COMPANY_OWNED,
                "source_division": "04",
                "description": "Not yet received",
                "amount": "80000.00",
                "income_date": str(date.today()),
                "payment_method": "bank_transfer",
                "payment_status": IncomePaymentStatus.PENDING,
            },
            format="json",
        )
        self.assertEqual(r3.status_code, status.HTTP_201_CREATED, r3.data)

        # Paid marketing expense (bank)
        e1 = self.client.post(
            "/api/v1/finance/expenses/",
            {
                "title": "Meta Ads Campaign",
                "expense_category": ExpenseCategory.MARKETING_ADVERTISING,
                "source_division": "09",
                "vendor_or_payee_name": "Meta Platforms",
                "description": "Digital ad spend",
                "amount": "40000.00",
                "expense_date": str(date.today()),
                "payment_method": "upi",
                "payment_status": FinanceExpenseStatus.PAID,
            },
            format="json",
        )
        self.assertEqual(e1.status_code, status.HTTP_201_CREATED, e1.data)

        # Pending expense — MUST NOT count as paid
        e2 = self.client.post(
            "/api/v1/finance/expenses/",
            {
                "title": "Pending Vendor Bill",
                "expense_category": ExpenseCategory.OFFICE_ADMIN,
                "source_division": "07",
                "vendor_or_payee_name": "Office Supplies Ltd",
                "description": "Unpaid invoice",
                "amount": "25000.00",
                "expense_date": str(date.today()),
                "payment_status": FinanceExpenseStatus.PENDING,
            },
            format="json",
        )
        self.assertEqual(e2.status_code, status.HTTP_201_CREATED, e2.data)

        dash = self.client.get("/api/v1/finance/dashboard/")
        self.assertEqual(dash.status_code, status.HTTP_200_OK)
        self.assertEqual(Decimal(dash.data["total_income_received"]), Decimal("170000.00"))
        self.assertEqual(Decimal(dash.data["total_expenses_paid"]), Decimal("40000.00"))
        self.assertEqual(Decimal(dash.data["net_profit_or_loss"]), Decimal("130000.00"))
        self.assertEqual(Decimal(dash.data["pending_income"]), Decimal("110000.00"))
        self.assertEqual(Decimal(dash.data["pending_payments"]), Decimal("25000.00"))
        # Cash: 100k opening + 20k received cash = 120k
        self.assertEqual(Decimal(dash.data["current_cash_balance"]), Decimal("120000.00"))
        # Bank: 500k opening + 150k received bank - 40k paid upi = 610k
        self.assertEqual(Decimal(dash.data["current_bank_balance"]), Decimal("610000.00"))

    def test_third_party_rental_property_blocked_from_company_owned_income(self):
        rp = RentalProperty.objects.create(
            title="Third Party Flat",
            is_company_owned=False,
            city="Kochi",
            address="MG Road, Kochi",
            owner_name="External Owner",
            monthly_rent=Decimal("30000.00"),
        )
        res = self.client.post(
            "/api/v1/finance/incomes/",
            {
                "title": "Third Party Rent",
                "income_category": IncomeCategory.RENTAL_COMPANY_OWNED,
                "source_division": "04",
                "rental_property": rp.id,
                "description": "Should be rejected",
                "amount": "30000.00",
                "income_date": str(date.today()),
                "payment_status": IncomePaymentStatus.RECEIVED,
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_removed_finance_and_division_endpoints_return_404(self):
        for url in [
            "/api/v1/finance/journals/",
            "/api/v1/finance/accounts/",
            "/api/v1/finance/budgets/",
            "/api/v1/finance/ar-ap/",
            "/api/v1/finance/cash-bank/",
            "/api/v1/finance/taxes/",
            "/api/v1/finance/investments/",
            "/api/v1/finance/loans/",
            "/api/v1/construction/projects/",
            "/api/v1/transactions/bookings/",
        ]:
            self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND, f"Expected 404 for {url}")

    def test_customer_cannot_access_finance(self):
        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get("/api/v1/finance/dashboard/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/finance/incomes/").status_code, status.HTTP_403_FORBIDDEN)
        self.assertEqual(self.client.get("/api/v1/finance/expenses/").status_code, status.HTTP_403_FORBIDDEN)
