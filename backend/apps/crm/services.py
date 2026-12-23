from datetime import datetime

from django.db import transaction
from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User, UserCategory
from apps.crm.models import (
    CRMEnquiry,
    CRMEnquirySource,
    CRMEnquiryStatus,
    CRMEnquiryStatusHistory,
    CRMSiteVisit,
    CustomerInteraction,
    CustomerProfile,
    InteractionType,
    Lead,
    LeadCategory,
    LeadSource,
    LeadStatus,
    PipelineStage,
    PipelineStageHistory,
    SalesPipelineOpportunity,
)
from apps.marketplace.models import ListingPurpose, PropertyEnquiry, PropertyVisitRequest


PURPOSE_TO_LEAD_CATEGORY = {
    ListingPurpose.SALE: LeadCategory.BUY,
    ListingPurpose.RENT: LeadCategory.RENT,
    ListingPurpose.LEASE: LeadCategory.LEASE,
}


def get_or_create_customer_profile(
    *,
    user: User | None = None,
    full_name: str = "",
    email: str = "",
    phone: str = "",
) -> CustomerProfile:
    """
    Finds an existing CustomerProfile by linked user or email (case-insensitive)
    before creating a new one, preventing duplicate CRM customer records.
    """
    if user is not None:
        existing = CustomerProfile.objects.filter(user=user).first()
        if existing:
            return existing

    normalized_email = (email or (user.email if user else "")).strip().lower()
    if normalized_email:
        existing = CustomerProfile.objects.filter(email__iexact=normalized_email).first()
        if existing:
            if user is not None and existing.user_id is None:
                existing.user = user
                existing.save(update_fields=["user", "updated_at"])
            return existing

    return CustomerProfile.objects.create(
        user=user,
        full_name=full_name or (user.full_name if user else normalized_email),
        email=normalized_email,
        phone=phone or (user.phone if user else ""),
        classifications=list(user.customer_classifications) if user else ["buyer"],
    )


@transaction.atomic
def sync_enquiry_to_crm_lead(enquiry: PropertyEnquiry) -> Lead:
    """
    Idempotently converts a Division 01 PropertyEnquiry into a Division 03 CRM Lead,
    linking customer, property, source reference, and assigned employee/agent.
    """
    existing = Lead.objects.filter(source_enquiry=enquiry).first()
    if existing:
        return existing

    customer = get_or_create_customer_profile(
        user=enquiry.customer,
        full_name=enquiry.enquirer_name,
        email=enquiry.enquirer_email,
        phone=enquiry.enquirer_phone,
    )

    assigned_user = enquiry.assigned_to or enquiry.listing.assigned_agent
    assigned_employee = None
    assigned_agent = None
    if assigned_user:
        if assigned_user.user_category == UserCategory.INDEPENDENT_AGENT:
            assigned_agent = assigned_user
        elif assigned_user.is_company_staff:
            assigned_employee = assigned_user

    lead = Lead.objects.create(
        customer=customer,
        related_listing=enquiry.listing,
        source_enquiry=enquiry,
        lead_source=LeadSource.PROPERTY_MARKETPLACE,
        lead_category=PURPOSE_TO_LEAD_CATEGORY.get(
            enquiry.listing.listing_purpose, LeadCategory.BUY
        ),
        assigned_employee=assigned_employee,
        assigned_agent=assigned_agent,
        status=LeadStatus.NEW,
        expected_budget=enquiry.listing.price,
        requirements=enquiry.message,
        follow_up_date=enquiry.follow_up_date,
        notes=f"Auto-created from marketplace enquiry {enquiry.reference_number}.",
    )

    CustomerInteraction.objects.create(
        customer=customer,
        lead=lead,
        interaction_type=InteractionType.ENQUIRY,
        subject=f"Property Enquiry: {enquiry.listing.title}",
        details=enquiry.message,
        performed_by=enquiry.customer,
    )
    return lead


