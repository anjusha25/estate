"""
Development-only management command to seed 6 verified demo accounts
(one for each of the 6 account categories) and write local DEMO_CREDENTIALS.md.

SAFETY:
- Refuses to run when DEBUG=False unless --force-dev is explicitly passed.
- Never overwrites unrelated production users.
- DEMO_CREDENTIALS.md is gitignored and never committed to source control.
"""

from datetime import date
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.accounts.models import (
    AccountStatus,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.accounts.services import sync_user_assigned_divisions
from apps.administration.models import CompanyBranch, CompanyDepartment, EmployeeProfile, OrgScope
from apps.crm.models import CustomerProfile


DEMO_ACCOUNTS = [
    {
        "label": "1. Platform Owner / Super Admin",
        "email": "platform.owner@keystone.demo",
        "username": "platform_owner_demo",
        "password": "KeystoneDemo!Owner2026",
        "first_name": "Arjun",
        "last_name": "Mehta",
        "user_category": UserCategory.PLATFORM_OWNER,
        "role_name": "Platform Owner",
        "is_superuser": True,
        "is_staff": True,
        "dashboard": "/platform-admin",
    },
    {
        "label": "2. Platform Employee",
        "email": "platform.staff@keystone.demo",
        "username": "platform_staff_demo",
        "password": "KeystoneDemo!PStaff2026",
        "first_name": "Kavya",
        "last_name": "Nair",
        "user_category": UserCategory.PLATFORM_EMPLOYEE,
        "role_name": "Platform Operations Specialist",
        "dashboard": "/platform-employee",
    },
    {
        "label": "3. Company Admin",
        "email": "company.admin@keystone.demo",
        "username": "company_admin_demo",
        "password": "KeystoneDemo!CAdmin2026",
        "first_name": "Rohan",
        "last_name": "Kapoor",
        "user_category": UserCategory.COMPANY_ADMIN,
        "role_name": "Company Administrator",
        "dashboard": "/company-admin",
    },
    {
        "label": "4. Company Employee",
        "email": "company.employee@keystone.demo",
        "username": "company_emp_demo",
        "password": "KeystoneDemo!CEmp2026",
        "first_name": "Priya",
        "last_name": "Sharma",
        "user_category": UserCategory.COMPANY_EMPLOYEE,
        "role_name": "Sales & Operations Executive",
        "department_name": "Sales & CRM",
        "designation": "Senior Executive",
        "dashboard": "/employee",
    },
    {
        "label": "5. Independent Agent / Broker",
        "email": "agent.broker@keystone.demo",
        "username": "agent_broker_demo",
        "password": "KeystoneDemo!Agent2026",
        "first_name": "Vikram",
        "last_name": "Desai",
        "user_category": UserCategory.INDEPENDENT_AGENT,
        "role_name": "Licensed Real Estate Broker",
        "dashboard": "/agent",
    },
    {
        "label": "6. Customer / Property Owner",
        "email": "customer.owner@keystone.demo",
        "username": "customer_owner_demo",
        "password": "KeystoneDemo!Cust2026",
        "first_name": "Ananya",
        "last_name": "Iyer",
        "user_category": UserCategory.CUSTOMER_OWNER,
        "role_name": "Customer / Property Owner",
        "customer_classifications": ["buyer", "property_owner"],
        "dashboard": "/customer",
    },
]


class Command(BaseCommand):
    help = "Seeds 6 development demo accounts (one per account category) and writes gitignored DEMO_CREDENTIALS.md."

    def add_arguments(self, parser):
        parser.add_argument(
            "--force-dev",
            action="store_true",
            help="Allow running even if DJANGO_DEBUG is False (development environments only).",
        )

    def handle(self, *args, **options):
        if not settings.DEBUG and not options["force_dev"]:
            raise CommandError(
                "Refusing to seed demo accounts when DJANGO_DEBUG is False. "
                "Set DJANGO_DEBUG=True or pass --force-dev in a development environment."
            )

        created_users = {}
        for spec in DEMO_ACCOUNTS:
            user, created = User.objects.get_or_create(
                email=spec["email"],
                defaults={
                    "username": spec["username"],
                    "first_name": spec["first_name"],
                    "last_name": spec["last_name"],
                    "user_category": spec["user_category"],
                    "role_name": spec["role_name"],
                    "department_name": spec.get("department_name", ""),
                    "designation": spec.get("designation", ""),
                    "account_status": AccountStatus.ACTIVE,
                    "is_active": True,
                    "is_staff": spec.get("is_staff", False),
                    "is_superuser": spec.get("is_superuser", False),
                    "customer_classifications": spec.get("customer_classifications", []),
                },
            )
            user.user_category = spec["user_category"]
            user.role_name = spec["role_name"]
            user.account_status = AccountStatus.ACTIVE
            user.is_active = True
            user.is_staff = spec.get("is_staff", False)
            user.is_superuser = spec.get("is_superuser", False)
            user.set_password(spec["password"])
            user.save()
            created_users[spec["user_category"]] = user
            self.stdout.write(f"  [{'CREATED' if created else 'UPDATED'}] {spec['label']}: {spec['email']} (username: {user.username})")

        # Grant Platform Employee 11.1 permission
        p_owner = created_users[UserCategory.PLATFORM_OWNER]
        p_emp = created_users[UserCategory.PLATFORM_EMPLOYEE]
        UserDivisionPermission.objects.get_or_create(
            user=p_emp,
            division_code="11",
            subsection_code="11.1",
            defaults={
                "record_scope": RecordScope.COMPANY,
                "can_view": True,
                "can_create": True,
                "can_edit": True,
                "granted_by": p_owner,
            },
        )
        sync_user_assigned_divisions(p_emp)

        # Grant Company Employee permissions on Divisions 01, 03, 04, 06
        c_admin = created_users[UserCategory.COMPANY_ADMIN]
        c_emp = created_users[UserCategory.COMPANY_EMPLOYEE]
        for div in ("01", "03", "04", "06"):
            UserDivisionPermission.objects.get_or_create(
                user=c_emp,
                division_code=div,
                subsection_code="",
                defaults={
                    "record_scope": RecordScope.ASSIGNED,
                    "can_view": True,
                    "can_create": True,
                    "can_edit": True,
                    "granted_by": c_admin,
                },
            )
        sync_user_assigned_divisions(c_emp)

        # Link domain profiles for Company Employee, Agent, and Customer
        branch, _ = CompanyBranch.objects.get_or_create(code="HQ-IN", defaults={"name": "Mumbai Head Office"})
        dept, _ = CompanyDepartment.objects.get_or_create(code="SALES-IN", defaults={"name": "Sales & CRM"})
        EmployeeProfile.objects.get_or_create(
            user=c_emp,
            defaults={
                "organization_scope": OrgScope.COMPANY,
                "branch": branch,
                "department": dept,
                "designation": "Senior Executive",
                "joining_date": date(2026, 1, 15),
                "base_salary": Decimal("65000.00"),
                "allowances": Decimal("10000.00"),
                "deductions": Decimal("5000.00"),
                "created_by": c_admin,
            },
        )

        cust_user = created_users[UserCategory.CUSTOMER_OWNER]
        CustomerProfile.objects.get_or_create(
            user=cust_user,
            defaults={
                "full_name": cust_user.full_name,
                "email": cust_user.email,
                "classifications": ["buyer", "property_owner"],
            },
        )

        # Write gitignored DEMO_CREDENTIALS.md in project root
        root_dir = Path(settings.BASE_DIR).parent
        cred_path = root_dir / "DEMO_CREDENTIALS.md"
        login_url = "http://localhost:5173/auth/login"
        django_admin_url = "http://localhost:8000/admin/"

        owner_spec = DEMO_ACCOUNTS[0]
        owner_user = created_users[owner_spec["user_category"]]

        lines = [
            "# Keystone Real Estate Management Platform — Local Development Demo Credentials",
            "",
            "> **WARNING:** Local development credentials only. This file is gitignored and must **NEVER** be committed to Git.",
            "",
            "---",
            "",
            "## Platform Owner / Super Admin (Primary Superuser)",
            "",
            "- **Role Name:** " + owner_user.role_name + " (`Platform Owner / Super Admin`)",
            "- **Username:** `" + owner_user.username + "`",
            "- **Email:** `" + owner_user.email + "`",
            "- **Password:** `" + owner_spec["password"] + "`",
            "- **Login URL (Web App):** " + login_url,
            "- **Expected Dashboard URL:** `http://localhost:5173" + owner_spec["dashboard"] + "`",
            "- **Django Admin URL:** " + django_admin_url,
            "",
            "---",
            "",
            "## All Account Categories",
            "",
        ]

        for idx, spec in enumerate(DEMO_ACCOUNTS, start=1):
            u = created_users[spec["user_category"]]
            lines.extend(
                [
                    f"### {spec['label']}",
                    "",
                    f"- **Role Name:** {u.role_name}",
                    f"- **Username:** `{u.username}`",
                    f"- **Email:** `{u.email}`",
                    f"- **Password:** `{spec['password']}`",
                    f"- **Login URL:** {login_url}",
                    f"- **Expected Dashboard URL:** `http://localhost:5173{spec['dashboard']}`",
                    "",
                ]
            )

        lines.extend(
            [
                "---",
                "",
                "## Quick Reference Table",
                "",
                "| # | Account Category | Role Name | Username | Email | Password | Login URL | Expected Dashboard URL |",
                "|---|---|---|---|---|---|---|---|",
            ]
        )
        for idx, spec in enumerate(DEMO_ACCOUNTS, start=1):
            u = created_users[spec["user_category"]]
            lines.append(
                f"| {idx} | {spec['label']} | {u.role_name} | `{u.username}` | `{u.email}` | `{spec['password']}` | `{login_url}` | `http://localhost:5173{spec['dashboard']}` |"
            )
        lines.append("")
        cred_path.write_text("\n".join(lines), encoding="utf-8")

        self.stdout.write(self.style.SUCCESS(f"Seeded 6 demo accounts and wrote {cred_path}"))
