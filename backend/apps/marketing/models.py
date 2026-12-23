"""
Division 09 — Marketing, Advertising & Service Marketplace.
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
from apps.crm.models import CustomerProfile, Lead
from apps.marketplace.models import PropertyListing

ZERO = Decimal("0.00")
USER = settings.AUTH_USER_MODEL


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class CampaignStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    SCHEDULED = "scheduled", "Scheduled"
    ACTIVE = "active", "Active"
    PAUSED = "paused", "Paused"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class ContentCategory(models.TextChoices):
    IMAGE = "image", "Image"
    VIDEO = "video", "Video"
    BANNER = "banner", "Banner"
    BROCHURE = "brochure", "Brochure"
    COPY = "copy", "Ad Copy"
    DOCUMENT = "document", "Document"


class ContentStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    REVIEW = "review", "Under Review"
    APPROVED = "approved", "Approved"
    PUBLISHED = "published", "Published"
    ARCHIVED = "archived", "Archived"


class MarketingExpenseStatus(models.TextChoices):
    PROPOSED = "proposed", "Proposed"
    APPROVED = "approved", "Approved"
    UNPAID = "unpaid", "Unpaid Bill"
    PAID = "paid", "Paid"
    CANCELLED = "cancelled", "Cancelled"


class ServiceRequestStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    QUOTED = "quoted", "Quoted"
    APPROVED = "approved", "Approved"
    IN_PROGRESS = "in_progress", "In Progress"
    COMPLETED = "completed", "Completed"
    CANCELLED = "cancelled", "Cancelled"


class CampaignType(models.TextChoices):
    CAMPAIGN = "campaign", "Campaign"
    ADVERTISEMENT = "advertisement", "Advertisement"


class CampaignCategory(models.TextChoices):
    PROPERTY_SALE = "property_sale", "Property Sale Campaign"
    PROPERTY_RENTAL = "property_rental", "Property Rental Campaign"
    GENERAL_COMPANY_AD = "general_company_ad", "General Company Advertisement"
    SOCIAL_MEDIA_AD = "social_media_ad", "Social Media Advertisement"
    DIGITAL_MARKETING = "digital_marketing", "Digital Marketing Campaign"
    PROPERTY_PROMOTION = "property_promotion", "Property Promotion"
    OTHER = "other", "Other"


class CampaignPaymentStatus(models.TextChoices):
    NOT_PAID = "not_paid", "Not Paid"
    PARTIALLY_PAID = "partially_paid", "Partially Paid"
    PAID = "paid", "Paid"


class MarketingCampaign(BaseDomainModel):
    campaign_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    name = models.CharField(max_length=200, db_index=True)
    campaign_type = models.CharField(
        max_length=20, choices=CampaignType.choices, default=CampaignType.CAMPAIGN, db_index=True
    )
    category = models.CharField(
        max_length=32, choices=CampaignCategory.choices, default=CampaignCategory.PROPERTY_PROMOTION, db_index=True
    )
    objective = models.CharField(max_length=255, blank=True, default="")
    description = models.TextField(blank=True, default="")
    channel = models.CharField(max_length=80, blank=True, default="social_media")
    target_audience = models.CharField(max_length=255, blank=True, default="")
    start_date = models.DateField(db_index=True)
    end_date = models.DateField(null=True, blank=True)
    planned_budget = models.DecimalField(
        max_digits=15, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    payable_amount = models.DecimalField(
        max_digits=15, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    paid_amount = models.DecimalField(
        max_digits=15, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    vendor_name = models.CharField(max_length=200, blank=True, default="")
    payment_status = models.CharField(
        max_length=20, choices=CampaignPaymentStatus.choices, default=CampaignPaymentStatus.NOT_PAID, db_index=True
    )
    payment_due_date = models.DateField(null=True, blank=True)
    remarks = models.TextField(blank=True, default="")
    ad_text = models.TextField(blank=True, default="")
    promo_image = models.FileField(
        upload_to="marketing/promos/%Y/%m/", null=True, blank=True
    )
    banner_image = models.FileField(
        upload_to="marketing/banners/%Y/%m/", null=True, blank=True
    )
    promo_video = models.FileField(
        upload_to="marketing/videos/%Y/%m/", null=True, blank=True
    )
    status = models.CharField(
        max_length=16, choices=CampaignStatus.choices, default=CampaignStatus.DRAFT, db_index=True
    )
    linked_listing = models.ForeignKey(
        PropertyListing, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_campaigns"
    )
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_marketing_campaigns"
    )

    class Meta:
        db_table = "marketing_campaign"
        ordering = ["-start_date", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_date__isnull=True) | Q(end_date__gte=F("start_date")),
                name="ck_mcamp_dates",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.campaign_code:
            self.campaign_code = _generate_ref("KST-CMP")
        super().save(*args, **kwargs)


class MarketingContent(TimeStampedModel):
    campaign = models.ForeignKey(MarketingCampaign, on_delete=models.CASCADE, related_name="contents")
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=20, choices=ContentCategory.choices, default=ContentCategory.BANNER)
    description = models.TextField(blank=True, default="")
    file = models.FileField(
        upload_to="marketing/content/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    version = models.PositiveIntegerField(default=1)
    status = models.CharField(
        max_length=16, choices=ContentStatus.choices, default=ContentStatus.DRAFT, db_index=True
    )
    uploaded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="uploaded_marketing_content"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_marketing_content"
    )
    approved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "marketing_creative_content"
        ordering = ["-created_at"]


class CampaignLead(TimeStampedModel):
    campaign = models.ForeignKey(MarketingCampaign, on_delete=models.CASCADE, related_name="campaign_leads")
    crm_lead = models.OneToOneField(
        Lead, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_campaign_lead"
    )
    customer = models.ForeignKey(
        CustomerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_leads"
    )
    listing = models.ForeignKey(
        PropertyListing, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_leads"
    )
    contact_name = models.CharField(max_length=200)
    contact_email = models.EmailField(db_index=True)
    contact_phone = models.CharField(max_length=30, blank=True, default="")
    source_channel = models.CharField(max_length=80, blank=True, default="")
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="captured_campaign_leads"
    )

    class Meta:
        db_table = "marketing_campaign_lead"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["campaign", "contact_email"], name="uq_mlead_campaign_email"),
        ]


class MarketingExpense(TimeStampedModel):
    expense_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    campaign = models.ForeignKey(MarketingCampaign, on_delete=models.PROTECT, related_name="expenses")
    vendor_name = models.CharField(max_length=200, blank=True, default="")
    description = models.CharField(max_length=300)
    amount = models.DecimalField(
        max_digits=15, decimal_places=2, validators=[MinValueValidator(Decimal("0.01"))]
    )
    expense_date = models.DateField(db_index=True)
    status = models.CharField(
        max_length=16, choices=MarketingExpenseStatus.choices, default=MarketingExpenseStatus.PROPOSED, db_index=True
    )
    paid_date = models.DateField(null=True, blank=True)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    supporting_document = models.FileField(
        upload_to="marketing/expenses/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    submitted_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="submitted_marketing_expenses"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_marketing_expenses"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    finance_sync_status = models.CharField(
        max_length=24, choices=FinanceSyncStatus.choices, default=FinanceSyncStatus.NOT_READY, db_index=True
    )
    finance_sync_key = models.CharField(max_length=80, unique=True, null=True, blank=True)

    class Meta:
        db_table = "marketing_budget_expense"
        ordering = ["-expense_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.expense_code:
            self.expense_code = _generate_ref("KST-MKE")
        super().save(*args, **kwargs)


class MarketingServiceProvider(BaseDomainModel):
    provider_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    name = models.CharField(max_length=200, db_index=True)
    service_category = models.CharField(max_length=80, db_index=True)
    contact_email = models.EmailField(blank=True, default="")
    contact_phone = models.CharField(max_length=30, blank=True, default="")
    description = models.TextField(blank=True, default="")
    pricing_proposal = models.TextField(blank=True, default="")
    document = models.FileField(
        upload_to="marketing/providers/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "marketing_service_provider"
        ordering = ["name"]

    def save(self, *args, **kwargs):
        if not self.provider_code:
            self.provider_code = _generate_ref("KST-MSP")
        super().save(*args, **kwargs)


class MarketingServiceRequest(TimeStampedModel):
    request_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    provider = models.ForeignKey(MarketingServiceProvider, on_delete=models.PROTECT, related_name="service_requests")
    campaign = models.ForeignKey(
        MarketingCampaign, on_delete=models.SET_NULL, null=True, blank=True, related_name="service_requests"
    )
    listing = models.ForeignKey(
        PropertyListing, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_service_requests"
    )
    description = models.TextField()
    quoted_amount = models.DecimalField(
        max_digits=15, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    status = models.CharField(
        max_length=20, choices=ServiceRequestStatus.choices, default=ServiceRequestStatus.REQUESTED, db_index=True
    )
    feedback_rating = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    feedback_notes = models.TextField(blank=True, default="")
    requested_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="marketing_service_requests"
    )

    class Meta:
        db_table = "marketing_service_request"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.request_code:
            self.request_code = _generate_ref("KST-MSR")
        super().save(*args, **kwargs)
