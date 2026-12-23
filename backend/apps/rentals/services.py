from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.accounts.models import User
from apps.assets.models import (
    AssetMaintenanceRecord,
    AssetStatus,
    AssetStatusHistory,
    ExpensePaymentStatus,
    FinanceSyncStatus,
)
from apps.marketplace.models import ListingStatus
from apps.rentals.models import (
    AgreementStatus,
    ApplicationStatus,
    ChargeStatus,
    DepositRefundStatus,
    DepositTransactionType,
    LandlordSettlement,
    LeaseRenewalRequest,
    RenewalStatus,
    RentCharge,
    RentPayment,
    RentPaymentStatus,
    RentReceipt,
    RentSchedule,
    RentalAgreement,
    RentalAgreementHistory,
    RentalApplication,
    RentalMaintenanceRequest,
    RentalPropertyStatus,
    SecurityDeposit,
    SecurityDepositTransaction,
    SettlementStatus,
    TenantStatus,
)


def _quantize(val: Decimal) -> Decimal:
    return val.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


@transaction.atomic
def review_rental_application(
    *,
    application: RentalApplication,
    new_status: str,
    actor: User,
    rejection_reason: str = "",
) -> RentalApplication:
    if new_status == ApplicationStatus.REJECTED and not rejection_reason.strip():
        raise ValidationError({"rejection_reason": "A rejection reason is required."})

    application.status = new_status
    application.rejection_reason = rejection_reason.strip()
    application.reviewed_by = actor
    application.reviewed_at = timezone.now()
    application.save()

    if new_status == ApplicationStatus.APPROVED:
        application.tenant.status = TenantStatus.APPROVED
        application.tenant.save(update_fields=["status", "updated_at"])
    elif new_status == ApplicationStatus.REJECTED:
        application.tenant.status = TenantStatus.REJECTED
        application.tenant.save(update_fields=["status", "updated_at"])

    # Note: approving an application NEVER auto-creates an active lease!
    return application


@transaction.atomic
def transition_rental_agreement(
    *,
    agreement: RentalAgreement,
    action: str,
    actor: User,
    reason: str = "",
) -> RentalAgreementHistory:
    previous_status = agreement.status

    if action == "submit":
        agreement.status = AgreementStatus.PENDING_APPROVAL
    elif action == "approve":
        agreement.status = AgreementStatus.APPROVED
        agreement.approved_by = actor
        agreement.approved_at = timezone.now()
    elif action == "activate":
        if agreement.status != AgreementStatus.APPROVED:
            raise ValidationError("Agreement must be approved before it can be activated.")
        agreement.status = AgreementStatus.ACTIVE
        prop = agreement.rental_property
        prop.rental_status = RentalPropertyStatus.OCCUPIED
        prop.save(update_fields=["rental_status", "updated_at"])

        agreement.tenant.status = TenantStatus.ACTIVE
        agreement.tenant.save(update_fields=["status", "updated_at"])

        # Cross-division: update Division 01 marketplace listing availability (without exposing private tenant data)
        if prop.listing:
            prop.listing.listing_status = ListingStatus.RENTED
            prop.listing.save(update_fields=["listing_status", "updated_at"])

        # Cross-division: update Division 02 asset occupancy (without altering ownership_type!)
        if prop.asset:
            old_asset_status = prop.asset.asset_status
            prop.asset.asset_status = AssetStatus.OCCUPIED
            prop.asset.save(update_fields=["asset_status", "updated_at"])
            AssetStatusHistory.objects.create(
                asset=prop.asset,
                previous_status=old_asset_status,
                new_status=AssetStatus.OCCUPIED,
                reason=f"Occupied under rental agreement {agreement.reference_number}.",
                changed_by=actor,
            )

        # Ensure SecurityDeposit record exists if security_deposit > 0
        if agreement.security_deposit > Decimal("0.00"):
            SecurityDeposit.objects.get_or_create(
                agreement=agreement,
                defaults={
                    "tenant": agreement.tenant,
                    "rental_property": prop,
                    "deposit_amount": agreement.security_deposit,
                },
            )
    elif action in ("terminate", "cancel", "expire"):
        status_map = {
            "terminate": AgreementStatus.TERMINATED,
            "cancel": AgreementStatus.CANCELLED,
            "expire": AgreementStatus.EXPIRED,
        }
        agreement.status = status_map[action]
        prop = agreement.rental_property
        if prop.rental_status == RentalPropertyStatus.OCCUPIED:
            prop.rental_status = RentalPropertyStatus.AVAILABLE
            prop.save(update_fields=["rental_status", "updated_at"])
        if prop.asset and prop.asset.asset_status == AssetStatus.OCCUPIED:
            old_asset_status = prop.asset.asset_status
            prop.asset.asset_status = AssetStatus.VACANT
            prop.asset.save(update_fields=["asset_status", "updated_at"])
            AssetStatusHistory.objects.create(
                asset=prop.asset,
                previous_status=old_asset_status,
                new_status=AssetStatus.VACANT,
                reason=f"Agreement {agreement.reference_number} ended ({action}).",
                changed_by=actor,
            )
    else:
        raise ValidationError({"action": f"Unsupported agreement action '{action}'."})

    agreement.save()
    return RentalAgreementHistory.objects.create(
        agreement=agreement,
        previous_status=previous_status,
        new_status=agreement.status,
        action=action,
        reason=reason,
        performed_by=actor,
    )


