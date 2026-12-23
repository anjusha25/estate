from django.contrib.auth.models import AbstractBaseUser, PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from apps.core.models import SoftDeleteModel, TimeStampedModel
from .managers import UserManager


class UserCategory(models.TextChoices):
    PLATFORM_OWNER = "platform_owner", "Platform Owner / Super Admin"
    PLATFORM_EMPLOYEE = "platform_employee", "Platform Employee"
    COMPANY_ADMIN = "company_admin", "Company Admin"
    COMPANY_EMPLOYEE = "company_employee", "Company Employee"
    INDEPENDENT_AGENT = "independent_agent", "Independent Agent / Broker"
    CUSTOMER_OWNER = "customer_owner", "Customer / Property Owner"


class OrganizationType(models.TextChoices):
    PLATFORM = "platform", "Platform Administration"
    COMPANY = "company", "Real Estate Company"
    INDEPENDENT = "independent", "Independent Agent / Broker"
    CUSTOMER = "customer", "Customer / Property Owner"


class AccountStatus(models.TextChoices):
    PENDING = "pending", "Pending Approval"
    ACTIVE = "active", "Active"
    REJECTED = "rejected", "Rejected"
    SUSPENDED = "suspended", "Suspended"
    DISABLED = "disabled", "Disabled"


class RecordScope(models.TextChoices):
    ALL = "all", "All Records"
    COMPANY = "company", "Company Records"
    ASSIGNED = "assigned", "Assigned / Shared Records"
    OWN = "own", "Own Records Only"


CATEGORY_TO_ORG_TYPE = {
    UserCategory.PLATFORM_OWNER: OrganizationType.PLATFORM,
    UserCategory.PLATFORM_EMPLOYEE: OrganizationType.PLATFORM,
    UserCategory.COMPANY_ADMIN: OrganizationType.COMPANY,
    UserCategory.COMPANY_EMPLOYEE: OrganizationType.COMPANY,
    UserCategory.INDEPENDENT_AGENT: OrganizationType.INDEPENDENT,
    UserCategory.CUSTOMER_OWNER: OrganizationType.CUSTOMER,
}


class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel, SoftDeleteModel):
    """
    Custom User Model for Keystone Real Estate Management Platform.
    Supports all 6 user categories in ONE real estate company's shared management
    environment, keeping platform-level administration and company-level staff
    administration logically separated without multi-tenant SaaS workspaces.
    """

    email = models.EmailField(unique=True, db_index=True)
    username = models.CharField(max_length=150, unique=True, db_index=True)
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100, blank=True, default="")
    phone = models.CharField(max_length=30, blank=True, default="")
    address = models.TextField(blank=True, default="")
    avatar_url = models.URLField(max_length=500, blank=True, default="")

    # Category, Organization Type, Role & Placement (Single-Company Environment)
    user_category = models.CharField(
        max_length=32,
        choices=UserCategory.choices,
        default=UserCategory.CUSTOMER_OWNER,
        db_index=True,
    )
    organization_type = models.CharField(
        max_length=24,
        choices=OrganizationType.choices,
        default=OrganizationType.CUSTOMER,
        db_index=True,
    )
    role_name = models.CharField(max_length=120, blank=True, default="")
    subcategory = models.CharField(max_length=120, blank=True, default="")
    department_name = models.CharField(max_length=120, blank=True, default="")
    designation = models.CharField(max_length=120, blank=True, default="")
    employee_code = models.CharField(max_length=40, null=True, blank=True, unique=True)

    # Logical separation between platform staff and company staff
    is_platform_user = models.BooleanField(default=False, db_index=True)
    is_company_staff = models.BooleanField(default=False, db_index=True)

    # Division, subsection & customer capability metadata
    assigned_divisions = models.JSONField(default=list, blank=True)
    assigned_subsections = models.JSONField(default=list, blank=True)
    customer_classifications = models.JSONField(default=list, blank=True)

    # Account lifecycle status
    account_status = models.CharField(
        max_length=20,
        choices=AccountStatus.choices,
        default=AccountStatus.PENDING,
        db_index=True,
    )
    status_reason = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    is_staff = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "first_name"]

    class Meta:
        db_table = "accounts_user"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user_category", "account_status"]),
            models.Index(fields=["organization_type", "account_status"]),
            models.Index(fields=["is_platform_user", "is_company_staff"]),
        ]

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def is_account_accessible(self) -> bool:
        """Only active, non-deleted accounts may access dashboards and protected APIs."""
        return (
            self.is_active
            and not self.is_deleted
            and self.account_status == AccountStatus.ACTIVE
        )

    @property
    def has_automatic_company_record_access(self) -> bool:
        """
        Platform-level users do NOT automatically receive access to private company
        business records; only Company Admin has full company operational access,
        while Company Employees access only assigned divisions/subsections.
        """
        return self.user_category == UserCategory.COMPANY_ADMIN

    def can_manage_employee(self, target_user: "User") -> bool:
        """
        Enforces strict administrative boundaries:
        - Platform Owner manages Platform Employees.
        - Company Admin manages Company Employees.
        - Neither crosses into the other's employee pool.
        """
        if self.user_category == UserCategory.PLATFORM_OWNER:
            return target_user.user_category == UserCategory.PLATFORM_EMPLOYEE
        if self.user_category == UserCategory.COMPANY_ADMIN:
            return target_user.user_category == UserCategory.COMPANY_EMPLOYEE
        return False

    def sync_organization_flags(self) -> None:
        self.organization_type = CATEGORY_TO_ORG_TYPE.get(
            self.user_category, OrganizationType.CUSTOMER
        )
        self.is_platform_user = self.organization_type == OrganizationType.PLATFORM
        self.is_company_staff = self.organization_type == OrganizationType.COMPANY

    def clean(self) -> None:
        super().clean()
        if self.is_platform_user and self.is_company_staff:
            raise ValidationError(
                "A user cannot simultaneously belong to both platform staff and company staff."
            )

    def save(self, *args, **kwargs):
        self.sync_organization_flags()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.email} ({self.get_user_category_display()})"


