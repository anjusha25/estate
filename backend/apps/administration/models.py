"""
Division 11 — Administration & HR Management.
Logically separates 11.1 Platform Administration from 11.2 Company Management and 11.3 Employee & HR Management.
"""

import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q

from apps.assets.models import FinanceSyncStatus
from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.core.validators import validate_document_file

ZERO = Decimal("0.00")
USER = settings.AUTH_USER_MODEL


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class OrgScope(models.TextChoices):
    PLATFORM = "platform", "Platform Organization"
    COMPANY = "company", "Company Organization"


class EmploymentType(models.TextChoices):
    FULL_TIME = "full_time", "Full-Time"
    PART_TIME = "part_time", "Part-Time"
    CONTRACT = "contract", "Contract"
    INTERN = "intern", "Intern"


class EmploymentStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    ON_LEAVE = "on_leave", "On Leave"
    RESIGNED = "resigned", "Resigned"
    TERMINATED = "terminated", "Terminated"


class AttendanceStatus(models.TextChoices):
    PRESENT = "present", "Present"
    ABSENT = "absent", "Absent"
    LATE = "late", "Late"
    HALF_DAY = "half_day", "Half Day"
    ON_LEAVE = "on_leave", "On Leave"


class LeaveRequestStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    CANCELLED = "cancelled", "Cancelled"


class PayrollRunStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    APPROVED = "approved", "Approved (Unpaid)"
    PAID = "paid", "Paid"


class EmployeeDocumentType(models.TextChoices):
    EMPLOYMENT_AGREEMENT = "employment_agreement", "Employment Agreement"
    IDENTITY = "identity", "Identity Document"
    QUALIFICATION = "qualification", "Qualification / Certificate"
    SALARY = "salary", "Salary Document"
    OTHER = "other", "Other HR Document"


# ---------------------------------------------------------------------------
# 11.1 Platform Administration (Platform Scope ONLY)
# ---------------------------------------------------------------------------


class PlatformSetting(TimeStampedModel):
    key = models.CharField(max_length=120, unique=True, db_index=True)
    value = models.JSONField(default=dict, blank=True)
    description = models.TextField(blank=True, default="")
    updated_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="updated_platform_settings"
    )

    class Meta:
        db_table = "admin_platform_setting"
        ordering = ["key"]


class PlatformAuditLog(models.Model):
    action = models.CharField(max_length=80, db_index=True)
    description = models.TextField(blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    performed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="platform_audit_logs"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "admin_platform_audit_log"
        ordering = ["-created_at", "-id"]


# ---------------------------------------------------------------------------
# 11.2 Company Management (Single-Company Shared Structure)
# ---------------------------------------------------------------------------


class CompanyProfile(TimeStampedModel):
    company_name = models.CharField(max_length=255)
    registration_number = models.CharField(max_length=120, blank=True, default="")
    tax_number = models.CharField(max_length=120, blank=True, default="")
    email = models.EmailField(blank=True, default="")
    phone = models.CharField(max_length=30, blank=True, default="")
    address = models.TextField(blank=True, default="")
    website = models.URLField(blank=True, default="")
    settings = models.JSONField(default=dict, blank=True)
    updated_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="updated_company_profile"
    )

    class Meta:
        db_table = "admin_company_profile"


class CompanyBranch(TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    name = models.CharField(max_length=200)
    address = models.TextField(blank=True, default="")
    phone = models.CharField(max_length=30, blank=True, default="")
    manager = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="managed_company_branches"
    )
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "admin_branch"
        ordering = ["name"]


class CompanyDepartment(TimeStampedModel):
    code = models.CharField(max_length=40, unique=True, db_index=True)
    name = models.CharField(max_length=200)
    head = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="headed_company_departments"
    )
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "admin_department"
        ordering = ["name"]


class CompanyDocument(TimeStampedModel):
    title = models.CharField(max_length=255)
    category = models.CharField(max_length=80, default="policy", db_index=True)
    file = models.FileField(
        upload_to="administration/company_docs/%Y/%m/", validators=[validate_document_file]
    )
    version = models.PositiveIntegerField(default=1)
    is_verified = models.BooleanField(default=False)
    uploaded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploaded_company_documents"
    )

    class Meta:
        db_table = "admin_company_document"
        ordering = ["-created_at"]


# ---------------------------------------------------------------------------
# 11.3 Employee & HR Management
# ---------------------------------------------------------------------------


