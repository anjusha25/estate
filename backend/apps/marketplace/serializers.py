from rest_framework import serializers

from apps.marketplace.models import (
    FeaturedListingPromotion,
    ListingApprovalHistory,
    PropertyCategory,
    PropertyDocument,
    PropertyEnquiry,
    PropertyFavourite,
    PropertyImage,
    PropertyListing,
    PropertyVisitRequest,
)


class PropertyCategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyCategory
        fields = [
            "id",
            "name",
            "slug",
            "category_group",
            "parent",
            "description",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class PropertyImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyImage
        fields = [
            "id",
            "listing",
            "image",
            "caption",
            "sort_order",
            "is_primary",
            "uploaded_by",
            "created_at",
        ]
        read_only_fields = ["id", "listing", "uploaded_by", "created_at"]


class PropertyDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = PropertyDocument
        fields = [
            "id",
            "listing",
            "document_type",
            "title",
            "file",
            "verification_status",
            "uploaded_by",
            "verified_by",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "listing",
            "verification_status",
            "uploaded_by",
            "verified_by",
            "created_at",
        ]


class ListingApprovalHistorySerializer(serializers.ModelSerializer):
    performed_by_email = serializers.EmailField(source="performed_by.email", read_only=True)

    class Meta:
        model = ListingApprovalHistory
        fields = [
            "id",
            "listing",
            "previous_status",
            "new_status",
            "action",
            "reason",
            "performed_by",
            "performed_by_email",
            "created_at",
        ]


class PropertyListingSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)
    category_group = serializers.CharField(source="category.category_group", read_only=True)
    created_by_email = serializers.EmailField(source="created_by.email", read_only=True)
    assigned_agent_email = serializers.EmailField(source="assigned_agent.email", read_only=True)
    verified_by_email = serializers.EmailField(source="verified_by.email", read_only=True)
    images = PropertyImageSerializer(many=True, read_only=True)
    documents = PropertyDocumentSerializer(many=True, read_only=True)
    approval_history = ListingApprovalHistorySerializer(many=True, read_only=True)

    class Meta:
        model = PropertyListing
        fields = [
            "id",
            "reference_number",
            "title",
            "description",
            "category",
            "category_name",
            "category_group",
            "subtype",
            "listing_purpose",
            "price",
            "is_negotiable",
            "location",
            "address",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "land_area",
            "built_up_area",
            "area_unit",
            "bedrooms",
            "bathrooms",
            "balconies",
            "parking_details",
            "furnishing_status",
            "amenities",
            "specifications",
            "ownership_info",
            "listing_source",
            "created_by",
            "created_by_email",
            "assigned_agent",
            "assigned_agent_email",
            "agent_name",
            "agent_contact",
            "agent_reference",
            "verification_status",
            "verified_by",
            "verified_by_email",
            "verified_at",
            "verification_notes",
            "verification_checklist",
            "listing_status",
            "approval_status",
            "rejection_reason",
            "is_featured",
            "published_at",
            "images",
            "documents",
            "approval_history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "created_by",
            "verification_status",
            "verified_by",
            "verified_at",
            "verification_notes",
            "verification_checklist",
            "listing_status",
            "approval_status",
            "rejection_reason",
            "is_featured",
            "published_at",
            "created_at",
            "updated_at",
        ]


class PublicPropertyListingSerializer(serializers.ModelSerializer):
    """
    Public-safe serializer for the Available Properties page.
    NEVER exposes internal documents, verification notes, rejection reasons, or approval history.
    """

    category_name = serializers.CharField(source="category.name", read_only=True)
    category_group = serializers.CharField(source="category.category_group", read_only=True)
    images = PropertyImageSerializer(many=True, read_only=True)

    class Meta:
        model = PropertyListing
        fields = [
            "id",
            "reference_number",
            "title",
            "description",
            "category",
            "category_name",
            "category_group",
            "subtype",
            "listing_purpose",
            "price",
            "is_negotiable",
            "location",
            "city",
            "district",
            "state",
            "postal_code",
            "latitude",
            "longitude",
            "land_area",
            "built_up_area",
            "area_unit",
            "bedrooms",
            "bathrooms",
            "balconies",
            "parking_details",
            "furnishing_status",
            "amenities",
            "specifications",
            "listing_source",
            "agent_name",
            "agent_contact",
            "listing_status",
            "is_featured",
            "published_at",
            "images",
            "created_at",
        ]
        read_only_fields = fields


