from rest_framework import serializers

from apps.accounts.models import UserCategory
from apps.rentals.models import (
    ApplicationStatus,
    DepositTransactionType,
    LandlordDocument,
    LandlordProfile,
    LandlordSettlement,
    LeaseRenewalRequest,
    RentCharge,
    RentPayment,
    RentReceipt,
    RentSchedule,
    RentalAgreement,
    RentalAgreementHistory,
    RentalApplication,
    RentalExpense,
    RentalMaintenanceRequest,
    RentalProperty,
    SecurityDeposit,
    SecurityDepositTransaction,
    TenantDocument,
    TenantProfile,
)


def _can_view_sensitive_rental_fields(request, owner_user_id) -> bool:
    if not request or not request.user.is_authenticated:
        return False
    user = request.user
    if user.user_category == UserCategory.COMPANY_ADMIN:
        return True
    if owner_user_id and user.id == owner_user_id:
        return True
    return user.is_company_staff


class LandlordProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = LandlordProfile
        fields = [
            "id",
            "landlord_code",
            "user",
            "customer",
            "full_name",
            "email",
            "phone",
            "address",
            "id_type",
            "id_number",
            "bank_account_name",
            "bank_name",
            "bank_account_number",
            "bank_routing_code",
            "default_management_fee_pct",
            "agreement_details",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "landlord_code", "created_at", "updated_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not _can_view_sensitive_rental_fields(request, instance.user_id):
            for sensitive in ("id_number", "bank_account_number", "bank_routing_code"):
                if data.get(sensitive):
                    data[sensitive] = "****"
        return data


class TenantProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = TenantProfile
        fields = [
            "id",
            "tenant_code",
            "user",
            "customer",
            "full_name",
            "email",
            "phone",
            "address",
            "id_type",
            "id_number",
            "emergency_contact_name",
            "emergency_contact_phone",
            "occupancy_details",
            "status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "tenant_code", "created_at", "updated_at"]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        request = self.context.get("request")
        if not _can_view_sensitive_rental_fields(request, instance.user_id):
            if data.get("id_number"):
                data["id_number"] = "****"
        return data


class RentalPropertySerializer(serializers.ModelSerializer):
    landlord_name = serializers.CharField(source="landlord.full_name", read_only=True)
    listing_reference = serializers.CharField(source="listing.reference_number", read_only=True)
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)

    class Meta:
        model = RentalProperty
        fields = [
            "id",
            "reference_number",
            "listing",
            "listing_reference",
            "asset",
            "asset_reference",
            "landlord",
            "landlord_name",
            "is_company_owned",
            "title",
            "category_group",
            "location",
            "monthly_rent",
            "security_deposit",
            "available_date",
            "property_condition",
            "furnishing_status",
            "amenities",
            "rental_status",
            "assigned_employee",
            "assigned_agent",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "reference_number", "created_at", "updated_at"]


class RentalApplicationSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source="rental_property.title", read_only=True)
    tenant_name = serializers.CharField(source="tenant.full_name", read_only=True)

    class Meta:
        model = RentalApplication
        fields = [
            "id",
            "reference_number",
            "rental_property",
            "property_title",
            "tenant",
            "tenant_name",
            "source_enquiry",
            "source_lead",
            "application_date",
            "proposed_rent",
            "proposed_lease_months",
            "employment_income_details",
            "document_references",
            "verification_status",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "application_date",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_at",
            "created_at",
            "updated_at",
        ]


class RentalApplicationReviewSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[
            ApplicationStatus.UNDER_REVIEW,
            ApplicationStatus.DOCUMENTS_REQUIRED,
            ApplicationStatus.APPROVED,
            ApplicationStatus.REJECTED,
        ]
    )
    rejection_reason = serializers.CharField(required=False, allow_blank=True, default="")


class RentalAgreementHistorySerializer(serializers.ModelSerializer):
    performed_by_email = serializers.EmailField(source="performed_by.email", read_only=True)

    class Meta:
        model = RentalAgreementHistory
        fields = [
            "id",
            "previous_status",
            "new_status",
            "action",
            "reason",
            "performed_by_email",
            "created_at",
        ]


class RentalAgreementSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source="rental_property.title", read_only=True)
    tenant_name = serializers.CharField(source="tenant.full_name", read_only=True)
    landlord_name = serializers.CharField(source="landlord.full_name", read_only=True)
    history = RentalAgreementHistorySerializer(many=True, read_only=True)

    class Meta:
        model = RentalAgreement
        fields = [
            "id",
            "reference_number",
            "rental_property",
            "property_title",
            "landlord",
            "landlord_name",
            "tenant",
            "tenant_name",
            "application",
            "start_date",
            "end_date",
            "monthly_rent",
            "security_deposit",
            "management_fee_pct",
            "payment_due_day",
            "payment_frequency",
            "rent_escalation_pct",
            "notice_period_days",
            "late_fee_amount",
            "late_fee_grace_days",
            "maintenance_responsibilities",
            "status",
            "document_file",
            "document_verification_status",
            "created_by",
            "approved_by",
            "approved_at",
            "history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "status",
            "document_verification_status",
            "created_by",
            "approved_by",
            "approved_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end <= start:
            raise serializers.ValidationError({"end_date": "Agreement end_date must be after start_date."})
        return attrs


class RentalAgreementActionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=["submit", "approve", "activate", "terminate", "cancel", "expire"]
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class RentScheduleSerializer(serializers.ModelSerializer):
    agreement_reference = serializers.CharField(source="agreement.reference_number", read_only=True)

    class Meta:
        model = RentSchedule
        fields = [
            "id",
            "agreement",
            "agreement_reference",
            "billing_period",
            "due_date",
            "base_rent",
            "late_fee",
            "is_generated",
            "created_at",
        ]
        read_only_fields = ["id", "due_date", "base_rent", "late_fee", "is_generated", "created_at"]
        validators = []


class RentChargeSerializer(serializers.ModelSerializer):
    total_payable = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    outstanding_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    tenant_name = serializers.CharField(source="tenant.full_name", read_only=True)

    class Meta:
        model = RentCharge
        fields = [
            "id",
            "reference_number",
            "agreement",
            "schedule",
            "tenant",
            "tenant_name",
            "rental_property",
            "billing_period",
            "due_date",
            "amount_due",
            "late_fee",
            "total_payable",
            "amount_paid",
            "amount_refunded",
            "outstanding_balance",
            "status",
            "notes",
            "finance_sync_status",
            "finance_sync_key",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "amount_paid",
            "amount_refunded",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]


class RentPaymentSerializer(serializers.ModelSerializer):
    idempotency_key = serializers.CharField(
        max_length=100, required=False, allow_null=True, allow_blank=True
    )
    receipt_number = serializers.SerializerMethodField()

    class Meta:
        model = RentPayment
        fields = [
            "id",
            "reference_number",
            "charge",
            "agreement",
            "tenant",
            "amount",
            "payment_date",
            "payment_method",
            "transaction_reference",
            "status",
            "is_refund",
            "recorded_by",
            "idempotency_key",
            "finance_sync_status",
            "receipt_number",
            "notes",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "agreement",
            "tenant",
            "recorded_by",
            "finance_sync_status",
            "receipt_number",
            "created_at",
        ]

    def get_receipt_number(self, obj: RentPayment):
        receipt = getattr(obj, "receipt", None)
        return receipt.receipt_number if receipt else None


class RentReceiptSerializer(serializers.ModelSerializer):
    tenant_name = serializers.CharField(source="tenant.full_name", read_only=True)

    class Meta:
        model = RentReceipt
        fields = [
            "id",
            "receipt_number",
            "payment",
            "charge",
            "tenant",
            "tenant_name",
            "amount_received",
            "issued_by",
            "issued_at",
        ]


class SecurityDepositTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = SecurityDepositTransaction
        fields = [
            "id",
            "transaction_type",
            "amount",
            "transaction_date",
            "reason",
            "reference_no",
            "recorded_by",
            "created_at",
        ]
        read_only_fields = ["id", "recorded_by", "created_at"]


class SecurityDepositSerializer(serializers.ModelSerializer):
    deposit_balance = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    transactions = SecurityDepositTransactionSerializer(many=True, read_only=True)

    class Meta:
        model = SecurityDeposit
        fields = [
            "id",
            "reference_number",
            "agreement",
            "tenant",
            "rental_property",
            "deposit_amount",
            "amount_received",
            "payment_date",
            "total_deductions",
            "amount_refunded",
            "deposit_balance",
            "refund_status",
            "refund_date",
            "finance_sync_status",
            "transactions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "amount_received",
            "total_deductions",
            "amount_refunded",
            "refund_status",
            "refund_date",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]


class DepositTransactionCreateSerializer(serializers.Serializer):
    transaction_type = serializers.ChoiceField(choices=DepositTransactionType.choices)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2)
    transaction_date = serializers.DateField()
    reason = serializers.CharField(required=False, allow_blank=True, default="")
    reference_no = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")


