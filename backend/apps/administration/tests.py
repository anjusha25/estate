"""Tests for simplified Administration — Employee Management ONLY."""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from rest_framework import status
from rest_framework.test import APITestCase

from apps.accounts.models import AccountStatus, User, UserCategory
from apps.finance.models import CompanyExpense


class SimplifiedEmployeeManagementTests(APITestCase):
    def setUp(self):
        self.company_admin = User.objects.create_user(
            username="adm_owner",
            email="adm_owner@keystone.in",
            password="StrongPassword123!",
            first_name="Admin",
            last_name="User",
            user_category=UserCategory.COMPANY_ADMIN,
            account_status=AccountStatus.ACTIVE,
        )
        self.employee_user = User.objects.create_user(
            username="adm_emp",
            email="adm_emp@keystone.in",
            password="StrongPassword123!",
            first_name="Staff",
            last_name="Member",
            user_category=UserCategory.COMPANY_EMPLOYEE,
            account_status=AccountStatus.ACTIVE,
        )
        self.customer = User.objects.create_user(
            username="adm_cust",
            email="adm_cust@keystone.in",
            password="StrongPassword123!",
            first_name="Cust",
            last_name="User",
            user_category=UserCategory.CUSTOMER_OWNER,
            account_status=AccountStatus.ACTIVE,
        )
        self.client.force_authenticate(user=self.company_admin)

    def test_employee_crud_search_filter_and_no_finance_duplication(self):
        create_res = self.client.post(
            "/api/v1/administration/hr/employees/",
            {
                "full_name": "Meera Krishnan",
                "email": "meera@keystone.in",
                "phone": "+919876543211",
                "designation": "Sales Executive",
                "department_name": "Sales",
                "joining_date": str(date.today()),
                "employment_type": "full_time",
                "employment_status": "active",
                "base_salary": "45000.00",
                "remarks": "Senior executive",
            },
            format="json",
        )
        self.assertEqual(create_res.status_code, status.HTTP_201_CREATED, create_res.data)
        emp_id = create_res.data["id"]
        self.assertTrue(create_res.data["employee_code"].startswith("KST-EMP-"))

        # Salary is info only — no Finance expense created
        self.assertEqual(CompanyExpense.objects.count(), 0)

        # Update salary and status
        upd = self.client.patch(
            f"/api/v1/administration/hr/employees/{emp_id}/",
            {"base_salary": "52000.00", "employment_status": "inactive"},
            format="json",
        )
        self.assertEqual(upd.status_code, status.HTTP_200_OK, upd.data)
        self.assertEqual(Decimal(upd.data["base_salary"]), Decimal("52000.00"))
        self.assertEqual(upd.data["employment_status"], "inactive")
        self.assertEqual(CompanyExpense.objects.count(), 0)

        # Search & filters
        s_res = self.client.get("/api/v1/administration/hr/employees/?search=Meera&department=Sales&employment_status=inactive")
        self.assertEqual(s_res.status_code, status.HTTP_200_OK)
        self.assertEqual(s_res.data["count"], 1)

    def test_rbac_company_employee_read_only_and_customer_denied(self):
        self.client.force_authenticate(user=self.employee_user)
        self.assertEqual(self.client.get("/api/v1/administration/hr/employees/").status_code, status.HTTP_200_OK)
        self.assertEqual(
            self.client.post(
                "/api/v1/administration/hr/employees/",
                {"full_name": "Unauthorized", "joining_date": str(date.today())},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.client.force_authenticate(user=self.customer)
        self.assertEqual(self.client.get("/api/v1/administration/hr/employees/").status_code, status.HTTP_403_FORBIDDEN)

    def test_removed_hr_endpoints_return_404(self):
        for url in [
            "/api/v1/administration/hr/documents/",
            "/api/v1/administration/hr/attendance/",
            "/api/v1/administration/hr/leave-types/",
            "/api/v1/administration/hr/leaves/",
            "/api/v1/administration/hr/payroll/",
            "/api/v1/administration/hr/performance/",
        ]:
            self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND, url)
