"""
Simplified Marketing API — ONLY 2 main sections:
1. Campaigns & Advertisements (/api/v1/marketing/campaigns/)
   - Includes basic details, schedule, INR budget & payment details (idempotently synced to Finance),
     and promotional content uploads (images, banners, ad captions, optional video).
2. Enquiries (/api/v1/marketing/enquiries/)
   - Direct integration with Division 03 CRM (CRMEnquiry with enquiry_source='marketing_campaign').
   - Prevents duplicate enquiry/customer records by using the existing CRM approval workflow.
"""

import uuid
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework import filters, generics, serializers
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.accounts.permissions import HasDivisionPermission
from apps.crm.models import CRMEnquiry, CRMEnquirySource
from apps.crm.serializers import CRMEnquirySerializer
from apps.finance.models import (
    CompanyExpense,
    ExpenseCategory,
    FinanceExpenseStatus,
)
from apps.marketing.models import (
    CampaignPaymentStatus,
    MarketingCampaign,
)

ZERO = Decimal("0.00")


def sync_campaign_to_finance(campaign: MarketingCampaign, user) -> CompanyExpense | None:
    """
    Idempotently syncs a campaign's external payable/paid amount into Finance CompanyExpense.
    - Uses unique idempotency_key='MKT-CAMP-{campaign.id}' to prevent duplicates.
    - not_paid -> Finance status 'pending' (NOT counted as paid expense).
    - partially_paid -> Finance status 'partially_paid' (only paid_amount counts).
    - paid -> Finance status 'paid' (counts in full, satisfies ck_fexp_paid_requires_details).
    """
    payable = campaign.payable_amount or ZERO
    if payable <= ZERO:
        return None

    status_map = {
        CampaignPaymentStatus.NOT_PAID: FinanceExpenseStatus.PENDING,
        CampaignPaymentStatus.PARTIALLY_PAID: FinanceExpenseStatus.PARTIALLY_PAID,
        CampaignPaymentStatus.PAID: FinanceExpenseStatus.PAID,
    }
    fin_status = status_map.get(campaign.payment_status, FinanceExpenseStatus.PENDING)
    paid_amt = campaign.paid_amount or ZERO
    if fin_status == FinanceExpenseStatus.PAID:
        paid_amt = payable
    elif fin_status == FinanceExpenseStatus.PENDING:
        paid_amt = ZERO

    key = f"MKT-CAMP-{campaign.id}"
    expense = CompanyExpense.objects.filter(idempotency_key=key).first()

    defaults = {
        "expense_category": ExpenseCategory.MARKETING_ADVERTISING,
        "source_division": "09",
        "source_record_id": str(campaign.id),
        "title": f"Marketing: {campaign.name}",
        "description": f"{campaign.get_campaign_type_display()} ({campaign.campaign_code}) — {campaign.get_category_display()}",
        "vendor_or_payee_name": campaign.vendor_name or "External Service Provider",
        "amount": payable,
        "paid_amount": paid_amt,
        "expense_date": campaign.start_date or timezone.localdate(),
        "due_date": campaign.payment_due_date,
        "payment_status": fin_status,
        "remarks": campaign.remarks or "",
    }
    if fin_status == FinanceExpenseStatus.PAID:
        defaults["paid_date"] = (expense.paid_date if expense and expense.paid_date else None) or campaign.start_date or timezone.localdate()
        defaults["payment_reference"] = (
            (expense.payment_reference if expense and expense.payment_reference else "")
            or f"MKT-{campaign.campaign_code or uuid.uuid4().hex[:8].upper()}"
        )
        defaults["payment_method"] = (expense.payment_method if expense and expense.payment_method else "") or "bank_transfer"

    if expense:
        for field, val in defaults.items():
            setattr(expense, field, val)
        expense.save()
        return expense

    return CompanyExpense.objects.create(
        idempotency_key=key,
        submitted_by=user,
        **defaults,
    )


