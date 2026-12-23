import uuid

from django.conf import settings
from django.db import models

from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.marketplace.models import (
    PropertyEnquiry,
    PropertyListing,
    PropertyVisitRequest,
    VisitStatus,
)


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


class CustomerStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    INACTIVE = "inactive", "Inactive"
    VIP = "vip", "VIP"
    BLOCKED = "blocked", "Blocked"


class LeadSource(models.TextChoices):
    PROPERTY_MARKETPLACE = "property_marketplace", "Property Marketplace"
    WEBSITE = "website", "Website"
    DIRECT_ENQUIRY = "direct_enquiry", "Direct Enquiry"
    AGENT_BROKER = "agent_broker", "Agent / Broker"
    MARKETING_CAMPAIGN = "marketing_campaign", "Marketing Campaign"
    REFERRAL = "referral", "Referral"
    OTHER = "other", "Other"


class LeadCategory(models.TextChoices):
    BUY = "buy", "Buy"
    RENT = "rent", "Rent"
    LEASE = "lease", "Lease"
    SELL = "sell", "Sell"
    INVESTMENT = "investment", "Investment"


class LeadStatus(models.TextChoices):
    NEW = "new", "New"
    CONTACTED = "contacted", "Contacted"
    QUALIFIED = "qualified", "Qualified"
    NEGOTIATION = "negotiation", "Negotiation"
    CONVERTED = "converted", "Converted"
    LOST = "lost", "Lost"
    CLOSED = "closed", "Closed"


class LeadPriority(models.TextChoices):
    LOW = "low", "Low"
    MEDIUM = "medium", "Medium"
    HIGH = "high", "High"
    URGENT = "urgent", "Urgent"


class PipelineStage(models.TextChoices):
    PROSPECTING = "prospecting", "Prospecting"
    QUALIFICATION = "qualification", "Qualification"
    SITE_VISIT = "site_visit", "Site Visit"
    PROPOSAL = "proposal", "Proposal"
    NEGOTIATION = "negotiation", "Negotiation"
    CLOSED_WON = "closed_won", "Closed Won"
    CLOSED_LOST = "closed_lost", "Closed Lost"


class FollowUpType(models.TextChoices):
    CALL = "call", "Phone Call"
    EMAIL = "email", "Email"
    MEETING = "meeting", "Meeting"
    MESSAGE = "message", "Message / Chat"
    SITE_VISIT = "site_visit", "Site Visit"
    OTHER = "other", "Other"


class FollowUpStatus(models.TextChoices):
    SCHEDULED = "scheduled", "Scheduled"
    COMPLETED = "completed", "Completed"
    MISSED = "missed", "Missed"
    RESCHEDULED = "rescheduled", "Rescheduled"
    CANCELLED = "cancelled", "Cancelled"


class SaleRecordStatus(models.TextChoices):
    READY_FOR_BOOKING = "ready_for_booking", "Ready for Division 06 Booking"
    HANDED_OVER = "handed_over", "Handed Over to Transactions"
    CANCELLED = "cancelled", "Cancelled"


class InteractionType(models.TextChoices):
    CALL = "call", "Call"
    EMAIL = "email", "Email"
    MEETING = "meeting", "Meeting"
    NOTE = "note", "Note"
    FOLLOW_UP = "follow_up", "Follow-Up"
    ENQUIRY = "enquiry", "Enquiry"
    SITE_VISIT = "site_visit", "Site Visit"
    SALES_DISCUSSION = "sales_discussion", "Sales Discussion"


class CustomerProfile(BaseDomainModel):
    """
    Centralized CRM customer profile linked optionally 1:1 with accounts.User
    without duplicating authentication accounts.
    """

    customer_code = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_customer_profile",
    )
    full_name = models.CharField(max_length=200, db_index=True)
    email = models.EmailField(db_index=True)
    phone = models.CharField(max_length=30, blank=True, default="", db_index=True)
    address = models.TextField(blank=True, default="")
    classifications = models.JSONField(default=list, blank=True)
    communication_preferences = models.JSONField(default=dict, blank=True)
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_crm_customers",
    )
    status = models.CharField(
        max_length=20,
        choices=CustomerStatus.choices,
        default=CustomerStatus.ACTIVE,
        db_index=True,
    )
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "crm_customer_profile"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.customer_code:
            self.customer_code = _generate_ref("KST-CUS")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.customer_code} — {self.full_name}"