class EmployeeProfile(BaseDomainModel):
    employee_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    user = models.OneToOneField(
        USER, on_delete=models.PROTECT, null=True, blank=True, related_name="hr_employee_profile"
    )
    full_name = models.CharField(max_length=200, blank=True, default="")
    email = models.EmailField(blank=True, default="", db_index=True)
    profile_photo = models.FileField(
        upload_to="administration/employee_photos/%Y/%m/", null=True, blank=True
    )
    gender = models.CharField(max_length=32, blank=True, default="")
    date_of_birth = models.DateField(null=True, blank=True)
    organization_scope = models.CharField(
        max_length=16, choices=OrgScope.choices, default=OrgScope.COMPANY, db_index=True
    )
    branch = models.ForeignKey(
        CompanyBranch, on_delete=models.SET_NULL, null=True, blank=True, related_name="employees"
    )
    department = models.ForeignKey(
        CompanyDepartment, on_delete=models.SET_NULL, null=True, blank=True, related_name="employees"
    )
    department_name = models.CharField(max_length=200, blank=True, default="")
    designation = models.CharField(max_length=120, blank=True, default="")
    reporting_manager = models.CharField(max_length=200, blank=True, default="")
    employment_type = models.CharField(
        max_length=16, choices=EmploymentType.choices, default=EmploymentType.FULL_TIME
    )
    joining_date = models.DateField(db_index=True)
    base_salary = models.DecimalField(
        max_digits=12, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    salary_effective_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True, default="")
    allowances = models.DecimalField(
        max_digits=12, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    deductions = models.DecimalField(
        max_digits=12, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    employment_status = models.CharField(
        max_length=16, choices=EmploymentStatus.choices, default=EmploymentStatus.ACTIVE, db_index=True
    )
    phone = models.CharField(max_length=30, blank=True, default="")
    address = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_employee_profiles"
    )

    class Meta:
        db_table = "admin_employee_profile"
        ordering = ["employee_code"]
        indexes = [models.Index(fields=["organization_scope", "employment_status"], name="idx_aemp_scope_status")]

    def save(self, *args, **kwargs):
        if not self.employee_code:
            self.employee_code = _generate_ref("KST-EMP")
        super().save(*args, **kwargs)


class EmployeeDocument(TimeStampedModel):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE, related_name="documents")
    document_type = models.CharField(max_length=24, choices=EmployeeDocumentType.choices, db_index=True)
    title = models.CharField(max_length=255)
    file = models.FileField(
        upload_to="administration/employee_docs/%Y/%m/", validators=[validate_document_file]
    )
    uploaded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploaded_employee_documents"
    )

    class Meta:
        db_table = "admin_employee_document"
        ordering = ["-created_at"]


class EmployeeAttendance(TimeStampedModel):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE, related_name="attendance_records")
    work_date = models.DateField(db_index=True)
    check_in = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    working_hours = models.DecimalField(
        max_digits=4, decimal_places=2, default=Decimal("8.00"), validators=[MinValueValidator(ZERO)]
    )
    status = models.CharField(max_length=16, choices=AttendanceStatus.choices, default=AttendanceStatus.PRESENT)
    correction_approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_attendance_corrections"
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "admin_attendance"
        ordering = ["-work_date"]
        constraints = [
            models.UniqueConstraint(fields=["employee", "work_date"], name="uq_aatt_employee_date"),
        ]


class LeaveType(TimeStampedModel):
    name = models.CharField(max_length=80, unique=True)
    annual_quota_days = models.PositiveSmallIntegerField(default=12)
    is_paid = models.BooleanField(default=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        db_table = "admin_leave_type"
        ordering = ["name"]


class LeaveRequest(TimeStampedModel):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE, related_name="leave_requests")
    leave_type = models.ForeignKey(LeaveType, on_delete=models.PROTECT, related_name="requests")
    start_date = models.DateField()
    end_date = models.DateField()
    days_count = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    reason = models.TextField()
    status = models.CharField(
        max_length=16, choices=LeaveRequestStatus.choices, default=LeaveRequestStatus.PENDING, db_index=True
    )
    reviewed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="reviewed_leave_requests"
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    review_notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "admin_leave_request"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(end_date__gte=F("start_date")), name="ck_aleave_dates"),
        ]


class PayrollRun(TimeStampedModel):
    payroll_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    payroll_period = models.CharField(max_length=7, db_index=True)  # YYYY-MM
    organization_scope = models.CharField(
        max_length=16, choices=OrgScope.choices, default=OrgScope.COMPANY, db_index=True
    )
    status = models.CharField(
        max_length=16, choices=PayrollRunStatus.choices, default=PayrollRunStatus.DRAFT, db_index=True
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_payroll_runs"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_date = models.DateField(null=True, blank=True)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    processed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="processed_payroll_runs"
    )

    class Meta:
        db_table = "admin_payroll_run"
        ordering = ["-payroll_period", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["payroll_period", "organization_scope"], name="uq_apayrun_period_scope"
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.payroll_code:
            self.payroll_code = _generate_ref("KST-PRN")
        super().save(*args, **kwargs)


class Payslip(TimeStampedModel):
    payslip_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    payroll_run = models.ForeignKey(PayrollRun, on_delete=models.CASCADE, related_name="payslips")
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.PROTECT, related_name="payslips")
    basic_salary = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(ZERO)])
    allowances = models.DecimalField(max_digits=12, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)])
    deductions = models.DecimalField(max_digits=12, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)])
    net_salary = models.DecimalField(max_digits=12, decimal_places=2, validators=[MinValueValidator(ZERO)])
    payment_status = models.CharField(max_length=16, default="pending", db_index=True)
    paid_date = models.DateField(null=True, blank=True)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY, db_index=True
    )
    finance_sync_key = models.CharField(max_length=80, unique=True, null=True, blank=True)

    class Meta:
        db_table = "admin_payslip"
        ordering = ["employee__employee_code"]
        constraints = [
            models.UniqueConstraint(fields=["payroll_run", "employee"], name="uq_apayslip_run_employee"),
        ]

    def save(self, *args, **kwargs):
        if not self.payslip_number:
            self.payslip_number = _generate_ref("KST-PSL")
        super().save(*args, **kwargs)


class EmployeePerformanceReview(TimeStampedModel):
    employee = models.ForeignKey(EmployeeProfile, on_delete=models.CASCADE, related_name="performance_reviews")
    review_period = models.CharField(max_length=40)
    targets = models.TextField(blank=True, default="")
    achievements = models.TextField(blank=True, default="")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    manager_feedback = models.TextField(blank=True, default="")
    reviewed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="hr_reviews_given"
    )

    class Meta:
        db_table = "admin_performance_review"
        ordering = ["-created_at"]
