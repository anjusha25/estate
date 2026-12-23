from io import StringIO

from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from apps.accounts.models import (
    AccountStatus,
    AccountStatusHistory,
    OrganizationType,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)


STRONG_PW = "KeystoneStrong!2026"
NEW_STRONG_PW = "KeystoneRotated!2026"


@override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
class Phase2AuthAndRBACTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.platform_owner = User.objects.create_superuser(
            email="owner@keystone.local",
            username="platform_owner",
            password=STRONG_PW,
            first_name="Platform",
            last_name="Owner",
            account_status=AccountStatus.ACTIVE,
        )
        self.company_admin = User.objects.create_user(
            email="cadmin@keystone.local",
            username="company_admin",
            password=STRONG_PW,
            first_name="Company",
            last_name="Admin",
            user_category=UserCategory.COMPANY_ADMIN,
            role_name="Company Admin",
            account_status=AccountStatus.ACTIVE,
        )

    def _login(self, email: str, password: str = STRONG_PW):
        return self.client.post(
            "/api/v1/auth/login/",
            {"email": email, "password": password},
            format="json",
        )

    def _auth_client(self, email: str, password: str = STRONG_PW) -> APIClient:
        res = self._login(email, password)
        self.assertEqual(res.status_code, 200, res.data)
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        return client

    # 1. Management command for Platform Owner
    def test_create_platform_owner_command_and_duplicate_protection(self):
        with self.assertRaises(CommandError):
            call_command(
                "create_platform_owner",
                email="owner2@keystone.local",
                username="owner2",
                first_name="Second",
                password=STRONG_PW,
                stdout=StringIO(),
            )

        out = StringIO()
        call_command(
            "create_platform_owner",
            email="owner2@keystone.local",
            username="owner2",
            first_name="Second",
            password=STRONG_PW,
            force=True,
            stdout=out,
        )
        self.assertIn("Platform Owner created successfully", out.getvalue())

    # 2. Login, Invalid Login, Refresh, Logout & Token Blacklisting
    def test_login_refresh_logout_and_blacklist(self):
        # Invalid credentials rejected
        bad = self._login("cadmin@keystone.local", "WrongPassword!999")
        self.assertEqual(bad.status_code, 401)

        # Valid login returns JWT + sanitized user payload
        res = self._login("cadmin@keystone.local")
        self.assertEqual(res.status_code, 200)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)
        self.assertEqual(res.data["user"]["organization_type"], OrganizationType.COMPANY)
        self.assertNotIn("password", res.data["user"])

        refresh_token = res.data["refresh"]
        access_token = res.data["access"]

        # Token refresh works and rotates refresh token
        refreshed = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": refresh_token},
            format="json",
        )
        self.assertEqual(refreshed.status_code, 200)
        self.assertIn("access", refreshed.data)
        new_refresh = refreshed.data["refresh"]

        # Logout blacklists the active refresh token
        authed = APIClient()
        authed.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
        logout_res = authed.post(
            "/api/v1/auth/logout/",
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(logout_res.status_code, 200)

        # Blacklisted refresh token can no longer be refreshed
        reuse = self.client.post(
            "/api/v1/auth/token/refresh/",
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(reuse.status_code, 401)

    # 3. Current User Profile, Safe Updates & Privilege Escalation Prevention
    def test_me_profile_and_privilege_escalation_prevention(self):
        # Public customer registration with multiple classifications
        reg = self.client.post(
            "/api/v1/auth/register/customer/",
            {
                "first_name": "Alex",
                "last_name": "Morgan",
                "email": "alex.customer@keystone.local",
                "username": "alex_cust",
                "phone": "+1-555-0101",
                "password": STRONG_PW,
                "confirm_password": STRONG_PW,
                "customer_classifications": ["buyer", "property_owner"],
            },
            format="json",
        )
        self.assertEqual(reg.status_code, 201)
        self.assertEqual(reg.data["user"]["account_status"], AccountStatus.ACTIVE)
        self.assertEqual(
            set(reg.data["user"]["customer_classifications"]),
            {"buyer", "property_owner"},
        )

        cust_client = self._auth_client("alex.customer@keystone.local")
        me = cust_client.get("/api/v1/auth/me/")
        self.assertEqual(me.status_code, 200)
        self.assertEqual(me.data["user_category"], UserCategory.CUSTOMER_OWNER)

        # Attempt to escalate role & update classifications
        patch_res = cust_client.patch(
            "/api/v1/auth/me/",
            {
                "phone": "+1-555-9999",
                "customer_classifications": ["buyer", "seller", "landlord"],
                "user_category": UserCategory.PLATFORM_OWNER,
                "account_status": AccountStatus.ACTIVE,
                "is_superuser": True,
            },
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["phone"], "+1-555-9999")
        self.assertEqual(
            set(patch_res.data["customer_classifications"]),
            {"buyer", "seller", "landlord"},
        )
        # Privilege escalation fields were strictly ignored
        self.assertEqual(patch_res.data["user_category"], UserCategory.CUSTOMER_OWNER)
        refreshed_user = User.objects.get(email="alex.customer@keystone.local")
        self.assertFalse(refreshed_user.is_superuser)

    # 4. Change Password & Forgot/Reset Password Workflow
    def test_change_password_and_forgot_reset_password_flow(self):
        cust_client = self._auth_client("cadmin@keystone.local")

        # Wrong current password rejected
        bad_change = cust_client.post(
            "/api/v1/auth/change-password/",
            {
                "current_password": "WrongPassword!123",
                "new_password": NEW_STRONG_PW,
                "confirm_password": NEW_STRONG_PW,
            },
            format="json",
        )
        self.assertEqual(bad_change.status_code, 400)

        # Valid password change succeeds
        ok_change = cust_client.post(
            "/api/v1/auth/change-password/",
            {
                "current_password": STRONG_PW,
                "new_password": NEW_STRONG_PW,
                "confirm_password": NEW_STRONG_PW,
            },
            format="json",
        )
        self.assertEqual(ok_change.status_code, 200)
        self.assertEqual(self._login("cadmin@keystone.local", NEW_STRONG_PW).status_code, 200)

        # Forgot password sends email with secure token (never returned in HTTP response)
        forgot = self.client.post(
            "/api/v1/auth/forgot-password/",
            {"email": "cadmin@keystone.local"},
            format="json",
        )
        self.assertEqual(forgot.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        lines = [line.strip() for line in mail.outbox[0].body.splitlines() if line.strip()]
        raw_token = lines[2]

        # Reset password succeeds once
        reset_ok = self.client.post(
            "/api/v1/auth/reset-password/",
            {
                "token": raw_token,
                "new_password": STRONG_PW,
                "confirm_password": STRONG_PW,
            },
            format="json",
        )
        self.assertEqual(reset_ok.status_code, 200)
        self.assertEqual(self._login("cadmin@keystone.local", STRONG_PW).status_code, 200)

        # Reusing the same reset token fails
        reset_reuse = self.client.post(
            "/api/v1/auth/reset-password/",
            {
                "token": raw_token,
                "new_password": NEW_STRONG_PW,
                "confirm_password": NEW_STRONG_PW,
            },
            format="json",
        )
        self.assertEqual(reset_reuse.status_code, 400)

    # 5. Agent Registration (Pending) + Approval + Company Admin Duplicate Protection
    def test_agent_pending_workflow_and_company_admin_duplicate_block(self):
        agent_reg = self.client.post(
            "/api/v1/auth/register/agent/",
            {
                "first_name": "Jordan",
                "last_name": "Broker",
                "email": "jordan.agent@keystone.local",
                "username": "jordan_agent",
                "password": STRONG_PW,
                "confirm_password": STRONG_PW,
                "agent_category": "licensed_broker",
                "years_experience": 6,
                "service_locations": ["Downtown", "Westside"],
                "document_references": ["broker_license.pdf"],
            },
            format="json",
        )
        self.assertEqual(agent_reg.status_code, 201)
        agent_id = agent_reg.data["user"]["id"]
        self.assertEqual(agent_reg.data["user"]["account_status"], AccountStatus.PENDING)

        # Pending agent cannot log in
        pending_login = self._login("jordan.agent@keystone.local")
        self.assertEqual(pending_login.status_code, 403)
        self.assertEqual(pending_login.data["account_status"], AccountStatus.PENDING)

        # Company Admin approves agent -> status history preserved & agent can log in
        cadmin_client = self._auth_client("cadmin@keystone.local")
        approve = cadmin_client.patch(
            f"/api/v1/users/{agent_id}/status/",
            {"account_status": AccountStatus.ACTIVE, "reason": "License verified."},
            format="json",
        )
        self.assertEqual(approve.status_code, 200)
        self.assertEqual(AccountStatusHistory.objects.filter(user_id=agent_id).count(), 2)
        self.assertEqual(self._login("jordan.agent@keystone.local").status_code, 200)

        # Duplicate public Company Admin registration is blocked
        dup_admin = self.client.post(
            "/api/v1/auth/register/company-admin/",
            {
                "first_name": "Second",
                "email": "cadmin2@keystone.local",
                "username": "cadmin2",
                "password": STRONG_PW,
                "confirm_password": STRONG_PW,
            },
            format="json",
        )
        self.assertEqual(dup_admin.status_code, 400)

    # 6. Employee Creation, RBAC Assignment, Division/Subsection Checks & Cross-Boundary Blocking
    def test_employee_creation_rbac_and_cross_boundary_enforcement(self):
        owner_client = self._auth_client("owner@keystone.local")
        cadmin_client = self._auth_client("cadmin@keystone.local")

        # Platform Owner creates Platform Employee
        pemp_res = owner_client.post(
            "/api/v1/users/",
            {
                "first_name": "Pat",
                "last_name": "Ops",
                "email": "pat.platform@keystone.local",
                "username": "pat_platform",
                "password": STRONG_PW,
                "user_category": UserCategory.PLATFORM_EMPLOYEE,
                "department_name": "Platform Ops",
                "designation": "Verification Officer",
            },
            format="json",
        )
        self.assertEqual(pemp_res.status_code, 201)
        pemp_id = pemp_res.data["id"]

        # Company Admin creates Company Employee
        cemp_res = cadmin_client.post(
            "/api/v1/users/",
            {
                "first_name": "Rita",
                "last_name": "Rentals",
                "email": "rita.company@keystone.local",
                "username": "rita_rentals",
                "password": STRONG_PW,
                "user_category": UserCategory.COMPANY_EMPLOYEE,
                "department_name": "Rentals",
                "designation": "Rental Coordinator",
            },
            format="json",
        )
        self.assertEqual(cemp_res.status_code, 201)
        cemp_id = cemp_res.data["id"]

        # Company Admin CANNOT create a Platform Employee (privilege escalation blocked)
        bad_emp = cadmin_client.post(
            "/api/v1/users/",
            {
                "first_name": "Rogue",
                "email": "rogue@keystone.local",
                "username": "rogue_emp",
                "password": STRONG_PW,
                "user_category": UserCategory.PLATFORM_EMPLOYEE,
            },
            format="json",
        )
        self.assertEqual(bad_emp.status_code, 400)

        # Company Admin assigns Division 04 / 04.1 view+create permission to Company Employee
        perm_res = cadmin_client.post(
            "/api/v1/permissions/",
            {
                "user": cemp_id,
                "division_code": "04",
                "subsection_code": "04.1",
                "record_scope": RecordScope.ASSIGNED,
                "can_view": True,
                "can_create": True,
            },
            format="json",
        )
        self.assertEqual(perm_res.status_code, 201)
        perm_id = perm_res.data["id"]

        # Verify assigned_divisions synced on employee profile
        cemp_client = self._auth_client("rita.company@keystone.local")
        me = cemp_client.get("/api/v1/auth/me/")
        self.assertEqual(me.data["assigned_divisions"], ["04"])
        self.assertEqual(me.data["assigned_subsections"], ["04.1"])

        # Company Employee CAN access 04.1 view, CANNOT access 04.1 delete or Division 07
        self.assertEqual(
            cemp_client.get("/api/v1/permissions/check/?division_code=04&subsection_code=04.1&action=view").status_code,
            200,
        )
        self.assertEqual(
            cemp_client.get("/api/v1/permissions/check/?division_code=04&subsection_code=04.1&action=delete").status_code,
            403,
        )
        self.assertEqual(
            cemp_client.get("/api/v1/permissions/check/?division_code=07&action=view").status_code,
            403,
        )

        # Platform Owner CAN access 11.1, CANNOT automatically access private company Division 07
        self.assertEqual(
            owner_client.get("/api/v1/permissions/check/?division_code=11&subsection_code=11.1&action=view").status_code,
            200,
        )
        self.assertEqual(
            owner_client.get("/api/v1/permissions/check/?division_code=07&action=view").status_code,
            403,
        )

        # Company Admin CAN access Division 07, CANNOT access 11.1 Platform Admin
        self.assertEqual(
            cadmin_client.get("/api/v1/permissions/check/?division_code=07&action=view").status_code,
            200,
        )
        self.assertEqual(
            cadmin_client.get("/api/v1/permissions/check/?division_code=11&subsection_code=11.1&action=view").status_code,
            403,
        )

        # Cross-boundary permission modification blocked: Company Admin cannot assign permission to Platform Employee
        cross_perm = cadmin_client.post(
            "/api/v1/permissions/",
            {
                "user": pemp_id,
                "division_code": "04",
                "can_view": True,
            },
            format="json",
        )
        self.assertEqual(cross_perm.status_code, 400)

        # Platform Owner cannot grant private company division (07) to Platform Employee
        priv_perm = owner_client.post(
            "/api/v1/permissions/",
            {
                "user": pemp_id,
                "division_code": "07",
                "can_view": True,
            },
            format="json",
        )
        self.assertEqual(priv_perm.status_code, 400)

        # Company Employee cannot access admin /api/v1/users/ or /api/v1/permissions/
        self.assertEqual(cemp_client.get("/api/v1/users/").status_code, 403)
        self.assertEqual(cemp_client.get("/api/v1/permissions/").status_code, 403)

        # Unauthenticated request rejected with 401
        self.assertEqual(APIClient().get("/api/v1/users/").status_code, 401)

        # Delete permission re-syncs assigned_divisions
        del_res = cadmin_client.delete(f"/api/v1/permissions/{perm_id}/")
        self.assertEqual(del_res.status_code, 204)
        self.assertEqual(User.objects.get(id=cemp_id).assigned_divisions, [])

    # 7. Suspended & Disabled Account Restrictions
    def test_suspended_and_disabled_accounts_are_blocked(self):
        cadmin_client = self._auth_client("cadmin@keystone.local")
        emp_res = cadmin_client.post(
            "/api/v1/users/",
            {
                "first_name": "Sam",
                "email": "sam.emp@keystone.local",
                "username": "sam_emp",
                "password": STRONG_PW,
                "user_category": UserCategory.COMPANY_EMPLOYEE,
            },
            format="json",
        )
        emp_id = emp_res.data["id"]

        login_res = self._login("sam.emp@keystone.local")
        emp_access = login_res.data["access"]
        emp_refresh = login_res.data["refresh"]

        # Suspend account
        suspend = cadmin_client.patch(
            f"/api/v1/users/{emp_id}/status/",
            {"account_status": AccountStatus.SUSPENDED, "reason": "Policy review."},
            format="json",
        )
        self.assertEqual(suspend.status_code, 200)

        # Existing access token is immediately blocked by IsActiveAccount
        emp_client = APIClient()
        emp_client.credentials(HTTP_AUTHORIZATION=f"Bearer {emp_access}")
        self.assertEqual(emp_client.get("/api/v1/auth/me/").status_code, 403)

        # Refresh token is also rejected for suspended account
        self.assertEqual(
            self.client.post(
                "/api/v1/auth/token/refresh/",
                {"refresh": emp_refresh},
                format="json",
            ).status_code,
            400,
        )

        # New login is rejected with 403
        self.assertEqual(self._login("sam.emp@keystone.local").status_code, 403)

        # Disable account
        disable = cadmin_client.patch(
            f"/api/v1/users/{emp_id}/status/",
            {"account_status": AccountStatus.DISABLED, "reason": "Offboarded."},
            format="json",
        )
        self.assertEqual(disable.status_code, 200)
        self.assertFalse(User.all_objects.get(id=emp_id).is_active)
        self.assertEqual(self._login("sam.emp@keystone.local").status_code, 403)
