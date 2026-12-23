from decimal import Decimal
import uuid

from django.conf import settings
from django.db import models

from apps.assets.models import (
    AssetMaintenanceRecord,
    ExpensePaymentStatus,
    FinanceSyncStatus,
    PropertyAsset,
)
from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.core.validators import validate_document_file
from apps.crm.models import CustomerProfile, Lead
from apps.marketplace.models import (
    DocumentVerificationStatus,
    FurnishingStatus,
    PropertyCategoryGroup,
    PropertyEnquiry,
    PropertyListing,
)


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class RentalPropertyStatus(models.TextChoices):
    AVAILABLE = "available", "Available"
    RESERVED = "reserved", "Reserved"
    OCCUPIED = "occupied", "Occupied"
    UNDER_MAINTENANCE = "under_maintenance", "Under Maintenance"
    UNAVAILABLE = "unavailable", "Unavailable"
    ARCHIVED = "archived", "Archived"


class LandlordStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    SUSPENDED = "suspended", "Suspended"


class TenantStatus(models.TextChoices):
    INTERESTED = "interested", "Interested"
    APPLICATION_SUBMITTED = "application_submitted", "Application Submitted"
    UNDER_VERIFICATION = "under_verification", "Under Verification"
    APPROVED = "approved", "Approved"
    ACTIVE = "active", "Active"
    NOTICE_GIVEN = "notice_given", "Notice Given"
    LEASE_EXPIRED = "lease_expired", "Lease Expired"
    VACATED = "vacated", "Vacated"
    REJECTED = "rejected", "Rejected"


class ApplicationStatus(models.TextChoices):
    SUBMITTED = "submitted", "Submitted"
    UNDER_REVIEW = "under_review", "Under Review"
    DOCUMENTS_REQUIRED = "documents_required", "Documents Required"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    WITHDRAWN = "withdrawn", "Withdrawn"


class AgreementStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PENDING_APPROVAL = "pending_approval", "Pending Approval"
    APPROVED = "approved", "Approved"
    ACTIVE = "active", "Active"
    EXPIRED = "expired", "Expired"
    TERMINATED = "terminated", "Terminated"
    CANCELLED = "cancelled", "Cancelled"


class PaymentFrequency(models.TextChoices):
    MONTHLY = "monthly", "Monthly"
    QUARTERLY = "quarterly", "Quarterly"
    ANNUAL = "annual", "Annual"


class ChargeStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    PARTIALLY_PAID = "partially_paid", "Partially Paid"
    PAID = "paid", "Paid"
    OVERDUE = "overdue", "Overdue"
    FAILED = "failed", "Failed"
    CANCELLED = "cancelled", "Cancelled"
    REFUNDED = "refunded", "Refunded"


class RentPaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    COMPLETED = "completed", "Completed"
    FAILED = "failed", "Failed"
    CANCELLED = "cancelled", "Cancelled"
    REFUNDED = "refunded", "Refunded"


class PaymentMethod(models.TextChoices):
    BANK_TRANSFER = "bank_transfer", "Bank Transfer"
    CHECK = "check", "Check / Cheque"
    CASH = "cash", "Cash"
    CARD_OFFLINE = "card_offline", "Card (POS / Offline)"
    UPI = "upi", "UPI / Instant Transfer"
    OTHER = "other", "Other"


class DepositRefundStatus(models.TextChoices):
    NOT_REFUNDED = "not_refunded", "Not Refunded"
    PARTIALLY_REFUNDED = "partially_refunded", "Partially Refunded"
    REFUNDED = "refunded", "Refunded"
    FORFEITED = "forfeited", "Forfeited"


class DepositTransactionType(models.TextChoices):
    RECEIPT = "receipt", "Deposit Receipt"
    DEDUCTION = "deduction", "Authorized Deduction"
    REFUND = "refund", "Deposit Refund"


class RenewalStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    UNDER_REVIEW = "under_review", "Under Review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    CANCELLED = "cancelled", "Cancelled"


class RentalMaintenanceStatus(models.TextChoices):
    SUBMITTED = "submitted", "Submitted"
    UNDER_REVIEW = "under_review", "Under Review"
    APPROVED = "approved", "Approved"
    ASSIGNED = "assigned", "Assigned"
    IN_PROGRESS = "in_progress", "In Progress"
    COMPLETED = "completed", "Completed"
    REJECTED = "rejected", "Rejected"
    CANCELLED = "cancelled", "Cancelled"


class SettlementStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PENDING_PAYMENT = "pending_payment", "Pending Payment"
    PAID = "paid", "Paid"
    CANCELLED = "cancelled", "Cancelled"


class RentalExpenseCategory(models.TextChoices):
    MAINTENANCE = "maintenance", "Maintenance Charges"
    REPAIR = "repair", "Repair Costs"
    UTILITY = "utility", "Utility Charges"
    PROPERTY_MANAGEMENT = "property_management", "Property Management Charges"
    OTHER = "other", "Other Rental Expenses"


# ---------------------------------------------------------------------------
# 3 & 4. Landlord & Tenant Profiles (Linked to existing User & CRM Customer)
# ---------------------------------------------------------------------------


class LandlordProfile(BaseDomainModel):
    landlord_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="landlord_profile",
    )
    customer = models.OneToOneField(
        CustomerProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="landlord_profile",
    )
    full_name = models.CharField(max_length=200, db_index=True)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=30, blank=True, default="")
    address = models.TextField(blank=True, default="")
    id_type = models.CharField(max_length=60, blank=True, default="")
    id_number = models.CharField(max_length=120, blank=True, default="")
    bank_account_name = models.CharField(max_length=150, blank=True, default="")
    bank_name = models.CharField(max_length=150, blank=True, default="")
    bank_account_number = models.CharField(max_length=80, blank=True, default="")
    bank_routing_code = models.CharField(max_length=60, blank=True, default="")
    default_management_fee_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("10.00")
    )
    agreement_details = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20, choices=LandlordStatus.choices, default=LandlordStatus.ACTIVE, db_index=True
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "rentals_landlord_profile"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.landlord_code:
            self.landlord_code = _generate_ref("KST-LND")
        super().save(*args, **kwargs)


class LandlordDocument(TimeStampedModel):
    landlord = models.ForeignKey(
        LandlordProfile, on_delete=models.CASCADE, related_name="documents"
    )
    document_type = models.CharField(max_length=80)
    title = models.CharField(max_length=255)
    file = models.FileField(
        upload_to="rentals/landlords/%Y/%m/", validators=[validate_document_file]
    )
    verification_status = models.CharField(
        max_length=20,
        choices=DocumentVerificationStatus.choices,
        default=DocumentVerificationStatus.UPLOADED,
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )

    class Meta:
        db_table = "rentals_landlord_document"


class TenantProfile(BaseDomainModel):
    tenant_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tenant_profile",
    )
    customer = models.OneToOneField(
        CustomerProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tenant_profile",
    )
    full_name = models.CharField(max_length=200, db_index=True)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=30, blank=True, default="")
    address = models.TextField(blank=True, default="")
    id_type = models.CharField(max_length=60, blank=True, default="")
    id_number = models.CharField(max_length=120, blank=True, default="")
    emergency_contact_name = models.CharField(max_length=150, blank=True, default="")
    emergency_contact_phone = models.CharField(max_length=30, blank=True, default="")
    occupancy_details = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=24, choices=TenantStatus.choices, default=TenantStatus.INTERESTED, db_index=True
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "rentals_tenant_profile"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.tenant_code:
            self.tenant_code = _generate_ref("KST-TEN")
        super().save(*args, **kwargs)


class TenantDocument(TimeStampedModel):
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.CASCADE, related_name="documents"
    )
    document_type = models.CharField(max_length=80)
    title = models.CharField(max_length=255)
    file = models.FileField(
        upload_to="rentals/tenants/%Y/%m/", validators=[validate_document_file]
    )
    verification_status = models.CharField(
        max_length=20,
        choices=DocumentVerificationStatus.choices,
        default=DocumentVerificationStatus.UPLOADED,
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )

    class Meta:
        db_table = "rentals_tenant_document"


# ---------------------------------------------------------------------------
# 2. Rental Property Management (Linked 1:1 to Div 01 Listing / Div 02 Asset)
# ---------------------------------------------------------------------------


