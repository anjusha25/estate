from rest_framework import serializers

from apps.accounts.constants import CUSTOMER_CLASSIFICATIONS
from apps.crm.models import (
    CRMEnquiry,
    CRMEnquiryStatusHistory,
    CRMSiteVisit,
    CustomerInteraction,
    CustomerProfile,
    FollowUp,
    Lead,
    PipelineStage,
    PipelineStageHistory,
    SalesPipelineOpportunity,
    SalesRecord,
)


class CRMEnquiryStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.EmailField(source="changed_by.email", read_only=True)

    class Meta:
        model = CRMEnquiryStatusHistory
        fields = [
            "id",
            "enquiry",
            "previous_status",
            "new_status",
            "reason",
            "changed_by",
            "changed_by_email",
            "created_at",
        ]


class CRMEnquirySerializer(serializers.ModelSerializer):
    interested_listing_title = serializers.CharField(
        source="interested_listing.title", read_only=True
    )
    interested_listing_reference = serializers.CharField(
        source="interested_listing.reference_number", read_only=True
    )
    assigned_employee_email = serializers.EmailField(
        source="assigned_employee.email", read_only=True
    )
    reviewed_by_email = serializers.EmailField(
        source="reviewed_by.email", read_only=True
    )
    customer_code = serializers.CharField(
        source="customer.customer_code", read_only=True
    )
    status_history = CRMEnquiryStatusHistorySerializer(many=True, read_only=True)

    class Meta:
        model = CRMEnquiry
        fields = [
            "id",
            "reference_number",
            "customer_name",
            "mobile_number",
            "email",
            "address",
            "preferred_contact_method",
            "interested_listing",
            "interested_listing_title",
            "interested_listing_reference",
            "property_type",
            "preferred_location",
            "campaign_code",
            "budget_inr",
            "property_purpose",
            "property_requirements",
            "additional_description",
            "enquiry_date",
            "enquiry_source",
            "external_reference",
            "subject",
            "description",
            "assigned_employee",
            "assigned_employee_email",
            "internal_remarks",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_by_email",
            "reviewed_at",
            "customer",
            "customer_code",
            "status_history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "status",
            "rejection_reason",
            "reviewed_by",
            "reviewed_at",
            "customer",
            "created_at",
            "updated_at",
        ]


class CRMEnquiryReviewSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=["under_review", "approve", "reject"])
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class CustomerProfileSerializer(serializers.ModelSerializer):
    assigned_employee_email = serializers.EmailField(
        source="assigned_employee.email", read_only=True
    )
    approved_enquiries = serializers.SerializerMethodField()
    linked_enquiries_count = serializers.SerializerMethodField()

    class Meta:
        model = CustomerProfile
        fields = [
            "id",
            "customer_code",
            "user",
            "full_name",
            "email",
            "phone",
            "address",
            "classifications",
            "communication_preferences",
            "assigned_employee",
            "assigned_employee_email",
            "status",
            "notes",
            "approved_enquiries",
            "linked_enquiries_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "customer_code", "created_at", "updated_at"]

    def get_approved_enquiries(self, obj: CustomerProfile):
        qs = obj.approved_enquiries.select_related("interested_listing", "reviewed_by").all()
        return [
            {
                "id": e.id,
                "reference_number": e.reference_number,
                "interested_listing_title": e.interested_listing.title if e.interested_listing else "",
                "property_type": e.property_type,
                "preferred_location": e.preferred_location,
                "budget_inr": str(e.budget_inr) if e.budget_inr is not None else None,
                "property_purpose": e.property_purpose,
                "property_requirements": e.property_requirements,
                "enquiry_source": e.enquiry_source,
                "enquiry_date": e.enquiry_date.isoformat() if e.enquiry_date else None,
                "reviewed_by_email": e.reviewed_by.email if e.reviewed_by else "",
                "reviewed_at": e.reviewed_at.isoformat() if e.reviewed_at else None,
                "status": e.status,
            }
            for e in qs
        ]

    def get_linked_enquiries_count(self, obj: CustomerProfile) -> int:
        return obj.approved_enquiries.count()

    def validate_classifications(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("classifications must be a list.")
        invalid = [c for c in value if c not in CUSTOMER_CLASSIFICATIONS]
        if invalid:
            raise serializers.ValidationError(
                f"Invalid customer classifications: {', '.join(invalid)}."
            )
        return sorted(set(value))


class LeadSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    listing_reference = serializers.CharField(
        source="related_listing.reference_number", read_only=True
    )
    source_enquiry_reference = serializers.CharField(
        source="source_enquiry.reference_number", read_only=True
    )

    class Meta:
        model = Lead
        fields = [
            "id",
            "reference_number",
            "customer",
            "customer_name",
            "related_listing",
            "listing_reference",
            "source_enquiry",
            "source_enquiry_reference",
            "lead_source",
            "lead_category",
            "assigned_employee",
            "assigned_agent",
            "status",
            "priority",
            "expected_budget",
            "requirements",
            "follow_up_date",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "source_enquiry",
            "created_at",
            "updated_at",
        ]


class PipelineStageHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.EmailField(source="changed_by.email", read_only=True)

    class Meta:
        model = PipelineStageHistory
        fields = [
            "id",
            "opportunity",
            "previous_stage",
            "new_stage",
            "changed_by",
            "changed_by_email",
            "notes",
            "created_at",
        ]


class SalesPipelineOpportunitySerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    stage_history = PipelineStageHistorySerializer(many=True, read_only=True)

    class Meta:
        model = SalesPipelineOpportunity
        fields = [
            "id",
            "reference_number",
            "lead",
            "customer",
            "customer_name",
            "related_listing",
            "assigned_employee",
            "stage",
            "expected_sale_value",
            "expected_closing_date",
            "probability_pct",
            "notes",
            "stage_history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "reference_number", "created_at", "updated_at"]


class PipelineStageUpdateSerializer(serializers.Serializer):
    stage = serializers.ChoiceField(choices=PipelineStage.choices)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class FollowUpSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)

    class Meta:
        model = FollowUp
        fields = [
            "id",
            "customer",
            "customer_name",
            "lead",
            "assigned_employee",
            "follow_up_type",
            "scheduled_date",
            "status",
            "notes",
            "outcome",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class CRMSiteVisitSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    listing_reference = serializers.CharField(
        source="related_listing.reference_number", read_only=True
    )

    class Meta:
        model = CRMSiteVisit
        fields = [
            "id",
            "source_visit_request",
            "customer",
            "customer_name",
            "lead",
            "related_listing",
            "listing_reference",
            "assigned_to",
            "scheduled_at",
            "status",
            "outcome",
            "remarks",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "source_visit_request", "created_at", "updated_at"]


class SalesRecordSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    listing_reference = serializers.CharField(
        source="related_listing.reference_number", read_only=True
    )

    class Meta:
        model = SalesRecord
        fields = [
            "id",
            "reference_number",
            "opportunity",
            "lead",
            "customer",
            "customer_name",
            "related_listing",
            "listing_reference",
            "assigned_sales_employee",
            "assigned_agent",
            "agreed_amount",
            "sale_status",
            "expected_closing_date",
            "conversion_date",
            "transaction_reference",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "reference_number", "created_at", "updated_at"]


class CustomerInteractionSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    performed_by_email = serializers.EmailField(source="performed_by.email", read_only=True)

    class Meta:
        model = CustomerInteraction
        fields = [
            "id",
            "customer",
            "customer_name",
            "lead",
            "interaction_type",
            "subject",
            "details",
            "performed_by",
            "performed_by_email",
            "created_at",
        ]
        read_only_fields = ["id", "performed_by", "created_at"]
