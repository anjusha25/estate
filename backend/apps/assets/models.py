import uuid

from django.conf import settings
from django.db import models

from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.core.validators import validate_document_file
from apps.marketplace.models import (
    DocumentVerificationStatus,
    PropertyCategoryGroup,
    PropertyListing,
)


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class AssetOwnershipType(models.TextChoices):
    COMPANY_OWNED = "company_owned", "Company Owned"
    COMPANY_MANAGED = "company_managed", "Company Managed"
    COMPANY_ACQUIRED = "company_acquired", "Company Acquired"
    EXTERNAL_MANAGED = "external_managed", "Externally Owned (Company Managed)"


class AssetStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    UNDER_MAINTENANCE = "under_maintenance", "Under Maintenance"
    VACANT = "vacant", "Vacant"
    OCCUPIED = "occupied", "Occupied"
    UNDER_RENOVATION = "under_renovation", "Under Renovation"
    DISPOSED = "disposed", "Disposed"
    INACTIVE = "inactive", "Inactive"


class OwnershipTransferStatus(models.TextChoices):
    INITIATED = "initiated", "Initiated"
    UNDER_VERIFICATION = "under_verification", "Under Verification"
    VERIFIED_COMPLETED = "verified_completed", "Verified & Completed"
    CANCELLED = "cancelled", "Cancelled"


class ValuationType(models.TextChoices):
    MARKET = "market", "Market Valuation"
    INTERNAL = "internal", "Internal Assessment"
    BANK = "bank", "Bank / Lender Appraisal"
    TAX = "tax", "Tax Assessment"
    INSURANCE = "insurance", "Insurance Valuation"


class AssetDocumentType(models.TextChoices):
    OWNERSHIP_DEED = "ownership_deed", "Ownership Document"
    PURCHASE_AGREEMENT = "purchase_agreement", "Purchase Agreement"
    TAX_DOCUMENT = "tax_document", "Tax Document"
    APPROVAL_PERMIT = "approval_permit", "Approval / Permit"
    MAINTENANCE_RECORD = "maintenance_record", "Maintenance Record"
    VALUATION_REPORT = "valuation_report", "Valuation Report"
    OTHER = "other", "Other"


class ExpensePaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    PAID = "paid", "Paid"
    CANCELLED = "cancelled", "Cancelled"


class MaintenanceStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    SCHEDULED = "scheduled", "Scheduled"
    IN_PROGRESS = "in_progress", "In Progress"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class FinanceSyncStatus(models.TextChoices):
    NOT_READY = "not_ready", "Not Ready"
    READY_FOR_FINANCE = "ready_for_finance", "Ready for Division 07 Finance"
    SYNCED = "synced", "Synced"