class RentalProperty(BaseDomainModel):
    """
    Connects Division 04 rental operations to existing Division 01 PropertyListing
    and/or Division 02 PropertyAsset without duplicating property records.
    """

    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    listing = models.OneToOneField(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_property",
    )
    asset = models.OneToOneField(
        PropertyAsset,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_property",
    )
    landlord = models.ForeignKey(
        LandlordProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_properties",
    )
    is_company_owned = models.BooleanField(default=False, db_index=True)
    title = models.CharField(max_length=255, db_index=True)
    category_group = models.CharField(
        max_length=32,
        choices=PropertyCategoryGroup.choices,
        default=PropertyCategoryGroup.RESIDENTIAL,
    )
    location = models.CharField(max_length=255, db_index=True)
    monthly_rent = models.DecimalField(max_digits=12, decimal_places=2)
    security_deposit = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    available_date = models.DateField(null=True, blank=True)
    property_condition = models.CharField(max_length=120, blank=True, default="")
    furnishing_status = models.CharField(
        max_length=24,
        choices=FurnishingStatus.choices,
        default=FurnishingStatus.SEMI_FURNISHED,
    )
    amenities = models.JSONField(default=list, blank=True)
    rental_status = models.CharField(
        max_length=24,
        choices=RentalPropertyStatus.choices,
        default=RentalPropertyStatus.AVAILABLE,
        db_index=True,
    )
    # Simplified unified property, owner, and occupancy fields (preserved on same record)
    address = models.TextField(blank=True, default="")
    city = models.CharField(max_length=120, blank=True, default="", db_index=True)
    description = models.TextField(blank=True, default="")
    area_size = models.CharField(max_length=80, blank=True, default="")
    rental_terms = models.TextField(blank=True, default="")
    remarks = models.TextField(blank=True, default="")
    owner_name = models.CharField(max_length=200, blank=True, default="")
    owner_phone = models.CharField(max_length=30, blank=True, default="")
    owner_email = models.EmailField(blank=True, default="")
    ownership_details = models.TextField(blank=True, default="")

    # Current occupancy snapshot (populated on Move to Occupied)
    current_tenant_name = models.CharField(max_length=200, blank=True, default="")
    current_tenant_phone = models.CharField(max_length=30, blank=True, default="")
    current_tenant_email = models.EmailField(blank=True, default="")
    occupancy_start_date = models.DateField(null=True, blank=True)
    occupancy_end_date = models.DateField(null=True, blank=True)
    agreed_monthly_rent = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    deposit_received = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    agreement_reference = models.CharField(max_length=100, blank=True, default="")
    agreement_document = models.FileField(
        upload_to="rentals/agreements/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    occupancy_remarks = models.TextField(blank=True, default="")
    occupied_by_staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_occupancies_processed",
    )
    occupied_at = models.DateTimeField(null=True, blank=True)
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_rental_properties",
    )
    assigned_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="agent_rental_properties",
    )

    class Meta:
        db_table = "rentals_property"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["rental_status", "is_company_owned"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-RPR")
        super().save(*args, **kwargs)


class RentalOccupancyHistory(models.Model):
    """Preserves every Move to Occupied / Move Back to Available event and previous tenant record."""

    rental_property = models.ForeignKey(
        RentalProperty,
        on_delete=models.CASCADE,
        related_name="occupancy_history",
    )
    action = models.CharField(max_length=40)  # moved_to_occupied, occupancy_updated, moved_to_available
    previous_status = models.CharField(max_length=24, blank=True, default="")
    new_status = models.CharField(max_length=24)
    tenant_name = models.CharField(max_length=200, blank=True, default="")
    tenant_phone = models.CharField(max_length=30, blank=True, default="")
    tenant_email = models.EmailField(blank=True, default="")
    start_date = models.DateField(null=True, blank=True)
    end_date = models.DateField(null=True, blank=True)
    agreed_monthly_rent = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    deposit_received = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    agreement_reference = models.CharField(max_length=100, blank=True, default="")
    remarks = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_status_actions",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "rentals_occupancy_history"
        ordering = ["-created_at"]


# ---------------------------------------------------------------------------
# 5. Rental Applications & Tenant Verification
# ---------------------------------------------------------------------------


class RentalApplication(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.CASCADE, related_name="applications"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.CASCADE, related_name="applications"
    )
    source_enquiry = models.ForeignKey(
        PropertyEnquiry, on_delete=models.SET_NULL, null=True, blank=True, related_name="rental_applications"
    )
    source_lead = models.ForeignKey(
        Lead, on_delete=models.SET_NULL, null=True, blank=True, related_name="rental_applications"
    )
    application_date = models.DateField(auto_now_add=True)
    proposed_rent = models.DecimalField(max_digits=12, decimal_places=2)
    proposed_lease_months = models.PositiveSmallIntegerField(default=12)
    employment_income_details = models.JSONField(default=dict, blank=True)
    document_references = models.JSONField(default=list, blank=True)
    verification_status = models.CharField(
        max_length=20,
        choices=DocumentVerificationStatus.choices,
        default=DocumentVerificationStatus.UPLOADED,
    )
    status = models.CharField(
        max_length=24,
        choices=ApplicationStatus.choices,
        default=ApplicationStatus.SUBMITTED,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True, default="")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_rental_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "rentals_application"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-RAP")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 6. Rental & Lease Agreement Management
# ---------------------------------------------------------------------------


class RentalAgreement(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.PROTECT, related_name="agreements"
    )
    landlord = models.ForeignKey(
        LandlordProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="agreements"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.PROTECT, related_name="agreements"
    )
    application = models.ForeignKey(
        RentalApplication, on_delete=models.SET_NULL, null=True, blank=True, related_name="agreements"
    )
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(db_index=True)
    monthly_rent = models.DecimalField(max_digits=12, decimal_places=2)
    security_deposit = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    management_fee_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("10.00")
    )
    payment_due_day = models.PositiveSmallIntegerField(default=5)
    payment_frequency = models.CharField(
        max_length=20, choices=PaymentFrequency.choices, default=PaymentFrequency.MONTHLY
    )
    rent_escalation_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("0.00")
    )
    notice_period_days = models.PositiveSmallIntegerField(default=30)
    late_fee_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    late_fee_grace_days = models.PositiveSmallIntegerField(default=5)
    maintenance_responsibilities = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=24, choices=AgreementStatus.choices, default=AgreementStatus.DRAFT, db_index=True
    )
    document_file = models.FileField(
        upload_to="rentals/agreements/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    document_verification_status = models.CharField(
        max_length=20,
        choices=DocumentVerificationStatus.choices,
        default=DocumentVerificationStatus.UPLOADED,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_rental_agreements",
    )
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_rental_agreements",
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "rentals_agreement"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "end_date"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-AGR")
        super().save(*args, **kwargs)


