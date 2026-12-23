import uuid

from django.conf import settings
from django.db import models

from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.core.validators import validate_document_file, validate_image_file


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class PropertyCategoryGroup(models.TextChoices):
    RESIDENTIAL = "residential", "Residential"
    COMMERCIAL = "commercial", "Commercial"
    LAND_PLOTS = "land_plots", "Land and Plots"
    INDUSTRIAL = "industrial", "Industrial"
    AGRICULTURAL = "agricultural", "Agricultural"
    OTHER = "other", "Other"


class ListingPurpose(models.TextChoices):
    SALE = "sale", "Sale"
    RENT = "rent", "Rent"
    LEASE = "lease", "Lease"


class FurnishingStatus(models.TextChoices):
    UNFURNISHED = "unfurnished", "Unfurnished"
    SEMI_FURNISHED = "semi_furnished", "Semi-Furnished"
    FULLY_FURNISHED = "fully_furnished", "Fully Furnished"
    NOT_APPLICABLE = "not_applicable", "Not Applicable"


class ListingSource(models.TextChoices):
    COMPANY = "company", "Company"
    INDEPENDENT_AGENT = "independent_agent", "Independent Agent / Broker"
    PROPERTY_OWNER = "property_owner", "Property Owner"


class ListingStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PENDING_APPROVAL = "pending_approval", "Pending Approval"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    PUBLISHED = "published", "Published"
    UNPUBLISHED = "unpublished", "Unpublished"
    SOLD = "sold", "Sold"
    RENTED = "rented", "Rented"
    LEASED = "leased", "Leased"
    EXPIRED = "expired", "Expired"
    ARCHIVED = "archived", "Archived"


class ApprovalStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    CORRECTION_REQUESTED = "correction_requested", "Correction Requested"


class VerificationStatus(models.TextChoices):
    PENDING_VERIFICATION = "pending_verification", "Pending Verification"
    VERIFIED = "verified", "Verified"
    NEEDS_CORRECTION = "needs_correction", "Needs Correction"
    REJECTED = "rejected", "Rejected"


class DocumentVerificationStatus(models.TextChoices):
    UPLOADED = "uploaded", "Uploaded (Unverified)"
    UNDER_REVIEW = "under_review", "Under Review"
    VERIFIED = "verified", "Verified"
    REJECTED = "rejected", "Rejected"


class PromotionType(models.TextChoices):
    FEATURED = "featured", "Featured"
    PROMOTED = "promoted", "Promoted"


class PromotionStatus(models.TextChoices):
    SCHEDULED = "scheduled", "Scheduled"
    ACTIVE = "active", "Active"
    EXPIRED = "expired", "Expired"
    CANCELLED = "cancelled", "Cancelled"


class EnquiryStatus(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    IN_PROGRESS = "in_progress", "In Progress"
    QUALIFIED = "qualified", "Qualified"
    CONVERTED = "converted", "Converted"
    CLOSED = "closed", "Closed"
    CANCELLED = "cancelled", "Cancelled"


class VisitStatus(models.TextChoices):
    REQUESTED = "requested", "Requested"
    CONFIRMED = "confirmed", "Confirmed"
    COMPLETED = "completed", "Completed"
    RESCHEDULED = "rescheduled", "Rescheduled"
    CANCELLED = "cancelled", "Cancelled"


class ActivityType(models.TextChoices):
    VIEW = "view", "View"
    FAVOURITE = "favourite", "Favourite"
    ENQUIRY = "enquiry", "Enquiry"
    VISIT_REQUEST = "visit_request", "Visit Request"


class PropertyCategory(TimeStampedModel):
    """
    Property classification taxonomy supporting top-level categories
    (Residential, Commercial, Land & Plots, Industrial, Agricultural)
    and optional subcategories/subtypes.
    """

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True, db_index=True)
    category_group = models.CharField(
        max_length=32,
        choices=PropertyCategoryGroup.choices,
        db_index=True,
    )
    parent = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="subcategories",
    )
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        db_table = "marketplace_property_category"
        ordering = ["category_group", "name"]
        verbose_name_plural = "Property categories"

    def __str__(self) -> str:
        return f"{self.name} ({self.get_category_group_display()})"