@transaction.atomic
def sync_visit_request_to_crm(visit_request: PropertyVisitRequest) -> CRMSiteVisit:
    """
    Creates or updates a Division 03 CRMSiteVisit linked 1:1 with a Division 01
    PropertyVisitRequest, preventing duplicate site visit records on updates.
    """
    customer = get_or_create_customer_profile(
        user=visit_request.customer,
        full_name=visit_request.visitor_name,
        email=visit_request.visitor_email,
        phone=visit_request.visitor_phone,
    )

    linked_lead = (
        Lead.objects.filter(customer=customer, related_listing=visit_request.listing)
        .order_by("-created_at")
        .first()
    )

    naive_dt = datetime.combine(visit_request.preferred_date, visit_request.preferred_time)
    scheduled_at = timezone.make_aware(naive_dt, timezone.get_current_timezone())

    site_visit, created = CRMSiteVisit.objects.update_or_create(
        source_visit_request=visit_request,
        defaults={
            "customer": customer,
            "lead": linked_lead,
            "related_listing": visit_request.listing,
            "assigned_to": visit_request.assigned_to or visit_request.listing.assigned_agent,
            "scheduled_at": scheduled_at,
            "status": visit_request.status,
            "remarks": visit_request.notes,
        },
    )

    if created:
        CustomerInteraction.objects.create(
            customer=customer,
            lead=linked_lead,
            interaction_type=InteractionType.SITE_VISIT,
            subject=f"Site Visit Requested: {visit_request.listing.title}",
            details=visit_request.notes or f"Scheduled for {visit_request.preferred_date} {visit_request.preferred_time}.",
            performed_by=visit_request.customer,
        )
    return site_visit


@transaction.atomic
def update_pipeline_stage(
    *,
    opportunity: SalesPipelineOpportunity,
    new_stage: str,
    actor: User | None = None,
    notes: str = "",
) -> PipelineStageHistory:
    previous_stage = opportunity.stage
    opportunity.stage = new_stage
    opportunity.save(update_fields=["stage", "updated_at"])

    if new_stage == PipelineStage.CLOSED_WON and opportunity.lead.status != LeadStatus.CONVERTED:
        opportunity.lead.status = LeadStatus.CONVERTED
        opportunity.lead.save(update_fields=["status", "updated_at"])
    elif new_stage == PipelineStage.CLOSED_LOST and opportunity.lead.status != LeadStatus.LOST:
        opportunity.lead.status = LeadStatus.LOST
        opportunity.lead.save(update_fields=["status", "updated_at"])

    return PipelineStageHistory.objects.create(
        opportunity=opportunity,
        previous_stage=previous_stage,
        new_stage=new_stage,
        changed_by=actor,
        notes=notes,
    )


# ---------------------------------------------------------------------------
# Simplified Division 03: Enquiry Review -> Approval -> Customer Management
# ---------------------------------------------------------------------------


def find_matching_customer(*, email: str = "", mobile_number: str = "") -> CustomerProfile | None:
    """Finds an existing CustomerProfile by normalized email or mobile number to prevent duplicates."""
    clean_email = (email or "").strip().lower()
    clean_phone = (mobile_number or "").strip()
    if clean_email:
        match = CustomerProfile.objects.filter(email__iexact=clean_email).first()
        if match:
            return match
    if clean_phone:
        match = CustomerProfile.objects.filter(phone=clean_phone).first()
        if match:
            return match
    return None


@transaction.atomic
def move_enquiry_under_review(
    *,
    enquiry: CRMEnquiry,
    actor: User,
    remarks: str = "",
) -> CRMEnquiry:
    if enquiry.status == CRMEnquiryStatus.APPROVED:
        raise ValidationError("Approved enquiries cannot be moved back to Under Review.")
    prev = enquiry.status
    enquiry.status = CRMEnquiryStatus.UNDER_REVIEW
    enquiry.reviewed_by = actor
    enquiry.reviewed_at = timezone.now()
    if remarks.strip():
        enquiry.internal_remarks = f"{enquiry.internal_remarks}\n{remarks.strip()}".strip()
    enquiry.save()
    CRMEnquiryStatusHistory.objects.create(
        enquiry=enquiry,
        previous_status=prev,
        new_status=enquiry.status,
        reason=remarks.strip() or "Moved to Under Review.",
        changed_by=actor,
    )
    return enquiry


