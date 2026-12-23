from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.assets.models import (
    AssetDocument,
    AssetOwnershipType,
    AssetStatus,
    AssetStatusHistory,
    FinanceSyncStatus,
    OwnershipTransferStatus,
    PropertyAcquisition,
    PropertyAsset,
    PropertyValuation,
)
from apps.marketplace.models import DocumentVerificationStatus


@transaction.atomic
def verify_and_complete_acquisition(
    *,
    acquisition: PropertyAcquisition,
    actor: User,
    notes: str = "",
) -> PropertyAsset:
    """
    Verifies and completes a property acquisition / ownership transfer.
    Only this explicit verified action creates or upgrades a PropertyAsset to
    `company_owned` — pending or unverified acquisitions never become verified assets.
    """
    if acquisition.transfer_status == OwnershipTransferStatus.VERIFIED_COMPLETED:
        raise ValidationError("This acquisition is already verified and completed.")
    if acquisition.transfer_status == OwnershipTransferStatus.CANCELLED:
        raise ValidationError("Cancelled acquisitions cannot be verified.")

    acquisition.transfer_status = OwnershipTransferStatus.VERIFIED_COMPLETED
    acquisition.verified_by = actor
    acquisition.verified_at = timezone.now()
    acquisition.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
    if notes:
        acquisition.notes = f"{acquisition.notes}\n{notes}".strip()

    if acquisition.asset:
        asset = acquisition.asset
        previous_status = asset.asset_status
        asset.ownership_type = AssetOwnershipType.COMPANY_OWNED
        asset.acquisition_date = acquisition.purchase_date
        asset.acquisition_cost = acquisition.purchase_amount
        asset.asset_status = AssetStatus.ACTIVE
        asset.save()
    else:
        previous_status = ""
        asset = PropertyAsset.objects.create(
            title=acquisition.property_title,
            category_group=acquisition.category_group,
            ownership_type=AssetOwnershipType.COMPANY_OWNED,
            location=acquisition.location,
            acquisition_date=acquisition.purchase_date,
            acquisition_cost=acquisition.purchase_amount,
            current_valuation=acquisition.purchase_amount,
            asset_status=AssetStatus.ACTIVE,
            managed_by=actor,
            notes=f"Created from verified acquisition {acquisition.reference_number}.",
        )
        acquisition.asset = asset

    acquisition.save()

    AssetStatusHistory.objects.create(
        asset=asset,
        previous_status=previous_status,
        new_status=asset.asset_status,
        reason=f"Verified acquisition {acquisition.reference_number} completed.",
        changed_by=actor,
    )
    return asset


@transaction.atomic
def record_asset_valuation(
    *,
    asset: PropertyAsset,
    validated_data: dict,
    actor: User,
) -> PropertyValuation:
    """
    Appends a new valuation record (preserving all historical valuations) and
    updates the asset's latest `current_valuation`.
    """
    valuation = PropertyValuation.objects.create(
        asset=asset,
        recorded_by=actor,
        **validated_data,
    )
    latest = asset.valuations.order_by("-valuation_date", "-created_at").first()
    if latest:
        asset.current_valuation = latest.valuation_amount
        asset.save(update_fields=["current_valuation", "updated_at"])
    return valuation


@transaction.atomic
def update_asset_status(
    *,
    asset: PropertyAsset,
    new_status: str,
    actor: User,
    reason: str = "",
) -> AssetStatusHistory:
    previous_status = asset.asset_status
    asset.asset_status = new_status
    asset.save(update_fields=["asset_status", "updated_at"])
    return AssetStatusHistory.objects.create(
        asset=asset,
        previous_status=previous_status,
        new_status=new_status,
        reason=reason,
        changed_by=actor,
    )


@transaction.atomic
def verify_asset_document(
    *,
    document: AssetDocument,
    new_status: str,
    actor: User,
) -> AssetDocument:
    if new_status not in (
        DocumentVerificationStatus.UNDER_REVIEW,
        DocumentVerificationStatus.VERIFIED,
        DocumentVerificationStatus.REJECTED,
    ):
        raise ValidationError({"verification_status": "Invalid verification transition."})
    document.verification_status = new_status
    document.verified_by = actor
    document.verified_at = timezone.now()
    document.save(update_fields=["verification_status", "verified_by", "verified_at", "updated_at"])
    return document
