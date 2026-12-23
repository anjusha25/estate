from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RecordScope, UserCategory
from apps.accounts.permissions import (
    HasDivisionPermission,
    IsActiveAccount,
    get_effective_division_permission,
)
from apps.crm.models import (
    CRMEnquiry,
    CRMEnquirySource,
    CRMEnquiryStatus,
    CRMEnquiryStatusHistory,
    CustomerProfile,
)
from apps.crm.serializers import (
    CRMEnquiryReviewSerializer,
    CRMEnquirySerializer,
    CustomerProfileSerializer,
)
from apps.crm.services import (
    approve_enquiry,
    move_enquiry_under_review,
    reject_enquiry,
)


# ---------------------------------------------------------------------------
# Simplified Division 03: Enquiry Management
# Workflow: Customer Enquiry -> Under Review -> Approved -> Customer Record
#           Sales Support Request -> Enquiry Management (source=sales_support)
# ---------------------------------------------------------------------------


class EnquiryListCreateView(generics.ListCreateAPIView):
    serializer_class = CRMEnquirySerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "reference_number",
        "customer_name",
        "mobile_number",
        "email",
        "property_type",
        "preferred_location",
        "subject",
    ]
    ordering_fields = ["created_at", "enquiry_date", "budget_inr", "status"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [AllowAny()]
        return [IsActiveAccount()]

    def get_queryset(self):
        user = self.request.user
        qs = CRMEnquiry.objects.select_related(
            "interested_listing", "assigned_employee", "reviewed_by", "customer"
        ).prefetch_related("status_history")

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(customer__user=user) | Q(email__iexact=user.email))

        allowed, rec_scope = get_effective_division_permission(user, "03", "view", "03.3")
        if not allowed:
            raise PermissionDenied("You do not have permission to view enquiries.")
        if rec_scope == RecordScope.ASSIGNED:
            qs = qs.filter(assigned_employee=user)

        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("enquiry_source"):
            qs = qs.filter(enquiry_source=params["enquiry_source"])
        if params.get("property_purpose"):
            qs = qs.filter(property_purpose=params["property_purpose"])
        return qs

    def perform_create(self, serializer):
        assigned = serializer.validated_data.get("assigned_employee")
        if not assigned and self.request.user.is_authenticated and self.request.user.is_company_staff:
            assigned = self.request.user
        enquiry = serializer.save(
            enquiry_date=serializer.validated_data.get("enquiry_date") or timezone.now().date(),
            assigned_employee=assigned,
            status=CRMEnquiryStatus.NEW,
        )
        CRMEnquiryStatusHistory.objects.create(
            enquiry=enquiry,
            previous_status="",
            new_status=CRMEnquiryStatus.NEW,
            reason=f"Enquiry received via {enquiry.get_enquiry_source_display()}.",
            changed_by=self.request.user if self.request.user.is_authenticated else None,
        )


class SalesSupportEnquiryCreateView(generics.CreateAPIView):
    """
    Replaces standalone Sales Support module.
    Records incoming Sales Support requests directly inside Enquiry Management
    with enquiry_source='sales_support'.
    """

    serializer_class = CRMEnquirySerializer
    permission_classes = [AllowAny]

    def perform_create(self, serializer):
        enquiry = serializer.save(
            enquiry_source=CRMEnquirySource.SALES_SUPPORT,
            enquiry_date=serializer.validated_data.get("enquiry_date") or timezone.now().date(),
            status=CRMEnquiryStatus.NEW,
        )
        CRMEnquiryStatusHistory.objects.create(
            enquiry=enquiry,
            previous_status="",
            new_status=CRMEnquiryStatus.NEW,
            reason="Submitted via Sales Support intake.",
            changed_by=self.request.user if self.request.user.is_authenticated else None,
        )


class EnquiryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CRMEnquirySerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "03"
        self.required_subsection = "03.3"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = CRMEnquiry.objects.select_related(
            "interested_listing", "assigned_employee", "reviewed_by", "customer"
        ).prefetch_related("status_history")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(customer__user=user) | Q(email__iexact=user.email))
        allowed, rec_scope = get_effective_division_permission(user, "03", "view", "03.3")
        if not allowed:
            raise PermissionDenied("You do not have permission to access this enquiry.")
        if rec_scope == RecordScope.ASSIGNED:
            return qs.filter(assigned_employee=user)
        return qs

    def perform_destroy(self, instance):
        instance.soft_delete()


class EnquiryReviewView(APIView):
    """
    Controlled review endpoint: Under Review, Approve (atomically creates/links CustomerProfile),
    or Reject (requires reason, never creates CustomerProfile).
    Customers and unauthorized users are strictly blocked.
    """

    required_division = "03"
    required_subsection = "03.3"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        if request.user.user_category in (
            UserCategory.CUSTOMER_OWNER,
            UserCategory.INDEPENDENT_AGENT,
        ):
            raise PermissionDenied("Customers and agents cannot approve or reject enquiries.")
        enquiry = get_object_or_404(CRMEnquiry, pk=pk)
        serializer = CRMEnquiryReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]
        reason = serializer.validated_data.get("reason", "")

        if action == "under_review":
            enquiry = move_enquiry_under_review(enquiry=enquiry, actor=request.user, remarks=reason)
            return Response(
                {"enquiry": CRMEnquirySerializer(enquiry).data},
                status=status.HTTP_200_OK,
            )
        if action == "approve":
            enquiry, customer, created = approve_enquiry(enquiry=enquiry, actor=request.user, remarks=reason)
            return Response(
                {
                    "enquiry": CRMEnquirySerializer(enquiry).data,
                    "customer": CustomerProfileSerializer(customer).data,
                    "customer_created": created,
                },
                status=status.HTTP_200_OK,
            )
        enquiry = reject_enquiry(enquiry=enquiry, actor=request.user, reason=reason)
        return Response(
            {"enquiry": CRMEnquirySerializer(enquiry).data},
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Simplified Division 03: Customer Management
# Displays approved customers and existing legitimate customer records.
# ---------------------------------------------------------------------------


class CustomerProfileListCreateView(generics.ListCreateAPIView):
    serializer_class = CustomerProfileSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["full_name", "email", "phone", "customer_code", "address"]
    ordering_fields = ["full_name", "created_at", "status"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "03"
        self.required_subsection = "03.1"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = CustomerProfile.objects.select_related("user", "assigned_employee").prefetch_related(
            "approved_enquiries", "approved_enquiries__interested_listing", "approved_enquiries__reviewed_by"
        )

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(user=user) | Q(email__iexact=user.email))

        allowed, rec_scope = get_effective_division_permission(user, "03", "view", "03.1")
        if not allowed:
            raise PermissionDenied("You do not have permission to view customers.")
        if rec_scope == RecordScope.ASSIGNED:
            qs = qs.filter(assigned_employee=user)

        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        return qs


class CustomerProfileDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CustomerProfileSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "03"
        self.required_subsection = "03.1"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = CustomerProfile.objects.select_related("user", "assigned_employee").prefetch_related(
            "approved_enquiries", "approved_enquiries__interested_listing", "approved_enquiries__reviewed_by"
        )
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(user=user) | Q(email__iexact=user.email))
        allowed, rec_scope = get_effective_division_permission(user, "03", "view", "03.1")
        if not allowed:
            raise PermissionDenied("You do not have permission to access this customer profile.")
        if rec_scope == RecordScope.ASSIGNED:
            return qs.filter(assigned_employee=user)
        return qs

    def perform_destroy(self, instance):
        instance.soft_delete()