class PropertyListing(BaseDomainModel):
    """
    Centralized Property Marketplace listing.
    Note: A listing does NOT automatically represent a company-owned asset;
    company asset ownership is managed separately in Division 02.
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    title = models.CharField(max_length=255, db_index=True)
    description = models.TextField()
    category = models.ForeignKey(
        PropertyCategory,
        on_delete=models.PROTECT,
        related_name="listings",
    )
    subtype = models.CharField(max_length=100, blank=True, default="", db_index=True)
    listing_purpose = models.CharField(
        max_length=20,
        choices=ListingPurpose.choices,
        db_index=True,
    )
    price = models.DecimalField(max_digits=15, decimal_places=2, db_index=True)
    is_negotiable = models.BooleanField(default=False)

    # Location & Geo coordinates
    location = models.CharField(max_length=255, db_index=True)
    address = models.TextField(blank=True, default="")
    city = models.CharField(max_length=120, db_index=True)
    district = models.CharField(max_length=120, blank=True, default="", db_index=True)
    state = models.CharField(max_length=120, blank=True, default="")
    postal_code = models.CharField(max_length=30, blank=True, default="")
    latitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )
    longitude = models.DecimalField(
        max_digits=9, decimal_places=6, null=True, blank=True
    )

    # Property dimensions & category-optional attributes
    land_area = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    built_up_area = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    area_unit = models.CharField(max_length=20, default="sqft")
    bedrooms = models.PositiveSmallIntegerField(null=True, blank=True, db_index=True)
    bathrooms = models.PositiveSmallIntegerField(null=True, blank=True)
    balconies = models.PositiveSmallIntegerField(null=True, blank=True)
    parking_details = models.CharField(max_length=120, blank=True, default="")
    furnishing_status = models.CharField(
        max_length=24,
        choices=FurnishingStatus.choices,
        default=FurnishingStatus.NOT_APPLICABLE,
        db_index=True,
    )
    amenities = models.JSONField(default=list, blank=True)
    specifications = models.JSONField(default=dict, blank=True)

    # Ownership & source metadata
    ownership_info = models.CharField(max_length=255, blank=True, default="")
    listing_source = models.CharField(
        max_length=32,
        choices=ListingSource.choices,
        default=ListingSource.COMPANY,
        db_index=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="created_listings",
    )
    assigned_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_listings",
    )

    # Status & moderation lifecycle
    verification_status = models.CharField(
        max_length=28,
        choices=VerificationStatus.choices,
        default=VerificationStatus.PENDING_VERIFICATION,
        db_index=True,
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_listings",
    )
    verified_at = models.DateTimeField(null=True, blank=True)
    verification_notes = models.TextField(blank=True, default="")
    verification_checklist = models.JSONField(default=dict, blank=True)

    # Lightweight agent attribution (preserved after Division 08 removal)
    agent_name = models.CharField(max_length=150, blank=True, default="")
    agent_contact = models.CharField(max_length=120, blank=True, default="")
    agent_reference = models.CharField(max_length=80, blank=True, default="")

    listing_status = models.CharField(
        max_length=24,
        choices=ListingStatus.choices,
        default=ListingStatus.DRAFT,
        db_index=True,
    )
    approval_status = models.CharField(
        max_length=24,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True, default="")
    is_featured = models.BooleanField(default=False, db_index=True)
    published_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        db_table = "marketplace_property_listing"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["listing_status", "approval_status", "listing_purpose"]),
            models.Index(fields=["city", "district", "price"]),
            models.Index(fields=["latitude", "longitude"]),
        ]

    @property
    def is_publicly_visible(self) -> bool:
        return (
            not self.is_deleted
            and self.verification_status == VerificationStatus.VERIFIED
            and self.approval_status == ApprovalStatus.APPROVED
            and self.listing_status == ListingStatus.PUBLISHED
        )

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-PROP")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.reference_number} — {self.title}"


class PropertyImage(TimeStampedModel):
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="images",
    )
    image = models.ImageField(
        upload_to="marketplace/properties/images/%Y/%m/",
        validators=[validate_image_file],
    )
    caption = models.CharField(max_length=255, blank=True, default="")
    sort_order = models.PositiveSmallIntegerField(default=0)
    is_primary = models.BooleanField(default=False, db_index=True)
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="uploaded_property_images",
    )

    class Meta:
        db_table = "marketplace_property_image"
        ordering = ["-is_primary", "sort_order", "created_at"]


class PropertyDocument(TimeStampedModel):
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="documents",
    )
    document_type = models.CharField(max_length=80, db_index=True)
    title = models.CharField(max_length=255)
    file = models.FileField(
        upload_to="marketplace/properties/documents/%Y/%m/",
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
        related_name="uploaded_property_documents",
    )
    verified_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="verified_property_documents",
    )

    class Meta:
        db_table = "marketplace_property_document"
        ordering = ["-created_at"]


class ListingApprovalHistory(models.Model):
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="approval_history",
    )
    previous_status = models.CharField(max_length=120, blank=True, default="")
    new_status = models.CharField(max_length=120)
    action = models.CharField(max_length=40)
    reason = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="listing_approval_actions",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "marketplace_listing_approval_history"
        ordering = ["-created_at"]


class FeaturedListingPromotion(TimeStampedModel):
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="promotions",
    )
    promotion_type = models.CharField(
        max_length=20,
        choices=PromotionType.choices,
        default=PromotionType.FEATURED,
    )
    start_date = models.DateField()
    end_date = models.DateField()
    status = models.CharField(
        max_length=20,
        choices=PromotionStatus.choices,
        default=PromotionStatus.ACTIVE,
        db_index=True,
    )
    display_priority = models.PositiveSmallIntegerField(default=10, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_promotions",
    )

    class Meta:
        db_table = "marketplace_featured_promotion"
        ordering = ["display_priority", "-created_at"]


class PropertyEnquiry(TimeStampedModel):
    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="enquiries",
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="property_enquiries",
    )
    enquirer_name = models.CharField(max_length=150)
    enquirer_email = models.EmailField()
    enquirer_phone = models.CharField(max_length=30, blank=True, default="")
    message = models.TextField()
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_property_enquiries",
    )
    source = models.CharField(max_length=40, default="property_marketplace")
    status = models.CharField(
        max_length=24,
        choices=EnquiryStatus.choices,
        default=EnquiryStatus.NEW,
        db_index=True,
    )
    follow_up_date = models.DateField(null=True, blank=True)
    idempotency_key = models.CharField(
        max_length=100, null=True, blank=True, unique=True
    )

    class Meta:
        db_table = "marketplace_property_enquiry"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["listing", "status"]),
            models.Index(fields=["enquirer_email", "listing"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-ENQ")
        super().save(*args, **kwargs)


class PropertyVisitRequest(TimeStampedModel):
    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="visit_requests",
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="property_visit_requests",
    )
    visitor_name = models.CharField(max_length=150)
    visitor_email = models.EmailField()
    visitor_phone = models.CharField(max_length=30, blank=True, default="")
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_visit_requests",
    )
    preferred_date = models.DateField(db_index=True)
    preferred_time = models.TimeField()
    status = models.CharField(
        max_length=24,
        choices=VisitStatus.choices,
        default=VisitStatus.REQUESTED,
        db_index=True,
    )
    notes = models.TextField(blank=True, default="")
    idempotency_key = models.CharField(
        max_length=100, null=True, blank=True, unique=True
    )

    class Meta:
        db_table = "marketplace_property_visit_request"
        ordering = ["-preferred_date", "-created_at"]
        indexes = [
            models.Index(fields=["listing", "preferred_date", "status"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-VIS")
        super().save(*args, **kwargs)


class PropertyFavourite(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="favourite_listings",
    )
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="favourited_by",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "marketplace_property_favourite"
        constraints = [
            models.UniqueConstraint(
                fields=["user", "listing"],
                name="uq_user_favourite_listing",
            )
        ]


class PropertyActivityLog(models.Model):
    listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="activity_logs",
    )
    activity_type = models.CharField(
        max_length=24,
        choices=ActivityType.choices,
        db_index=True,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="property_activities",
    )
    dedup_key = models.CharField(max_length=120, blank=True, default="", db_index=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "marketplace_property_activity_log"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["listing", "activity_type", "created_at"]),
        ]
