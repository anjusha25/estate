from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.crm.services import sync_enquiry_to_crm_lead, sync_visit_request_to_crm
from apps.marketplace.models import (
    ActivityType,
    ApprovalStatus,
    ListingApprovalHistory,
    ListingStatus,
    PropertyActivityLog,
    PropertyEnquiry,
    PropertyListing,
    PropertyVisitRequest,
    VerificationStatus,
)


@transaction.atomic
def verify_listing(
    *,
    listing: PropertyListing,
    verification_status: str,
    actor: User,
    notes: str = "",
    checklist: dict | None = None,
) -> ListingApprovalHistory:
    """
    Records a property verification decision (pending_verification, verified,
    needs_correction, rejected) with verifier, timestamp, checklist, and notes.
    """
    if verification_status in (VerificationStatus.REJECTED, VerificationStatus.NEEDS_CORRECTION) and not notes.strip():
        raise ValidationError({"verification_notes": "Notes/reason are required when rejecting or requesting correction."})

    previous_status = f"{listing.verification_status}:{listing.approval_status}:{listing.listing_status}"
    listing.verification_status = verification_status
    listing.verified_by = actor
    listing.verified_at = timezone.now()
    listing.verification_notes = notes.strip()
    if checklist is not None:
        listing.verification_checklist = checklist

    if verification_status == VerificationStatus.REJECTED:
        listing.approval_status = ApprovalStatus.REJECTED
        listing.listing_status = ListingStatus.REJECTED
        listing.rejection_reason = notes.strip()
    elif verification_status == VerificationStatus.NEEDS_CORRECTION:
        listing.approval_status = ApprovalStatus.CORRECTION_REQUESTED
        listing.listing_status = ListingStatus.DRAFT
        listing.rejection_reason = notes.strip()

    listing.save()
    new_status = f"{listing.verification_status}:{listing.approval_status}:{listing.listing_status}"

    return ListingApprovalHistory.objects.create(
        listing=listing,
        previous_status=previous_status,
        new_status=new_status,
        action=f"verify:{verification_status}",
        reason=notes.strip(),
        performed_by=actor,
    )


@transaction.atomic
def review_listing(
    *,
    listing: PropertyListing,
    action: str,
    actor: User,
    reason: str = "",
) -> ListingApprovalHistory:
    """
    Executes listing moderation / publication transitions and records an immutable
    approval history entry.
    """
    previous_status = f"{listing.approval_status}:{listing.listing_status}"

    if action == "submit":
        listing.approval_status = ApprovalStatus.PENDING
        listing.listing_status = ListingStatus.PENDING_APPROVAL
        if listing.verification_status in (VerificationStatus.NEEDS_CORRECTION, VerificationStatus.REJECTED):
            listing.verification_status = VerificationStatus.PENDING_VERIFICATION
    elif action == "approve":
        if listing.verification_status != VerificationStatus.VERIFIED:
            # Ensure verification is completed before approval
            raise ValidationError(
                {"verification_status": "Property must be verified before it can be approved."}
            )
        listing.approval_status = ApprovalStatus.APPROVED
        listing.listing_status = ListingStatus.APPROVED
        listing.rejection_reason = ""
    elif action == "reject":
        if not reason.strip():
            raise ValidationError({"reason": "A rejection reason is required."})
        listing.approval_status = ApprovalStatus.REJECTED
        listing.listing_status = ListingStatus.REJECTED
        listing.rejection_reason = reason.strip()
    elif action == "request_correction":
        if not reason.strip():
            raise ValidationError({"reason": "Correction details are required."})
        listing.approval_status = ApprovalStatus.CORRECTION_REQUESTED
        listing.listing_status = ListingStatus.DRAFT
        listing.rejection_reason = reason.strip()
    elif action == "publish":
        if listing.approval_status != ApprovalStatus.APPROVED:
            raise ValidationError("Only approved listings can be published to the marketplace.")
        listing.listing_status = ListingStatus.PUBLISHED
        listing.published_at = listing.published_at or timezone.now()
    elif action == "unpublish":
        listing.listing_status = ListingStatus.UNPUBLISHED
    elif action in (
        ListingStatus.SOLD,
        ListingStatus.RENTED,
        ListingStatus.LEASED,
        ListingStatus.EXPIRED,
        ListingStatus.ARCHIVED,
    ):
        listing.listing_status = action
    else:
        raise ValidationError({"action": f"Unsupported listing action '{action}'."})

    listing.save()
    new_status = f"{listing.approval_status}:{listing.listing_status}"

    return ListingApprovalHistory.objects.create(
        listing=listing,
        previous_status=previous_status,
        new_status=new_status,
        action=action,
        reason=reason,
        performed_by=actor,
    )