@transaction.atomic
def generate_monthly_rent_schedule_and_charge(
    *,
    agreement: RentalAgreement,
    billing_period: str,
) -> tuple[RentSchedule, RentCharge, bool]:
    """
    Idempotently generates a monthly RentSchedule + RentCharge for `billing_period` (YYYY-MM).
    """
    if agreement.status != AgreementStatus.ACTIVE:
        raise ValidationError("Rent schedules can only be generated for active agreements.")

    try:
        year_str, month_str = billing_period.split("-")
        year, month = int(year_str), int(month_str)
        due_day = min(agreement.payment_due_day, 28)
        due_date = date(year, month, due_day)
    except Exception as exc:
        raise ValidationError({"billing_period": "Use YYYY-MM format (e.g., 2027-01)."}) from exc

    schedule, created = RentSchedule.objects.get_or_create(
        agreement=agreement,
        billing_period=billing_period,
        defaults={
            "due_date": due_date,
            "base_rent": agreement.monthly_rent,
            "late_fee": Decimal("0.00"),
        },
    )
    if not created and hasattr(schedule, "charge"):
        return schedule, schedule.charge, False

    charge = RentCharge.objects.create(
        agreement=agreement,
        schedule=schedule,
        tenant=agreement.tenant,
        rental_property=agreement.rental_property,
        billing_period=billing_period,
        due_date=due_date,
        amount_due=agreement.monthly_rent,
        late_fee=Decimal("0.00"),
        status=ChargeStatus.PENDING,
        finance_sync_key=f"div04:charge:{agreement.id}:{billing_period}",
    )
    return schedule, charge, True