class LeaseRenewalRequestSerializer(serializers.ModelSerializer):
    agreement_reference = serializers.CharField(source="agreement.reference_number", read_only=True)

    class Meta:
        model = LeaseRenewalRequest
        fields = [
            "id",
            "agreement",
            "agreement_reference",
            "proposed_start_date",
            "proposed_end_date",
            "proposed_monthly_rent",
            "proposed_security_deposit",
            "status",
            "requested_by",
            "reviewed_by",
            "reviewed_at",
            "resulting_agreement",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "requested_by",
            "reviewed_by",
            "reviewed_at",
            "resulting_agreement",
            "created_at",
            "updated_at",
        ]


class RentalMaintenanceRequestSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source="rental_property.title", read_only=True)

    class Meta:
        model = RentalMaintenanceRequest
        fields = [
            "id",
            "reference_number",
            "rental_property",
            "property_title",
            "agreement",
            "tenant",
            "landlord",
            "issue_category",
            "description",
            "priority",
            "assigned_employee",
            "assigned_vendor",
            "request_date",
            "scheduled_date",
            "completed_date",
            "work_details",
            "supporting_document",
            "maintenance_cost",
            "payment_status",
            "status",
            "linked_asset_maintenance",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "request_date",
            "linked_asset_maintenance",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]


class LandlordSettlementSerializer(serializers.ModelSerializer):
    landlord_name = serializers.CharField(source="landlord.full_name", read_only=True)
    agreement_reference = serializers.CharField(source="agreement.reference_number", read_only=True)

    class Meta:
        model = LandlordSettlement
        fields = [
            "id",
            "reference_number",
            "landlord",
            "landlord_name",
            "agreement",
            "agreement_reference",
            "settlement_period",
            "rent_collected",
            "management_fee_pct_applied",
            "management_fee_amount",
            "maintenance_deductions",
            "other_deductions",
            "landlord_payable_amount",
            "status",
            "settlement_date",
            "payment_reference",
            "processed_by",
            "finance_sync_status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class SettlementCalculateSerializer(serializers.Serializer):
    agreement = serializers.PrimaryKeyRelatedField(queryset=RentalAgreement.objects.all())
    settlement_period = serializers.CharField(max_length=7)
    maintenance_deductions = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, default=0
    )
    other_deductions = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, default=0
    )
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class SettlementMarkPaidSerializer(serializers.Serializer):
    settlement_date = serializers.DateField()
    payment_reference = serializers.CharField(max_length=120)


class RentalExpenseSerializer(serializers.ModelSerializer):
    property_title = serializers.CharField(source="rental_property.title", read_only=True)

    class Meta:
        model = RentalExpense
        fields = [
            "id",
            "reference_number",
            "rental_property",
            "property_title",
            "agreement",
            "expense_category",
            "description",
            "amount",
            "expense_date",
            "payment_status",
            "vendor_name",
            "supporting_document",
            "recorded_by",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "recorded_by",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]