@transaction.atomic
def approve_enquiry(
    *,
    enquiry: CRMEnquiry,
    actor: User,
    remarks: str = "",
) -> tuple[CRMEnquiry, CustomerProfile, bool]:
    """
    Atomically approves an enquiry and creates or links a CustomerProfile.
    Prevents duplicate customers using email and mobile number matching.
    Returns (enquiry, customer, customer_created).
    """
    enquiry = CRMEnquiry.objects.select_for_update().get(pk=enquiry.pk)
    if enquiry.status == CRMEnquiryStatus.APPROVED and enquiry.customer_id:
        return enquiry, enquiry.customer, False
    if enquiry.status == CRMEnquiryStatus.REJECTED:
        raise ValidationError("Rejected enquiries cannot be approved directly. Update status first if reconsidered.")

    existing_customer = find_matching_customer(
        email=enquiry.email,
        mobile_number=enquiry.mobile_number,
    )
    customer_created = False
    if existing_customer:
        customer = existing_customer
        if enquiry.address and not customer.address:
            customer.address = enquiry.address
            customer.save(update_fields=["address", "updated_at"])
    else:
        classification = "tenant" if enquiry.property_purpose == "renting" else "buyer"
        customer = CustomerProfile.objects.create(
            full_name=enquiry.customer_name.strip(),
            email=(enquiry.email or f"{enquiry.reference_number.lower()}@customer.local").strip().lower(),
            phone=enquiry.mobile_number.strip(),
            address=enquiry.address.strip(),
            classifications=[classification],
            communication_preferences={"preferred_contact_method": enquiry.preferred_contact_method},
            assigned_employee=enquiry.assigned_employee or actor,
            notes=f"Created from approved enquiry {enquiry.reference_number}.",
        )
        customer_created = True

    prev = enquiry.status
    enquiry.status = CRMEnquiryStatus.APPROVED
    enquiry.customer = customer
    enquiry.reviewed_by = actor
    enquiry.reviewed_at = timezone.now()
    enquiry.rejection_reason = ""
    if remarks.strip():
        enquiry.internal_remarks = f"{enquiry.internal_remarks}\n{remarks.strip()}".strip()
    enquiry.save()

    CRMEnquiryStatusHistory.objects.create(
        enquiry=enquiry,
        previous_status=prev,
        new_status=CRMEnquiryStatus.APPROVED,
        reason=(
            remarks.strip()
            or (
                f"Approved and created customer {customer.customer_code}."
                if customer_created
                else f"Approved and linked to existing customer {customer.customer_code}."
            )
        ),
        changed_by=actor,
    )
    return enquiry, customer, customer_created


@transaction.atomic
def reject_enquiry(
    *,
    enquiry: CRMEnquiry,
    actor: User,
    reason: str,
) -> CRMEnquiry:
    """
    Rejects an enquiry with a mandatory reason. NEVER creates a CustomerProfile.
    """
    clean_reason = (reason or "").strip()
    if not clean_reason:
        raise ValidationError({"reason": "A rejection reason is required when rejecting an enquiry."})
    if enquiry.status == CRMEnquiryStatus.APPROVED:
        raise ValidationError("Approved enquiries cannot be rejected.")

    prev = enquiry.status
    enquiry.status = CRMEnquiryStatus.REJECTED
    enquiry.rejection_reason = clean_reason
    enquiry.reviewed_by = actor
    enquiry.reviewed_at = timezone.now()
    enquiry.save()

    CRMEnquiryStatusHistory.objects.create(
        enquiry=enquiry,
        previous_status=prev,
        new_status=CRMEnquiryStatus.REJECTED,
        reason=clean_reason,
        changed_by=actor,
    )
    return enquiry