class SimpleCampaignSerializer(serializers.ModelSerializer):
    linked_listing_title = serializers.CharField(source="linked_listing.title", read_only=True)
    linked_listing_reference = serializers.CharField(source="linked_listing.reference_number", read_only=True)
    enquiries_count = serializers.SerializerMethodField()
    finance_expense_reference = serializers.SerializerMethodField()

    class Meta:
        model = MarketingCampaign
        fields = [
            "id",
            "campaign_code",
            "name",
            "campaign_type",
            "category",
            "description",
            "channel",
            "linked_listing",
            "linked_listing_title",
            "linked_listing_reference",
            "start_date",
            "end_date",
            "status",
            "planned_budget",
            "payable_amount",
            "paid_amount",
            "vendor_name",
            "payment_status",
            "payment_due_date",
            "remarks",
            "ad_text",
            "promo_image",
            "banner_image",
            "promo_video",
            "enquiries_count",
            "finance_expense_reference",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "campaign_code", "created_at", "updated_at"]

    def validate(self, attrs):
        payable = attrs.get("payable_amount", getattr(self.instance, "payable_amount", ZERO))
        paid = attrs.get("paid_amount", getattr(self.instance, "paid_amount", ZERO))
        p_status = attrs.get("payment_status", getattr(self.instance, "payment_status", CampaignPaymentStatus.NOT_PAID))
        if p_status == CampaignPaymentStatus.PARTIALLY_PAID:
            if payable <= ZERO or paid <= ZERO or paid >= payable:
                raise serializers.ValidationError(
                    {"paid_amount": "For Partially Paid status, paid amount must be > 0 and < payable amount."}
                )
        elif p_status == CampaignPaymentStatus.PAID:
            attrs["paid_amount"] = payable
        elif p_status == CampaignPaymentStatus.NOT_PAID:
            attrs["paid_amount"] = ZERO
        start = attrs.get("start_date", getattr(self.instance, "start_date", None))
        end = attrs.get("end_date", getattr(self.instance, "end_date", None))
        if start and end and end < start:
            raise serializers.ValidationError({"end_date": "End date cannot be before start date."})
        return attrs

    def get_enquiries_count(self, obj: MarketingCampaign) -> int:
        return CRMEnquiry.objects.filter(campaign_code=obj.campaign_code).count()

    def get_finance_expense_reference(self, obj: MarketingCampaign) -> str:
        exp = CompanyExpense.objects.filter(idempotency_key=f"MKT-CAMP-{obj.id}").only("expense_reference").first()
        return exp.expense_reference if exp else ""


class SimpleCampaignListCreateView(generics.ListCreateAPIView):
    serializer_class = SimpleCampaignSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "09"
    required_subsection = "09.1"
    permission_classes = [HasDivisionPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["campaign_code", "name", "vendor_name", "description", "channel"]
    ordering_fields = ["start_date", "planned_budget", "payable_amount", "created_at"]

    def get_queryset(self):
        qs = MarketingCampaign.objects.select_related("linked_listing")
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("campaign_type"):
            qs = qs.filter(campaign_type=p["campaign_type"])
        if p.get("category"):
            qs = qs.filter(category=p["category"])
        if p.get("payment_status"):
            qs = qs.filter(payment_status=p["payment_status"])
        return qs

    @transaction.atomic
    def perform_create(self, serializer):
        campaign = serializer.save(created_by=self.request.user)
        sync_campaign_to_finance(campaign, self.request.user)


class SimpleCampaignDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = MarketingCampaign.objects.select_related("linked_listing")
    serializer_class = SimpleCampaignSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "09"
    required_subsection = "09.1"
    permission_classes = [HasDivisionPermission]

    @transaction.atomic
    def perform_update(self, serializer):
        campaign = serializer.save()
        sync_campaign_to_finance(campaign, self.request.user)

    def perform_destroy(self, instance):
        instance.soft_delete()


class SimpleMarketingEnquiryListCreateView(generics.ListCreateAPIView):
    """
    Reuses Division 03 CRMEnquiry directly (enquiry_source='marketing_campaign')
    so Marketing enquiries flow seamlessly into CRM without duplicate records.
    """

    serializer_class = CRMEnquirySerializer
    required_division = "09"
    required_subsection = "09.2"
    permission_classes = [HasDivisionPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["reference_number", "customer_name", "mobile_number", "email", "campaign_code", "subject"]
    ordering_fields = ["created_at", "enquiry_date", "status"]

    def get_queryset(self):
        qs = CRMEnquiry.objects.select_related("interested_listing", "assigned_employee", "customer").filter(
            enquiry_source=CRMEnquirySource.MARKETING_CAMPAIGN
        )
        p = self.request.query_params
        if p.get("status"):
            qs = qs.filter(status=p["status"])
        if p.get("campaign_code"):
            qs = qs.filter(campaign_code=p["campaign_code"])
        return qs

    def perform_create(self, serializer):
        serializer.save(enquiry_source=CRMEnquirySource.MARKETING_CAMPAIGN)