class RentalAgreementHistory(models.Model):
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.CASCADE, related_name="history"
    )
    previous_status = models.CharField(max_length=24, blank=True, default="")
    new_status = models.CharField(max_length=24)
    action = models.CharField(max_length=40)
    reason = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "rentals_agreement_history"
        ordering = ["-created_at"]


# ---------------------------------------------------------------------------
# 7. Rent Collection, Charges, Payments & Receipts
# ---------------------------------------------------------------------------


class RentSchedule(TimeStampedModel):
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.CASCADE, related_name="rent_schedules"
    )
    billing_period = models.CharField(max_length=7, db_index=True)  # YYYY-MM
    due_date = models.DateField(db_index=True)
    base_rent = models.DecimalField(max_digits=12, decimal_places=2)
    late_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    is_generated = models.BooleanField(default=True)

    class Meta:
        db_table = "rentals_rent_schedule"
        ordering = ["due_date"]
        constraints = [
            models.UniqueConstraint(
                fields=["agreement", "billing_period"],
                name="uq_rent_schedule_agreement_period",
            )
        ]


class RentCharge(TimeStampedModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.CASCADE, related_name="charges"
    )
    schedule = models.OneToOneField(
        RentSchedule, on_delete=models.SET_NULL, null=True, blank=True, related_name="charge"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.PROTECT, related_name="rent_charges"
    )
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.PROTECT, related_name="rent_charges"
    )
    billing_period = models.CharField(max_length=7, db_index=True)
    due_date = models.DateField(db_index=True)
    amount_due = models.DecimalField(max_digits=12, decimal_places=2)
    late_fee = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    amount_paid = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    amount_refunded = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    status = models.CharField(
        max_length=24, choices=ChargeStatus.choices, default=ChargeStatus.PENDING, db_index=True
    )
    notes = models.TextField(blank=True, default="")
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )
    finance_sync_key = models.CharField(max_length=100, null=True, blank=True, unique=True)

    class Meta:
        db_table = "rentals_rent_charge"
        ordering = ["-due_date", "-created_at"]
        indexes = [
            models.Index(fields=["agreement", "billing_period", "status"]),
        ]

    @property
    def total_payable(self) -> Decimal:
        return (self.amount_due or Decimal("0.00")) + (self.late_fee or Decimal("0.00"))

    @property
    def outstanding_balance(self) -> Decimal:
        bal = self.total_payable - (self.amount_paid or Decimal("0.00"))
        return bal if bal > Decimal("0.00") else Decimal("0.00")

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-CHG")
        super().save(*args, **kwargs)