class PropertyAsset(BaseDomainModel):
    """
    Division 02 master property asset record.
    Maintains an explicit distinction between company-owned, company-acquired,
    and company-managed properties (independent of Division 01 public listings).
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    title = models.CharField(max_length=255, db_index=True)
    category_group = models.CharField(
        max_length=32,
        choices=PropertyCategoryGroup.choices,
        db_index=True,
    )
    subtype = models.CharField(max_length=100, blank=True, default="")
    linked_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="linked_assets",
    )
    ownership_type = models.CharField(
        max_length=32,
        choices=AssetOwnershipType.choices,
        default=AssetOwnershipType.COMPANY_MANAGED,
        db_index=True,
    )
    location = models.CharField(max_length=255, db_index=True)
    address = models.TextField(blank=True, default="")
    city = models.CharField(max_length=120, blank=True, default="", db_index=True)
    district = models.CharField(max_length=120, blank=True, default="")
    state = models.CharField(max_length=120, blank=True, default="")
    area_sqft = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    acquisition_date = models.DateField(null=True, blank=True)
    acquisition_cost = models.DecimalField(
        max_digits=15, decimal_places=2, null=True, blank=True
    )
    current_valuation = models.DecimalField(
        max_digits=15, decimal_places=2, null=True, blank=True
    )
    asset_status = models.CharField(
        max_length=24,
        choices=AssetStatus.choices,
        default=AssetStatus.ACTIVE,
        db_index=True,
    )
    managed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="managed_assets",
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "assets_property_asset"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["ownership_type", "asset_status"]),
            models.Index(fields=["category_group", "city"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-AST")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.reference_number} — {self.title}"


class PropertyAcquisition(BaseDomainModel):
    """
    Tracks property acquisition and ownership transfer workflow.
    An acquisition does NOT create or mark a verified company-owned asset until
    explicitly verified and completed by an authorized administrator.
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    asset = models.ForeignKey(
        PropertyAsset,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="acquisitions",
    )
    property_title = models.CharField(max_length=255)
    category_group = models.CharField(
        max_length=32,
        choices=PropertyCategoryGroup.choices,
        default=PropertyCategoryGroup.RESIDENTIAL,
    )
    location = models.CharField(max_length=255)
    previous_owner_name = models.CharField(max_length=200)
    previous_owner_contact = models.CharField(max_length=120, blank=True, default="")
    current_owner_name = models.CharField(max_length=200, blank=True, default="")
    purchase_date = models.DateField()
    purchase_amount = models.DecimalField(max_digits=15, decimal_places=2)
    transaction_reference = models.CharField(max_length=100, blank=True, default="", db_index=True)
    transfer_status = models.CharField(
        max_length=24,
        choices=OwnershipTransferStatus.choices,
        default=OwnershipTransferStatus.INITIATED,
        db_index=True,
    )
    supporting_document = models.FileField(
        upload_to="assets/acquisitions/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_acquisitions",
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    finance_sync_status = models.CharField(
        max_length=24,
        choices=FinanceSyncStatus.choices,
        default=FinanceSyncStatus.NOT_READY,
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "assets_property_acquisition"
        ordering = ["-purchase_date", "-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-ACQ")
        super().save(*args, **kwargs)


class PropertyValuation(TimeStampedModel):
    asset = models.ForeignKey(
        PropertyAsset,
        on_delete=models.CASCADE,
        related_name="valuations",
    )
    valuation_amount = models.DecimalField(max_digits=15, decimal_places=2)
    valuation_date = models.DateField(db_index=True)
    valuation_type = models.CharField(
        max_length=24,
        choices=ValuationType.choices,
        default=ValuationType.MARKET,
    )
    valuation_source = models.CharField(max_length=200, blank=True, default="")
    remarks = models.TextField(blank=True, default="")
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_valuations",
    )

    class Meta:
        db_table = "assets_property_valuation"
        ordering = ["-valuation_date", "-created_at"]


class AssetDocument(TimeStampedModel):
    asset = models.ForeignKey(
        PropertyAsset,
        on_delete=models.CASCADE,
        related_name="documents",
    )
    document_type = models.CharField(
        max_length=32,
        choices=AssetDocumentType.choices,
        db_index=True,
    )
    title = models.CharField(max_length=255)
    reference_code = models.CharField(max_length=100, blank=True, default="")
    file = models.FileField(
        upload_to="assets/documents/%Y/%m/",
        validators=[validate_document_file],
    )
    verification_status = models.CharField(
        max_length=20,
        choices=DocumentVerificationStatus.choices,
        default=DocumentVerificationStatus.UPLOADED,
        db_index=True,
    )
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_asset_documents",
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_asset_documents",
    )
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "assets_document"
        ordering = ["-created_at"]


class AssetMaintenanceRecord(BaseDomainModel):
    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    asset = models.ForeignKey(
        PropertyAsset,
        on_delete=models.CASCADE,
        related_name="maintenance_records",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default="")
    vendor_name = models.CharField(max_length=200, blank=True, default="")
    vendor_contact = models.CharField(max_length=120, blank=True, default="")
    expense_category = models.CharField(max_length=80, default="general_maintenance")
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    payment_status = models.CharField(
        max_length=20,
        choices=ExpensePaymentStatus.choices,
        default=ExpensePaymentStatus.PENDING,
        db_index=True,
    )
    maintenance_status = models.CharField(
        max_length=20,
        choices=MaintenanceStatus.choices,
        default=MaintenanceStatus.REQUESTED,
        db_index=True,
    )
    assigned_staff = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_maintenance_records",
    )
    scheduled_date = models.DateField(null=True, blank=True)
    completed_date = models.DateField(null=True, blank=True)
    supporting_document = models.FileField(
        upload_to="assets/maintenance/%Y/%m/",
        validators=[validate_document_file],
        null=True,
        blank=True,
    )
    finance_sync_status = models.CharField(
        max_length=24,
        choices=FinanceSyncStatus.choices,
        default=FinanceSyncStatus.NOT_READY,
        db_index=True,
    )
    finance_reference = models.CharField(max_length=100, blank=True, default="")

    class Meta:
        db_table = "assets_maintenance_record"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["asset", "payment_status", "maintenance_status"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-MNT")
        if self.payment_status == ExpensePaymentStatus.PAID and self.finance_sync_status == FinanceSyncStatus.NOT_READY:
            self.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
        super().save(*args, **kwargs)


class AssetStatusHistory(models.Model):
    asset = models.ForeignKey(
        PropertyAsset,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    previous_status = models.CharField(max_length=24, blank=True, default="")
    new_status = models.CharField(max_length=24, choices=AssetStatus.choices)
    reason = models.TextField(blank=True, default="")
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="asset_status_changes",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "assets_status_history"
        ordering = ["-created_at"]