class Lead(BaseDomainModel):
    """
    Centralized CRM Lead model.
    Enforces 1:1 linkage with marketplace.PropertyEnquiry via `source_enquiry`
    so the same marketplace enquiry can never create duplicate CRM leads.
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="leads",
    )
    related_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_leads",
    )
    source_enquiry = models.OneToOneField(
        PropertyEnquiry,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_lead",
    )
    lead_source = models.CharField(
        max_length=32,
        choices=LeadSource.choices,
        default=LeadSource.DIRECT_ENQUIRY,
        db_index=True,
    )
    lead_category = models.CharField(
        max_length=24,
        choices=LeadCategory.choices,
        default=LeadCategory.BUY,
    )
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_crm_leads",
    )
    assigned_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="agent_crm_leads",
    )
    status = models.CharField(
        max_length=24,
        choices=LeadStatus.choices,
        default=LeadStatus.NEW,
        db_index=True,
    )
    priority = models.CharField(
        max_length=16,
        choices=LeadPriority.choices,
        default=LeadPriority.MEDIUM,
        db_index=True,
    )
    expected_budget = models.DecimalField(
        max_digits=15, decimal_places=2, null=True, blank=True
    )
    requirements = models.TextField(blank=True, default="")
    follow_up_date = models.DateField(null=True, blank=True, db_index=True)
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "crm_lead"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "priority"]),
            models.Index(fields=["assigned_employee", "status"]),
            models.Index(fields=["assigned_agent", "status"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-LED")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.reference_number} ({self.status})"


class SalesPipelineOpportunity(BaseDomainModel):
    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    lead = models.OneToOneField(
        Lead,
        on_delete=models.CASCADE,
        related_name="pipeline_opportunity",
    )
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="pipeline_opportunities",
    )
    related_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="pipeline_opportunities",
    )
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_opportunities",
    )
    stage = models.CharField(
        max_length=24,
        choices=PipelineStage.choices,
        default=PipelineStage.PROSPECTING,
        db_index=True,
    )
    expected_sale_value = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    expected_closing_date = models.DateField(null=True, blank=True)
    probability_pct = models.PositiveSmallIntegerField(default=20)
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "crm_sales_pipeline_opportunity"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-OPP")
        super().save(*args, **kwargs)


class PipelineStageHistory(models.Model):
    opportunity = models.ForeignKey(
        SalesPipelineOpportunity,
        on_delete=models.CASCADE,
        related_name="stage_history",
    )
    previous_stage = models.CharField(max_length=24, blank=True, default="")
    new_stage = models.CharField(max_length=24, choices=PipelineStage.choices)
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="pipeline_stage_changes",
    )
    notes = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "crm_pipeline_stage_history"
        ordering = ["-created_at"]


class FollowUp(TimeStampedModel):
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="follow_ups",
    )
    lead = models.ForeignKey(
        Lead,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="follow_ups",
    )
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_follow_ups",
    )
    follow_up_type = models.CharField(
        max_length=24,
        choices=FollowUpType.choices,
        default=FollowUpType.CALL,
    )
    scheduled_date = models.DateTimeField(db_index=True)
    status = models.CharField(
        max_length=20,
        choices=FollowUpStatus.choices,
        default=FollowUpStatus.SCHEDULED,
        db_index=True,
    )
    notes = models.TextField(blank=True, default="")
    outcome = models.TextField(blank=True, default="")

    class Meta:
        db_table = "crm_follow_up"
        ordering = ["scheduled_date"]


class CRMSiteVisit(TimeStampedModel):
    """
    CRM Site Visit linked 1:1 with marketplace.PropertyVisitRequest when originating
    from the public marketplace, preventing duplicate visit records on updates.
    """

    source_visit_request = models.OneToOneField(
        PropertyVisitRequest,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_site_visit",
    )
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="site_visits",
    )
    lead = models.ForeignKey(
        Lead,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="site_visits",
    )
    related_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.CASCADE,
        related_name="crm_site_visits",
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_crm_site_visits",
    )
    scheduled_at = models.DateTimeField(db_index=True)
    status = models.CharField(
        max_length=24,
        choices=VisitStatus.choices,
        default=VisitStatus.REQUESTED,
        db_index=True,
    )
    outcome = models.TextField(blank=True, default="")
    remarks = models.TextField(blank=True, default="")

    class Meta:
        db_table = "crm_site_visit"
        ordering = ["-scheduled_at"]


class SalesRecord(BaseDomainModel):
    """
    Converted sales opportunity prepared for Division 06 (Booking & Transactions).
    Formal booking, payment, and legal agreement records belong to Division 06.
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    opportunity = models.OneToOneField(
        SalesPipelineOpportunity,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_record",
    )
    lead = models.ForeignKey(
        Lead,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_records",
    )
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="sales_records",
    )
    related_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_records",
    )
    assigned_sales_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_records_employee",
    )
    assigned_agent = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sales_records_agent",
    )
    agreed_amount = models.DecimalField(max_digits=15, decimal_places=2)
    sale_status = models.CharField(
        max_length=32,
        choices=SaleRecordStatus.choices,
        default=SaleRecordStatus.READY_FOR_BOOKING,
        db_index=True,
    )
    expected_closing_date = models.DateField(null=True, blank=True)
    conversion_date = models.DateField(null=True, blank=True)
    transaction_reference = models.CharField(max_length=100, blank=True, default="")

    class Meta:
        db_table = "crm_sales_record"
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-SAL")
        super().save(*args, **kwargs)


