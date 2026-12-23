from rest_framework import serializers

from apps.marketing.models import (
    CampaignLead,
    MarketingCampaign,
    MarketingContent,
    MarketingExpense,
    MarketingServiceProvider,
    MarketingServiceRequest,
)


class MarketingCampaignSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingCampaign
        fields = [
            "id",
            "campaign_code",
            "name",
            "objective",
            "description",
            "channel",
            "target_audience",
            "start_date",
            "end_date",
            "planned_budget",
            "status",
            "linked_listing",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "campaign_code", "created_by", "created_at", "updated_at"]


class MarketingContentSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingContent
        fields = [
            "id",
            "campaign",
            "title",
            "category",
            "description",
            "file",
            "version",
            "status",
            "uploaded_by",
            "approved_by",
            "approved_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "uploaded_by", "approved_by", "approved_at", "created_at", "updated_at"]


class CampaignLeadSerializer(serializers.ModelSerializer):
    crm_lead_status = serializers.CharField(source="crm_lead.status", read_only=True)

    class Meta:
        model = CampaignLead
        fields = [
            "id",
            "campaign",
            "crm_lead",
            "crm_lead_status",
            "customer",
            "listing",
            "contact_name",
            "contact_email",
            "contact_phone",
            "source_channel",
            "notes",
            "created_by",
            "created_at",
        ]
        read_only_fields = ["id", "crm_lead", "crm_lead_status", "customer", "created_by", "created_at"]


class MarketingExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingExpense
        fields = [
            "id",
            "expense_code",
            "campaign",
            "vendor_name",
            "description",
            "amount",
            "expense_date",
            "status",
            "paid_date",
            "payment_reference",
            "supporting_document",
            "submitted_by",
            "approved_by",
            "approved_at",
            "finance_sync_status",
            "finance_sync_key",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "expense_code",
            "status",
            "paid_date",
            "payment_reference",
            "submitted_by",
            "approved_by",
            "approved_at",
            "finance_sync_status",
            "finance_sync_key",
            "created_at",
            "updated_at",
        ]


class MarketingExpensePaySerializer(serializers.Serializer):
    paid_date = serializers.DateField()
    payment_reference = serializers.CharField(max_length=120)


class MarketingServiceProviderSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingServiceProvider
        fields = [
            "id",
            "provider_code",
            "name",
            "service_category",
            "contact_email",
            "contact_phone",
            "description",
            "pricing_proposal",
            "document",
            "is_active",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "provider_code", "created_at", "updated_at"]


class MarketingServiceRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = MarketingServiceRequest
        fields = [
            "id",
            "request_code",
            "provider",
            "campaign",
            "listing",
            "description",
            "quoted_amount",
            "status",
            "feedback_rating",
            "feedback_notes",
            "requested_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "request_code", "requested_by", "created_at", "updated_at"]