@transaction.atomic
def create_property_enquiry(
    *,
    listing: PropertyListing,
    validated_data: dict,
    user: User | None = None,
) -> tuple[PropertyEnquiry, bool]:
    """
    Creates a Division 01 PropertyEnquiry (idempotent via `idempotency_key`) and
    automatically creates/links a Division 03 CRM Lead in the same atomic transaction.
    Returns (enquiry, created).
    """
    if not listing.is_publicly_visible:
        raise ValidationError("Enquiries can only be submitted for approved, published listings.")

    idem_key = validated_data.get("idempotency_key")
    if idem_key:
        existing = PropertyEnquiry.objects.filter(idempotency_key=idem_key).first()
        if existing:
            sync_enquiry_to_crm_lead(existing)
            return existing, False

    enquiry = PropertyEnquiry.objects.create(
        listing=listing,
        customer=user if (user and user.is_authenticated) else None,
        assigned_to=validated_data.pop("assigned_to", None) or listing.assigned_agent,
        **validated_data,
    )

    PropertyActivityLog.objects.create(
        listing=listing,
        activity_type=ActivityType.ENQUIRY,
        user=user if (user and user.is_authenticated) else None,
    )

    # Automatic Division 01 -> Division 03 CRM Lead creation
    sync_enquiry_to_crm_lead(enquiry)
    return enquiry, True


@transaction.atomic
def create_visit_request(
    *,
    listing: PropertyListing,
    validated_data: dict,
    user: User | None = None,
) -> tuple[PropertyVisitRequest, bool]:
    """
    Creates a Division 01 PropertyVisitRequest (idempotent via `idempotency_key`)
    and connects it 1:1 with a Division 03 CRMSiteVisit.
    """
    if not listing.is_publicly_visible:
        raise ValidationError("Visit requests can only be submitted for approved, published listings.")

    idem_key = validated_data.get("idempotency_key")
    if idem_key:
        existing = PropertyVisitRequest.objects.filter(idempotency_key=idem_key).first()
        if existing:
            sync_visit_request_to_crm(existing)
            return existing, False

    visit = PropertyVisitRequest.objects.create(
        listing=listing,
        customer=user if (user and user.is_authenticated) else None,
        assigned_to=validated_data.pop("assigned_to", None) or listing.assigned_agent,
        **validated_data,
    )

    PropertyActivityLog.objects.create(
        listing=listing,
        activity_type=ActivityType.VISIT_REQUEST,
        user=user if (user and user.is_authenticated) else None,
    )

    sync_visit_request_to_crm(visit)
    return visit, True


@transaction.atomic
def update_visit_request(visit: PropertyVisitRequest, validated_data: dict) -> PropertyVisitRequest:
    for attr, val in validated_data.items():
        setattr(visit, attr, val)
    visit.save()
    sync_visit_request_to_crm(visit)
    return visit


def record_property_view(
    *,
    listing: PropertyListing,
    user: User | None = None,
    client_ip: str = "",
) -> bool:
    """
    Records a property view while deduplicating repeated views from the same
    user or IP on the same calendar day.
    """
    today = timezone.now().date().isoformat()
    actor_key = f"u:{user.id}" if (user and user.is_authenticated) else f"ip:{client_ip or 'anon'}"
    dedup_key = f"{listing.id}:{actor_key}:{today}"

    if PropertyActivityLog.objects.filter(
        listing=listing, activity_type=ActivityType.VIEW, dedup_key=dedup_key
    ).exists():
        return False

    PropertyActivityLog.objects.create(
        listing=listing,
        activity_type=ActivityType.VIEW,
        user=user if (user and user.is_authenticated) else None,
        dedup_key=dedup_key,
    )
    return True