class ListingVerifyActionSerializer(serializers.Serializer):
    verification_status = serializers.ChoiceField(
        choices=[
            "pending_verification",
            "verified",
            "needs_correction",
            "rejected",
        ]
    )
    verification_notes = serializers.CharField(required=False, allow_blank=True, default="")
    verification_checklist = serializers.JSONField(required=False, default=dict)


class ListingReviewActionSerializer(serializers.Serializer):
    action = serializers.ChoiceField(
        choices=[
            "submit",
            "approve",
            "reject",
            "request_correction",
            "publish",
            "unpublish",
            "sold",
            "rented",
            "leased",
            "expired",
            "archived",
        ]
    )
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class FeaturedListingPromotionSerializer(serializers.ModelSerializer):
    listing_reference = serializers.CharField(source="listing.reference_number", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)

    class Meta:
        model = FeaturedListingPromotion
        fields = [
            "id",
            "listing",
            "listing_reference",
            "listing_title",
            "promotion_type",
            "start_date",
            "end_date",
            "status",
            "display_priority",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_by", "created_at", "updated_at"]

    def validate(self, attrs):
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "end_date must be on or after start_date."})
        return attrs


class PropertyEnquirySerializer(serializers.ModelSerializer):
    listing_reference = serializers.CharField(source="listing.reference_number", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    crm_lead_id = serializers.SerializerMethodField()
    idempotency_key = serializers.CharField(
        max_length=100, required=False, allow_null=True, allow_blank=True
    )

    class Meta:
        model = PropertyEnquiry
        fields = [
            "id",
            "reference_number",
            "listing",
            "listing_reference",
            "listing_title",
            "customer",
            "enquirer_name",
            "enquirer_email",
            "enquirer_phone",
            "message",
            "assigned_to",
            "source",
            "status",
            "follow_up_date",
            "idempotency_key",
            "crm_lead_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "customer",
            "crm_lead_id",
            "created_at",
            "updated_at",
        ]

    def get_crm_lead_id(self, obj: PropertyEnquiry):
        lead = getattr(obj, "crm_lead", None)
        return lead.id if lead else None


class PropertyVisitRequestSerializer(serializers.ModelSerializer):
    listing_reference = serializers.CharField(source="listing.reference_number", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)
    crm_site_visit_id = serializers.SerializerMethodField()
    idempotency_key = serializers.CharField(
        max_length=100, required=False, allow_null=True, allow_blank=True
    )

    class Meta:
        model = PropertyVisitRequest
        fields = [
            "id",
            "reference_number",
            "listing",
            "listing_reference",
            "listing_title",
            "customer",
            "visitor_name",
            "visitor_email",
            "visitor_phone",
            "assigned_to",
            "preferred_date",
            "preferred_time",
            "status",
            "notes",
            "idempotency_key",
            "crm_site_visit_id",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "customer",
            "crm_site_visit_id",
            "created_at",
            "updated_at",
        ]

    def get_crm_site_visit_id(self, obj: PropertyVisitRequest):
        visit = getattr(obj, "crm_site_visit", None)
        return visit.id if visit else None


class PropertyFavouriteSerializer(serializers.ModelSerializer):
    listing_reference = serializers.CharField(source="listing.reference_number", read_only=True)
    listing_title = serializers.CharField(source="listing.title", read_only=True)

    class Meta:
        model = PropertyFavourite
        fields = ["id", "listing", "listing_reference", "listing_title", "created_at"]
        read_only_fields = ["id", "created_at"]