@transaction.atomic
def record_rent_payment(
    *,
    charge: RentCharge,
    validated_data: dict,
    actor: User,
) -> tuple[RentPayment, bool]:
    """
    Records a rent payment or refund with strict financial rules:
    - Idempotent via `idempotency_key`.
    - `pending` and `failed` payments NEVER update `charge.amount_paid`.
    - `completed` payments update `charge.amount_paid`, recalculate `partially_paid`/`paid`,
      and generate a `RentReceipt`.
    - Refunds (`is_refund=True`) update `charge.amount_refunded` separately.
    """
    idem_key = validated_data.get("idempotency_key")
    if idem_key:
        existing = RentPayment.objects.filter(idempotency_key=idem_key).first()
        if existing:
            return existing, False

    payment_status = validated_data.get("status", RentPaymentStatus.COMPLETED)
    is_refund = validated_data.get("is_refund", False)
    amount = Decimal(str(validated_data["amount"]))
    if amount <= Decimal("0.00"):
        raise ValidationError({"amount": "Payment amount must be greater than zero."})

    payment = RentPayment.objects.create(
        charge=charge,
        agreement=charge.agreement,
        tenant=charge.tenant,
        recorded_by=actor,
        finance_sync_status=(
            FinanceSyncStatus.READY_FOR_FINANCE
            if payment_status == RentPaymentStatus.COMPLETED
            else FinanceSyncStatus.NOT_READY
        ),
        **validated_data,
    )

    # Recalculate charge totals from COMPLETED payments only
    completed_received = (
        charge.payments.filter(status=RentPaymentStatus.COMPLETED, is_refund=False).aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0.00")
    )
    completed_refunded = (
        charge.payments.filter(status=RentPaymentStatus.COMPLETED, is_refund=True).aggregate(
            total=Sum("amount")
        )["total"]
        or Decimal("0.00")
    )

    charge.amount_paid = completed_received
    charge.amount_refunded = completed_refunded

    if is_refund and payment_status == RentPaymentStatus.COMPLETED:
        if completed_refunded >= completed_received and completed_received > Decimal("0.00"):
            charge.status = ChargeStatus.REFUNDED
    elif payment_status == RentPaymentStatus.COMPLETED:
        if completed_received >= charge.total_payable:
            charge.status = ChargeStatus.PAID
            charge.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
        elif completed_received > Decimal("0.00"):
            charge.status = ChargeStatus.PARTIALLY_PAID
        RentReceipt.objects.create(
            payment=payment,
            charge=charge,
            tenant=charge.tenant,
            amount_received=amount,
            issued_by=actor,
        )
    elif payment_status == RentPaymentStatus.FAILED and completed_received == Decimal("0.00"):
        charge.status = ChargeStatus.FAILED

    charge.save()
    return payment, True


@transaction.atomic
def record_deposit_transaction(
    *,
    deposit: SecurityDeposit,
    transaction_type: str,
    amount: Decimal,
    transaction_date: date,
    actor: User,
    reason: str = "",
    reference_no: str = "",
) -> SecurityDepositTransaction:
    if amount <= Decimal("0.00"):
        raise ValidationError({"amount": "Transaction amount must be positive."})

    if transaction_type in (DepositTransactionType.DEDUCTION, DepositTransactionType.REFUND):
        if amount > deposit.deposit_balance:
            raise ValidationError(
                {"amount": f"Amount exceeds available security deposit balance ({deposit.deposit_balance})."}
            )
        if transaction_type == DepositTransactionType.DEDUCTION and not reason.strip():
            raise ValidationError({"reason": "A documented reason is required for deposit deductions."})

    tx = SecurityDepositTransaction.objects.create(
        deposit=deposit,
        transaction_type=transaction_type,
        amount=amount,
        transaction_date=transaction_date,
        reason=reason,
        reference_no=reference_no,
        recorded_by=actor,
    )

    if transaction_type == DepositTransactionType.RECEIPT:
        deposit.amount_received += amount
        deposit.payment_date = deposit.payment_date or transaction_date
        deposit.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
    elif transaction_type == DepositTransactionType.DEDUCTION:
        deposit.total_deductions += amount
    elif transaction_type == DepositTransactionType.REFUND:
        deposit.amount_refunded += amount
        deposit.refund_date = transaction_date
        if deposit.deposit_balance == Decimal("0.00"):
            deposit.refund_status = DepositRefundStatus.REFUNDED
        else:
            deposit.refund_status = DepositRefundStatus.PARTIALLY_REFUNDED

    deposit.save()
    return tx


@transaction.atomic
def approve_lease_renewal(
    *,
    renewal: LeaseRenewalRequest,
    actor: User,
) -> RentalAgreement:
    if renewal.status == RenewalStatus.APPROVED and renewal.resulting_agreement:
        raise ValidationError("This renewal request has already been approved.")

    old = renewal.agreement
    new_agreement = RentalAgreement.objects.create(
        rental_property=old.rental_property,
        landlord=old.landlord,
        tenant=old.tenant,
        start_date=renewal.proposed_start_date,
        end_date=renewal.proposed_end_date,
        monthly_rent=renewal.proposed_monthly_rent,
        security_deposit=renewal.proposed_security_deposit or old.security_deposit,
        management_fee_pct=old.management_fee_pct,
        payment_due_day=old.payment_due_day,
        payment_frequency=old.payment_frequency,
        rent_escalation_pct=old.rent_escalation_pct,
        notice_period_days=old.notice_period_days,
        late_fee_amount=old.late_fee_amount,
        late_fee_grace_days=old.late_fee_grace_days,
        maintenance_responsibilities=old.maintenance_responsibilities,
        status=AgreementStatus.APPROVED,
        created_by=actor,
        approved_by=actor,
        approved_at=timezone.now(),
    )
    renewal.status = RenewalStatus.APPROVED
    renewal.reviewed_by = actor
    renewal.reviewed_at = timezone.now()
    renewal.resulting_agreement = new_agreement
    renewal.save()

    RentalAgreementHistory.objects.create(
        agreement=new_agreement,
        previous_status="",
        new_status=AgreementStatus.APPROVED,
        action="renewal_approved",
        reason=f"Renewed from agreement {old.reference_number}.",
        performed_by=actor,
    )
    return new_agreement


