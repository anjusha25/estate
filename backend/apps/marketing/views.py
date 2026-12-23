from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.marketing.models import (
    CampaignLead,
    ContentStatus,
    MarketingCampaign,
    MarketingContent,
    MarketingExpense,
    MarketingServiceProvider,
    MarketingServiceRequest,
)
from apps.marketing.permissions import (
    HasMarketingPermission,
    SUBSECTION_BUDGET,
    SUBSECTION_CAMPAIGNS,
    SUBSECTION_CONTENT,
    SUBSECTION_DASHBOARD,
    SUBSECTION_LEADS,
    SUBSECTION_MARKETPLACE,
)
from apps.marketing.serializers import (
    CampaignLeadSerializer,
    MarketingCampaignSerializer,
    MarketingContentSerializer,
    MarketingExpensePaySerializer,
    MarketingExpenseSerializer,
    MarketingServiceProviderSerializer,
    MarketingServiceRequestSerializer,
)
from apps.marketing.services import (
    approve_marketing_expense,
    build_marketing_dashboard,
    capture_campaign_lead,
    pay_marketing_expense,
)


class MarketingBaseMixin:
    permission_classes = [HasMarketingPermission]


class MarketingDashboardView(MarketingBaseMixin, APIView):
    required_subsection = SUBSECTION_DASHBOARD
    required_action = "view"

    def get(self, request):
        return Response(build_marketing_dashboard())


class MarketingCampaignListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_CAMPAIGNS
    serializer_class = MarketingCampaignSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["campaign_code", "name", "channel"]

    def get_queryset(self):
        qs = MarketingCampaign.objects.all()
        st = self.request.query_params.get("status")
        if st:
            qs = qs.filter(status=st)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class MarketingCampaignDetailView(MarketingBaseMixin, generics.RetrieveUpdateDestroyAPIView):
    required_subsection = SUBSECTION_CAMPAIGNS
    serializer_class = MarketingCampaignSerializer
    queryset = MarketingCampaign.objects.all()

    def perform_destroy(self, instance):
        instance.soft_delete()


class MarketingContentListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_CONTENT
    serializer_class = MarketingContentSerializer
    queryset = MarketingContent.objects.select_related("campaign")

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)


class MarketingContentApproveView(MarketingBaseMixin, APIView):
    required_subsection = SUBSECTION_CONTENT
    required_action = "approve"

    def post(self, request, pk):
        content = get_object_or_404(MarketingContent, pk=pk)
        content.status = ContentStatus.APPROVED
        content.approved_by = request.user
        content.approved_at = timezone.now()
        content.save()
        return Response(MarketingContentSerializer(content).data)


class CampaignLeadListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_LEADS
    serializer_class = CampaignLeadSerializer
    queryset = CampaignLead.objects.select_related("campaign", "crm_lead", "customer")

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        lead = capture_campaign_lead(
            campaign=d["campaign"],
            contact_name=d["contact_name"],
            contact_email=d["contact_email"],
            contact_phone=d.get("contact_phone", ""),
            user=request.user,
            listing=d.get("listing"),
            source_channel=d.get("source_channel", ""),
            notes=d.get("notes", ""),
        )
        return Response(self.get_serializer(lead).data, status=status.HTTP_201_CREATED)


class MarketingExpenseListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_BUDGET
    serializer_class = MarketingExpenseSerializer
    queryset = MarketingExpense.objects.select_related("campaign")

    def perform_create(self, serializer):
        serializer.save(submitted_by=self.request.user)


class MarketingExpenseApproveView(MarketingBaseMixin, APIView):
    required_subsection = SUBSECTION_BUDGET
    required_action = "approve"

    def post(self, request, pk):
        exp = get_object_or_404(MarketingExpense, pk=pk)
        updated = approve_marketing_expense(exp, request.user)
        return Response(MarketingExpenseSerializer(updated).data)


class MarketingExpensePayView(MarketingBaseMixin, APIView):
    required_subsection = SUBSECTION_BUDGET
    required_action = "approve"

    def post(self, request, pk):
        exp = get_object_or_404(MarketingExpense, pk=pk)
        ser = MarketingExpensePaySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        updated = pay_marketing_expense(exp, request.user, paid_date=d["paid_date"], payment_reference=d["payment_reference"])
        return Response(MarketingExpenseSerializer(updated).data)


class MarketingServiceProviderListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_MARKETPLACE
    serializer_class = MarketingServiceProviderSerializer
    queryset = MarketingServiceProvider.objects.all()


class MarketingServiceRequestListCreateView(MarketingBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_MARKETPLACE
    serializer_class = MarketingServiceRequestSerializer
    queryset = MarketingServiceRequest.objects.select_related("provider", "campaign")

    def perform_create(self, serializer):
        serializer.save(requested_by=self.request.user)


class MarketingServiceRequestDetailView(MarketingBaseMixin, generics.RetrieveUpdateAPIView):
    required_subsection = SUBSECTION_MARKETPLACE
    serializer_class = MarketingServiceRequestSerializer
    queryset = MarketingServiceRequest.objects.all()