class UserDivisionPermission(TimeStampedModel):
    """
    Granular RBAC table defining CRUD, approval, and export permissions per user,
    division, and optional subsection.
    """

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="division_permissions",
    )
    division_code = models.CharField(max_length=40, db_index=True)
    subsection_code = models.CharField(max_length=80, blank=True, default="")
    record_scope = models.CharField(
        max_length=20,
        choices=RecordScope.choices,
        default=RecordScope.OWN,
    )
    can_view = models.BooleanField(default=False)
    can_create = models.BooleanField(default=False)
    can_edit = models.BooleanField(default=False)
    can_delete = models.BooleanField(default=False)
    can_approve = models.BooleanField(default=False)
    can_export = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True, db_index=True)
    granted_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="granted_division_permissions",
    )

    class Meta:
        db_table = "accounts_user_division_permission"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "division_code", "subsection_code"],
                name="uq_user_division_subsection_perm",
            )
        ]

    def clean(self) -> None:
        super().clean()
        if (
            self.granted_by_id
            and self.user_id
            and self.granted_by_id != self.user_id
            and not self.granted_by.can_manage_employee(self.user)
        ):
            raise ValidationError(
                "The granting administrator is not authorized to manage permissions for this user category."
            )

    def __str__(self) -> str:
        return f"{self.user.username} -> {self.division_code}:{self.subsection_code or '*'}"


class AgentCategory(models.TextChoices):
    INDEPENDENT_AGENT = "independent_agent", "Independent Agent"
    LICENSED_BROKER = "licensed_broker", "Licensed Broker"


class AgentOnboardingProfile(TimeStampedModel):
    """
    Professional profile and verification metadata for Independent Agents / Brokers.
    Created during public agent registration; account remains pending until approved.
    """

    user = models.OneToOneField(
        User,
        on_delete=models.CASCADE,
        related_name="agent_onboarding_profile",
    )
    agent_category = models.CharField(
        max_length=32,
        choices=AgentCategory.choices,
        default=AgentCategory.INDEPENDENT_AGENT,
    )
    years_experience = models.PositiveSmallIntegerField(default=0)
    service_locations = models.JSONField(default=list, blank=True)
    license_or_id_type = models.CharField(max_length=80, blank=True, default="")
    license_or_id_number = models.CharField(max_length=120, blank=True, default="")
    bio = models.TextField(blank=True, default="")
    document_references = models.JSONField(default=list, blank=True)
    verification_notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "accounts_agent_onboarding_profile"

    def __str__(self) -> str:
        return f"AgentProfile({self.user.email} - {self.agent_category})"


class AccountStatusHistory(models.Model):
    """
    Immutable audit trail recording every account status transition.
    """

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    previous_status = models.CharField(max_length=20, blank=True, default="")
    new_status = models.CharField(max_length=20, choices=AccountStatus.choices)
    reason = models.TextField(blank=True, default="")
    changed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="account_status_changes_made",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "accounts_status_history"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["user", "created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.user.email}: {self.previous_status or 'NEW'} -> {self.new_status}"


class PasswordResetToken(models.Model):
    """
    Stores SHA-256 hashed single-use password reset tokens with expiration.
    Raw reset tokens are never stored in the database.
    """

    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="password_reset_tokens",
    )
    token_hash = models.CharField(max_length=64, unique=True, db_index=True)
    expires_at = models.DateTimeField(db_index=True)
    used_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "accounts_password_reset_token"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"PasswordResetToken(user={self.user.email}, used={bool(self.used_at)})"