@transaction.atomic
def calculate_and_create_landlord_settlement(
    *,
    agreement: RentalAgreement,
    settlement_period: str,
    actor: User,
    maintenance_deductions: Decimal = Decimal("0.00"),
    other_deductions: Decimal = Decimal("0.00"),
    notes: str = "",
) -> LandlordSettlement:
    """
    Calculates a landlord settlement strictly from COMPLETED rent collected in
    `settlement_period` using the actual `agreement.management_fee_pct`.
    Never marks as PAID until a real payment reference & date are recorded.
    """
    if agreement.rental_property.is_company_owned or not agreement.landlord:
        raise ValidationError(
            "Landlord settlements apply only to landlord-owned rental agreements."
        )

    rent_collected = (
        RentPayment.objects.filter(
            agreement=agreement,
            charge__billing_period=settlement_period,
            status=RentPaymentStatus.COMPLETED,
            is_refund=False,
        ).aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    fee_pct = agreement.management_fee_pct
    management_fee = _quantize((rent_collected * fee_pct) / Decimal("100.00"))
    payable = _quantize(rent_collected - management_fee - maintenance_deductions - other_deductions)
    if payable < Decimal("0.00"):
        payable = Decimal("0.00")

    return LandlordSettlement.objects.create(
        landlord=agreement.landlord,
        agreement=agreement,
        settlement_period=settlement_period,
        rent_collected=rent_collected,
        management_fee_pct_applied=fee_pct,
        management_fee_amount=management_fee,
        maintenance_deductions=maintenance_deductions,
        other_deductions=other_deductions,
        landlord_payable_amount=payable,
        status=SettlementStatus.PENDING_PAYMENT,
        processed_by=actor,
        notes=notes,
    )


@transaction.atomic
def mark_settlement_paid(
    *,
    settlement: LandlordSettlement,
    settlement_date: date,
    payment_reference: str,
    actor: User,
) -> LandlordSettlement:
    if not payment_reference.strip():
        raise ValidationError({"payment_reference": "A recorded payment reference is required."})
    settlement.status = SettlementStatus.PAID
    settlement.settlement_date = settlement_date
    settlement.payment_reference = payment_reference.strip()
    settlement.processed_by = actor
    settlement.finance_sync_status = FinanceSyncStatus.READY_FOR_FINANCE
    settlement.save()
    return settlement


@transaction.atomic
def sync_rental_maintenance_to_asset(request_obj: RentalMaintenanceRequest) -> None:
    """
    If the rental property is linked to a Division 02 PropertyAsset, mirrors
    maintenance history to Division 02 without duplicating records.
    """
    asset = request_obj.rental_property.asset
    if not asset:
        return
    if request_obj.linked_asset_maintenance:
        rec = request_obj.linked_asset_maintenance
        rec.amount = request_obj.maintenance_cost
        rec.payment_status = request_obj.payment_status
        rec.vendor_name = request_obj.assigned_vendor
        rec.save()
    else:
        rec = AssetMaintenanceRecord.objects.create(
            asset=asset,
            title=f"[Rental] {request_obj.issue_category}",
            description=request_obj.description,
            vendor_name=request_obj.assigned_vendor,
            amount=request_obj.maintenance_cost,
            payment_status=request_obj.payment_status,
            assigned_staff=request_obj.assigned_employee,
        )
        request_obj.linked_asset_maintenance = rec
        request_obj.save(update_fields=["linked_asset_maintenance", "updated_at"])