class CustomerInteraction(models.Model):
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.CASCADE,
        related_name="interactions",
    )
    lead = models.ForeignKey(
        Lead,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="interactions",
    )
    interaction_type = models.CharField(
        max_length=24,
        choices=InteractionType.choices,
        db_index=True,
    )
    subject = models.CharField(max_length=200)
    details = models.TextField(blank=True, default="")
    performed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="logged_crm_interactions",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "crm_customer_interaction"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["customer", "interaction_type", "created_at"]),
        ]


# ---------------------------------------------------------------------------
# Simplified Division 03: Central Enquiry Management
# Workflow: Customer Enquiry -> Under Review -> Approved -> Customer Record
#           Sales Support Request -> Enquiry Management (source=sales_support)
# ---------------------------------------------------------------------------


class CRMEnquiryStatus(models.TextChoices):
    NEW = "new", "New"
    UNDER_REVIEW = "under_review", "Under Review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class CRMEnquirySource(models.TextChoices):
    WEBSITE = "website", "Website"
    PHONE = "phone", "Phone"
    WALK_IN = "walk_in", "Walk-in"
    EMAIL = "email", "Email"
    SALES_SUPPORT = "sales_support", "Sales Support"
    MARKETING_CAMPAIGN = "marketing_campaign", "Marketing Campaign"
    MARKETPLACE = "marketplace", "Property Marketplace"
    OTHER = "other", "Other"


class CRMEnquiryPurpose(models.TextChoices):
    BUYING = "buying", "Buying"
    RENTING = "renting", "Renting"


class PreferredContactMethod(models.TextChoices):
    PHONE = "phone", "Phone"
    EMAIL = "email", "Email"
    WHATSAPP = "whatsapp", "WhatsApp"
    IN_PERSON = "in_person", "In Person"


class CRMEnquiry(BaseDomainModel):
    """
    Central simplified Division 03 Enquiry model.
    Handles all incoming customer enquiries and Sales Support requests.
    When approved by an authorized employee, automatically creates or links
    a CustomerProfile inside the same atomic database transaction.
    """

    reference_number = models.CharField(
        max_length=40, unique=True, db_index=True, blank=True
    )
    # Customer contact snapshot
    customer_name = models.CharField(max_length=200, db_index=True)
    mobile_number = models.CharField(max_length=30, db_index=True)
    email = models.EmailField(blank=True, default="", db_index=True)
    address = models.TextField(blank=True, default="")
    preferred_contact_method = models.CharField(
        max_length=20,
        choices=PreferredContactMethod.choices,
        default=PreferredContactMethod.PHONE,
    )

    # Property interest (optional FK to Division 01 or manual entry)
    interested_listing = models.ForeignKey(
        PropertyListing,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_enquiries",
    )
    property_type = models.CharField(max_length=100, blank=True, default="")
    preferred_location = models.CharField(max_length=255, blank=True, default="")
    campaign_code = models.CharField(max_length=40, blank=True, default="", db_index=True)
    budget_inr = models.DecimalField(
        max_digits=15, decimal_places=2, null=True, blank=True
    )
    property_purpose = models.CharField(
        max_length=20,
        choices=CRMEnquiryPurpose.choices,
        default=CRMEnquiryPurpose.BUYING,
        db_index=True,
    )
    property_requirements = models.TextField(blank=True, default="")
    additional_description = models.TextField(blank=True, default="")

    # Enquiry metadata
    enquiry_date = models.DateField(null=True, blank=True, db_index=True)
    enquiry_source = models.CharField(
        max_length=32,
        choices=CRMEnquirySource.choices,
        default=CRMEnquirySource.WEBSITE,
        db_index=True,
    )
    external_reference = models.CharField(max_length=100, blank=True, default="")
    subject = models.CharField(max_length=255, blank=True, default="")
    description = models.TextField(blank=True, default="")
    assigned_employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_crm_enquiries",
    )
    internal_remarks = models.TextField(blank=True, default="")

    # Status & approval workflow
    status = models.CharField(
        max_length=20,
        choices=CRMEnquiryStatus.choices,
        default=CRMEnquiryStatus.NEW,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True, default="")
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_crm_enquiries",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    # Linked Customer (set automatically on approval — never on rejection)
    customer = models.ForeignKey(
        CustomerProfile,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="approved_enquiries",
    )

    class Meta:
        db_table = "crm_enquiry"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "enquiry_source"]),
            models.Index(fields=["mobile_number", "email"]),
        ]

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-ENQ")
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.reference_number} — {self.customer_name} ({self.status})"


class CRMEnquiryStatusHistory(models.Model):
    enquiry = models.ForeignKey(
        CRMEnquiry,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    previous_status = models.CharField(max_length=24, blank=True, default="")
    new_status = models.CharField(max_length=24, choices=CRMEnquiryStatus.choices)
    reason = models.TextField(blank=True, default="")
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="crm_enquiry_status_changes",
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "crm_enquiry_status_history"
        ordering = ["-created_at"]