class RentPayment(TimeStampedModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    charge = models.ForeignKey(
        RentCharge, on_delete=models.CASCADE, related_name="payments"
    )
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.CASCADE, related_name="payments"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.PROTECT, related_name="rent_payments"
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_date = models.DateField(db_index=True)
    payment_method = models.CharField(
        max_length=24, choices=PaymentMethod.choices, default=PaymentMethod.BANK_TRANSFER
    )
    transaction_reference = models.CharField(max_length=120, null=True, blank=True, unique=True)
    status = models.CharField(
        max_length=20,
        choices=RentPaymentStatus.choices,
        default=RentPaymentStatus.COMPLETED,
        db_index=True,
    )
    is_refund = models.BooleanField(default=False, db_index=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    idempotency_key = models.CharField(max_length=100, null=True, blank=True, unique=True)
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "rentals_rent_payment"
        ordering = ["-payment_date", "-created_at"]
        indexes = [
            models.Index(fields=["charge", "status", "is_refund"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-PAY")
        super().save(*args, **kwargs)


class RentReceipt(models.Model):
    receipt_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    payment = models.OneToOneField(
        RentPayment, on_delete=models.CASCADE, related_name="receipt"
    )
    charge = models.ForeignKey(
        RentCharge, on_delete=models.CASCADE, related_name="receipts"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.PROTECT, related_name="receipts"
    )
    amount_received = models.DecimalField(max_digits=12, decimal_places=2)
    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    issued_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "rentals_rent_receipt"
        ordering = ["-issued_at"]

    def save(self, *args, **kwargs):
        if not self.receipt_number:
            self.receipt_number = _generate_ref("KST-RCP")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 8. Security Deposit Management (Separated from Rental Income)
# ---------------------------------------------------------------------------


class SecurityDeposit(TimeStampedModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    agreement = models.OneToOneField(
        RentalAgreement, on_delete=models.CASCADE, related_name="security_deposit_record"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.PROTECT, related_name="security_deposits"
    )
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.PROTECT, related_name="security_deposits"
    )
    deposit_amount = models.DecimalField(max_digits=12, decimal_places=2)
    amount_received = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    payment_date = models.DateField(null=True, blank=True)
    total_deductions = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    amount_refunded = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    refund_status = models.CharField(
        max_length=24,
        choices=DepositRefundStatus.choices,
        default=DepositRefundStatus.NOT_REFUNDED,
        db_index=True,
    )
    refund_date = models.DateField(null=True, blank=True)
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )

    class Meta:
        db_table = "rentals_security_deposit"
        ordering = ["-created_at"]

    @property
    def deposit_balance(self) -> Decimal:
        bal = (
            (self.amount_received or Decimal("0.00"))
            - (self.total_deductions or Decimal("0.00"))
            - (self.amount_refunded or Decimal("0.00"))
        )
        return bal if bal > Decimal("0.00") else Decimal("0.00")

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-DEP")
        super().save(*args, **kwargs)


class SecurityDepositTransaction(models.Model):
    deposit = models.ForeignKey(
        SecurityDeposit, on_delete=models.CASCADE, related_name="transactions"
    )
    transaction_type = models.CharField(
        max_length=20, choices=DepositTransactionType.choices, db_index=True
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    transaction_date = models.DateField()
    reason = models.TextField(blank=True, default="")
    reference_no = models.CharField(max_length=100, blank=True, default="")
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "rentals_deposit_transaction"
        ordering = ["-created_at"]


# ---------------------------------------------------------------------------
# 9. Lease Renewal Management
# ---------------------------------------------------------------------------


class LeaseRenewalRequest(TimeStampedModel):
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.CASCADE, related_name="renewal_requests"
    )
    proposed_start_date = models.DateField()
    proposed_end_date = models.DateField()
    proposed_monthly_rent = models.DecimalField(max_digits=12, decimal_places=2)
    proposed_security_deposit = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    status = models.CharField(
        max_length=20, choices=RenewalStatus.choices, default=RenewalStatus.REQUESTED, db_index=True
    )
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="requested_lease_renewals",
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_lease_renewals",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    resulting_agreement = models.OneToOneField(
        RentalAgreement,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="renewed_from_request",
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "rentals_lease_renewal"
        ordering = ["-created_at"]


# ---------------------------------------------------------------------------
# 10. Rental Maintenance Management
# ---------------------------------------------------------------------------


class RentalMaintenanceRequest(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.CASCADE, related_name="maintenance_requests"
    )
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.SET_NULL, null=True, blank=True, related_name="maintenance_requests"
    )
    tenant = models.ForeignKey(
        TenantProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="maintenance_requests"
    )
    landlord = models.ForeignKey(
        LandlordProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="maintenance_requests"
    )
    issue_category = models.CharField(max_length=80)
    description = models.TextField()
    priority = models.CharField(max_length=20, default="medium", db_index=True)
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_rental_maintenance",
    )
    assigned_vendor = models.CharField(max_length=200, blank=True, default="")
    request_date = models.DateField(auto_now_add=True)
    scheduled_date = models.DateField(null=True, blank=True)
    completed_date = models.DateField(null=True, blank=True)
    work_details = models.TextField(blank=True, default="")
    supporting_document = models.FileField(
        upload_to="rentals/maintenance/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    maintenance_cost = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    payment_status = models.CharField(
        max_length=20,
        choices=ExpensePaymentStatus.choices,
        default=ExpensePaymentStatus.PENDING,
        db_index=True,
    )
    status = models.CharField(
        max_length=24,
        choices=RentalMaintenanceStatus.choices,
        default=RentalMaintenanceStatus.SUBMITTED,
        db_index=True,
    )
    linked_asset_maintenance = models.OneToOneField(
        AssetMaintenanceRecord,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="rental_maintenance_request",
    )
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )

    class Meta:
        db_table = "rentals_maintenance_request"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-RMN")
        if self.payment_status == ExpensePaymentStatus.PAID and self.finance_sync_status == FinanceSyncStatus.NOT_READY:
            self.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 11. Landlord Settlements & Rental Expenses
# ---------------------------------------------------------------------------


class LandlordSettlement(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    landlord = models.ForeignKey(
        LandlordProfile, on_delete=models.PROTECT, related_name="settlements"
    )
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.PROTECT, related_name="landlord_settlements"
    )
    settlement_period = models.CharField(max_length=7, db_index=True)  # YYYY-MM
    rent_collected = models.DecimalField(max_digits=12, decimal_places=2)
    management_fee_pct_applied = models.DecimalField(max_digits=5, decimal_places=2)
    management_fee_amount = models.DecimalField(max_digits=12, decimal_places=2)
    maintenance_deductions = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    other_deductions = models.DecimalField(
        max_digits=12, decimal_places=2, default=Decimal("0.00")
    )
    landlord_payable_amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(
        max_length=20,
        choices=SettlementStatus.choices,
        default=SettlementStatus.PENDING_PAYMENT,
        db_index=True,
    )
    settlement_date = models.DateField(null=True, blank=True)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    processed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "rentals_landlord_settlement"
        ordering = ["-settlement_period", "-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["agreement", "settlement_period"],
                name="uq_landlord_settlement_agreement_period",
            )
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-STL")
        super().save(*args, **kwargs)


class RentalExpense(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.CASCADE, related_name="rental_expenses"
    )
    agreement = models.ForeignKey(
        RentalAgreement, on_delete=models.SET_NULL, null=True, blank=True, related_name="rental_expenses"
    )
    expense_category = models.CharField(
        max_length=32, choices=RentalExpenseCategory.choices, default=RentalExpenseCategory.OTHER
    )
    description = models.TextField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    expense_date = models.DateField(db_index=True)
    payment_status = models.CharField(
        max_length=20,
        choices=ExpensePaymentStatus.choices,
        default=ExpensePaymentStatus.PENDING,
        db_index=True,
    )
    vendor_name = models.CharField(max_length=200, blank=True, default="")
    supporting_document = models.FileField(
        upload_to="rentals/expenses/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True
    )
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY
    )

    class Meta:
        db_table = "rentals_expense"
        ordering = ["-expense_date", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-REX")
        if self.payment_status == ExpensePaymentStatus.PAID and self.finance_sync_status == FinanceSyncStatus.NOT_READY:
            self.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
        super().save(*args, **kwargs)
