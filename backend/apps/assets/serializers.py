from decimal import Decimal

from django.db.models import Sum
from rest_framework import serializers

from apps.assets.models import (
    AssetDocument,
    AssetMaintenanceRecord,
    AssetStatus,
    AssetStatusHistory,
    ExpensePaymentStatus,
    PropertyAcquisition,
    PropertyAsset,
    PropertyValuation,
)
from apps.marketplace.models import DocumentVerificationStatus


class PropertyAssetSerializer(serializers.ModelSerializer):
    managed_by_email = serializers.EmailField(source="managed_by.email", read_only=True)
    paid_maintenance_total = serializers.SerializerMethodField()
    pending_maintenance_total = serializers.SerializerMethodField()
    documents_count = serializers.SerializerMethodField()
    valuations_count = serializers.SerializerMethodField()
    maintenance_count = serializers.SerializerMethodField()
    acquisitions_count = serializers.SerializerMethodField()

    class Meta:
        model = PropertyAsset
        fields = [
            "id",
            "reference_number",
            "title",
            "category_group",
            "subtype",
            "linked_listing",
            "ownership_type",
            "location",
            "address",
            "city",
            "district",
            "state",
            "area_sqft",
            "acquisition_date",
            "acquisition_cost",
            "current_valuation",
            "asset_status",
            "managed_by",
            "managed_by_email",
            "notes",
            "paid_maintenance_total",
            "pending_maintenance_total",
            "documents_count",
            "valuations_count",
            "maintenance_count",
            "acquisitions_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "reference_number", "created_at", "updated_at"]

    def validate(self, attrs):
        if self.instance is None:
            title = (attrs.get("title") or "").strip()
            location = (attrs.get("location") or "").strip()
            city = (attrs.get("city") or "").strip()
            if title and location:
                dup = PropertyAsset.objects.filter(
                    title__iexact=title,
                    location__iexact=location,
                    city__iexact=city,
                ).first()
                if dup:
                    raise serializers.ValidationError(
                        {
                            "title": (
                                f"Duplicate asset detected: '{title}' at '{location}' is already registered "
                                f"as {dup.reference_number}."
                            )
                        }
                    )
        return attrs

    def get_paid_maintenance_total(self, obj: PropertyAsset) -> str:
        val = (
            obj.maintenance_records.filter(payment_status=ExpensePaymentStatus.PAID).aggregate(
                total=Sum("amount")
            )["total"]
            or Decimal("0.00")
        )
        return f"{val:.2f}"

    def get_pending_maintenance_total(self, obj: PropertyAsset) -> str:
        val = (
            obj.maintenance_records.filter(
                payment_status__in=[ExpensePaymentStatus.PENDING, ExpensePaymentStatus.APPROVED]
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        return f"{val:.2f}"

    def get_documents_count(self, obj: PropertyAsset) -> int:
        return obj.documents.count()

    def get_valuations_count(self, obj: PropertyAsset) -> int:
        return obj.valuations.count()

    def get_maintenance_count(self, obj: PropertyAsset) -> int:
        return obj.maintenance_records.count()

    def get_acquisitions_count(self, obj: PropertyAsset) -> int:
        return obj.acquisitions.count()


class PropertyAcquisitionSerializer(serializers.ModelSerializer):
    verified_by_email = serializers.EmailField(source="verified_by.email", read_only=True)

    class Meta:
        model = PropertyAcquisition
        fields = [
            "id",
            "reference_number",
            "asset",
            "property_title",
            "category_group",
            "location",
            "previous_owner_name",
            "previous_owner_contact",
            "current_owner_name",
            "purchase_date",
            "purchase_amount",
            "transaction_reference",
            "transfer_status",
            "supporting_document",
            "verified_by",
            "verified_by_email",
            "verified_at",
            "finance_sync_status",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "transfer_status",
            "verified_by",
            "verified_at",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]


class VerifyAcquisitionSerializer(serializers.Serializer):
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class PropertyValuationSerializer(serializers.ModelSerializer):
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)
    recorded_by_email = serializers.EmailField(source="recorded_by.email", read_only=True)

    class Meta:
        model = PropertyValuation
        fields = [
            "id",
            "asset",
            "asset_reference",
            "valuation_amount",
            "valuation_date",
            "valuation_type",
            "valuation_source",
            "remarks",
            "recorded_by",
            "recorded_by_email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "recorded_by", "created_at", "updated_at"]


class AssetDocumentSerializer(serializers.ModelSerializer):
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)

    class Meta:
        model = AssetDocument
        fields = [
            "id",
            "asset",
            "asset_reference",
            "document_type",
            "title",
            "reference_code",
            "file",
            "verification_status",
            "uploaded_by",
            "verified_by",
            "verified_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "verification_status",
            "uploaded_by",
            "verified_by",
            "verified_at",
            "created_at",
            "updated_at",
        ]


class VerifyAssetDocumentSerializer(serializers.Serializer):
    verification_status = serializers.ChoiceField(
        choices=[
            DocumentVerificationStatus.UNDER_REVIEW,
            DocumentVerificationStatus.VERIFIED,
            DocumentVerificationStatus.REJECTED,
        ]
    )


class AssetMaintenanceRecordSerializer(serializers.ModelSerializer):
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)
    assigned_staff_email = serializers.EmailField(source="assigned_staff.email", read_only=True)

    class Meta:
        model = AssetMaintenanceRecord
        fields = [
            "id",
            "reference_number",
            "asset",
            "asset_reference",
            "title",
            "description",
            "vendor_name",
            "vendor_contact",
            "expense_category",
            "amount",
            "payment_status",
            "maintenance_status",
            "assigned_staff",
            "assigned_staff_email",
            "scheduled_date",
            "completed_date",
            "supporting_document",
            "finance_sync_status",
            "finance_reference",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "finance_sync_status",
            "created_at",
            "updated_at",
        ]


class AssetStatusHistorySerializer(serializers.ModelSerializer):
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)
    changed_by_email = serializers.EmailField(source="changed_by.email", read_only=True)

    class Meta:
        model = AssetStatusHistory
        fields = [
            "id",
            "asset",
            "asset_reference",
            "previous_status",
            "new_status",
            "reason",
            "changed_by",
            "changed_by_email",
            "created_at",
        ]


class AssetStatusUpdateSerializer(serializers.Serializer):
    asset_status = serializers.ChoiceField(choices=AssetStatus.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class PropertyAssetDetailSerializer(PropertyAssetSerializer):
    """
    Unified Asset Detail Profile serializer returning ALL related records
    (ownership & acquisitions, valuation history, documents, maintenance & expenses,
    and activity history) under one central Asset ID.
    """

    acquisitions = PropertyAcquisitionSerializer(many=True, read_only=True)
    valuations = PropertyValuationSerializer(many=True, read_only=True)
    documents = AssetDocumentSerializer(many=True, read_only=True)
    maintenance_records = AssetMaintenanceRecordSerializer(many=True, read_only=True)
    status_history = AssetStatusHistorySerializer(many=True, read_only=True)

    class Meta(PropertyAssetSerializer.Meta):
        fields = PropertyAssetSerializer.Meta.fields + [
            "acquisitions",
            "valuations",
            "documents",
            "maintenance_records",
            "status_history",
        ]
