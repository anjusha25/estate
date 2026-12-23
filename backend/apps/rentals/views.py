from datetime import timedelta
from decimal import Decimal

from django.db.models import Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RecordScope, UserCategory
from apps.accounts.permissions import (
    HasDivisionPermission,
    IsActiveAccount,
    get_effective_division_permission,
)
from apps.assets.models import ExpensePaymentStatus
from apps.rentals.models import (
    AgreementStatus,
    ChargeStatus,
    LandlordProfile,
    LandlordSettlement,
    LandlordStatus,
    LeaseRenewalRequest,
    RenewalStatus,
    RentCharge,
    RentPayment,
    RentPaymentStatus,
    RentReceipt,
    RentSchedule,
    RentalAgreement,
    RentalApplication,
    RentalExpense,
    RentalMaintenanceRequest,
    RentalProperty,
    RentalPropertyStatus,
    SecurityDeposit,
    SettlementStatus,
    TenantProfile,
    TenantStatus,
)
from apps.rentals.serializers import (
    DepositTransactionCreateSerializer,
    LandlordProfileSerializer,
    LandlordSettlementSerializer,
    LeaseRenewalRequestSerializer,
    RentChargeSerializer,
    RentPaymentSerializer,
    RentReceiptSerializer,
    RentScheduleSerializer,
    RentalAgreementActionSerializer,
    RentalAgreementHistorySerializer,
    RentalAgreementSerializer,
    RentalApplicationReviewSerializer,
    RentalApplicationSerializer,
    RentalExpenseSerializer,
    RentalMaintenanceRequestSerializer,
    RentalPropertySerializer,
    SecurityDepositSerializer,
    SecurityDepositTransactionSerializer,
    SettlementCalculateSerializer,
    SettlementMarkPaidSerializer,
    TenantProfileSerializer,
)
from apps.rentals.services import (
    approve_lease_renewal,
    calculate_and_create_landlord_settlement,
    generate_monthly_rent_schedule_and_charge,
    mark_settlement_paid,
    record_deposit_transaction,
    record_rent_payment,
    review_rental_application,
    sync_rental_maintenance_to_asset,
    transition_rental_agreement,
)


def _require_div04_or_customer_agent(user, subsection: str, action: str = "view"):
    if user.user_category in (UserCategory.CUSTOMER_OWNER, UserCategory.INDEPENDENT_AGENT):
        return True, (
            RecordScope.OWN
            if user.user_category == UserCategory.CUSTOMER_OWNER
            else RecordScope.ASSIGNED
        )
    allowed, scope = get_effective_division_permission(user, "04", action, subsection)
    if not allowed:
        raise PermissionDenied("You do not have permission to access this rental resource.")
    return True, scope


# ---------------------------------------------------------------------------
# Rental Properties (/api/v1/rentals/properties/)
# ---------------------------------------------------------------------------


class RentalPropertyListCreateView(generics.ListCreateAPIView):
    serializer_class = RentalPropertySerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "location", "reference_number"]
    ordering_fields = ["monthly_rent", "available_date", "created_at"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.1"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalProperty.objects.select_related("listing", "asset", "landlord", "assigned_employee", "assigned_agent")
        _, scope = _require_div04_or_customer_agent(user, "04.1", "view")

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            qs = qs.filter(Q(landlord__user=user) | Q(agreements__tenant__user=user)).distinct()
        elif user.user_category == UserCategory.INDEPENDENT_AGENT:
            qs = qs.filter(assigned_agent=user)
        elif scope == RecordScope.ASSIGNED:
            qs = qs.filter(Q(assigned_employee=user) | Q(assigned_agent=user))

        status_param = self.request.query_params.get("rental_status")
        if status_param:
            qs = qs.filter(rental_status=status_param)
        return qs


class RentalPropertyDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = RentalPropertySerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.1"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalProperty.objects.select_related("listing", "asset", "landlord")
        _, scope = _require_div04_or_customer_agent(user, "04.1", "view")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(landlord__user=user) | Q(agreements__tenant__user=user)).distinct()
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(assigned_agent=user)
        if scope == RecordScope.ASSIGNED:
            return qs.filter(Q(assigned_employee=user) | Q(assigned_agent=user))
        return qs

    def perform_destroy(self, instance):
        instance.rental_status = RentalPropertyStatus.ARCHIVED
        instance.save(update_fields=["rental_status", "updated_at"])
        instance.soft_delete()


# ---------------------------------------------------------------------------
# Landlords & Tenants (/api/v1/rentals/landlords/, /tenants/)
# ---------------------------------------------------------------------------


class LandlordListCreateView(generics.ListCreateAPIView):
    serializer_class = LandlordProfileSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["full_name", "email", "landlord_code"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.2"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = LandlordProfile.objects.select_related("user", "customer")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(user=user) | Q(email__iexact=user.email))
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.2")
        if not allowed:
            raise PermissionDenied("You do not have permission to view landlords.")
        return qs


class LandlordDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = LandlordProfileSerializer
    required_division = "04"
    required_subsection = "04.2"
    permission_classes = [HasDivisionPermission]
    queryset = LandlordProfile.objects.select_related("user", "customer")

    def perform_destroy(self, instance):
        instance.soft_delete()


class TenantListCreateView(generics.ListCreateAPIView):
    serializer_class = TenantProfileSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["full_name", "email", "tenant_code"]

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.2"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = TenantProfile.objects.select_related("user", "customer")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(user=user) | Q(email__iexact=user.email))
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.2")
        if not allowed:
            raise PermissionDenied("You do not have permission to view tenants.")
        return qs


class TenantDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = TenantProfileSerializer
    required_division = "04"
    required_subsection = "04.2"
    permission_classes = [HasDivisionPermission]
    queryset = TenantProfile.objects.select_related("user", "customer")

    def perform_destroy(self, instance):
        instance.soft_delete()


# ---------------------------------------------------------------------------
# Applications (/api/v1/rentals/applications/)
# ---------------------------------------------------------------------------


class RentalApplicationListCreateView(generics.ListCreateAPIView):
    serializer_class = RentalApplicationSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "POST"):
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.3"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalApplication.objects.select_related("rental_property", "tenant", "reviewed_by")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(tenant__email__iexact=user.email))
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(rental_property__assigned_agent=user)
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.3")
        if not allowed:
            raise PermissionDenied("You do not have permission to view rental applications.")
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user.user_category != UserCategory.CUSTOMER_OWNER:
            allowed, _ = get_effective_division_permission(user, "04", "create", "04.3")
            if not allowed:
                raise PermissionDenied("You do not have permission to submit rental applications.")
        serializer.save()


class RentalApplicationReviewView(APIView):
    required_division = "04"
    required_subsection = "04.3"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        application = get_object_or_404(RentalApplication, pk=pk)
        serializer = RentalApplicationReviewSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        review_rental_application(
            application=application,
            new_status=serializer.validated_data["status"],
            actor=request.user,
            rejection_reason=serializer.validated_data.get("rejection_reason", ""),
        )
        return Response(RentalApplicationSerializer(application).data)


# ---------------------------------------------------------------------------
# Rental Agreements (/api/v1/rentals/agreements/)
# ---------------------------------------------------------------------------


class RentalAgreementListCreateView(generics.ListCreateAPIView):
    serializer_class = RentalAgreementSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.3"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalAgreement.objects.select_related(
            "rental_property", "landlord", "tenant"
        ).prefetch_related("history")

        if user.user_category == UserCategory.CUSTOMER_OWNER:
            qs = qs.filter(Q(tenant__user=user) | Q(landlord__user=user)).distinct()
        elif user.user_category == UserCategory.INDEPENDENT_AGENT:
            qs = qs.filter(rental_property__assigned_agent=user)
        else:
            allowed, _ = get_effective_division_permission(user, "04", "view", "04.3")
            if not allowed:
                raise PermissionDenied("You do not have permission to view rental agreements.")

        params = self.request.query_params
        if params.get("status"):
            qs = qs.filter(status=params["status"])
        if params.get("expiring_within_days"):
            try:
                days = int(params["expiring_within_days"])
                today = timezone.now().date()
                qs = qs.filter(
                    status=AgreementStatus.ACTIVE,
                    end_date__gte=today,
                    end_date__lte=today + timedelta(days=days),
                )
            except ValueError:
                pass
        return qs

    def perform_create(self, serializer):
        prop = serializer.validated_data["rental_property"]
        landlord = serializer.validated_data.get("landlord") or prop.landlord
        serializer.save(created_by=self.request.user, landlord=landlord)


class RentalAgreementDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = RentalAgreementSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.3"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalAgreement.objects.select_related("rental_property", "landlord", "tenant").prefetch_related("history")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(landlord__user=user)).distinct()
        if user.user_category == UserCategory.INDEPENDENT_AGENT:
            return qs.filter(rental_property__assigned_agent=user)
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.3")
        if not allowed:
            raise PermissionDenied("You do not have permission to view this agreement.")
        return qs

    def perform_update(self, serializer):
        if self.get_object().status == AgreementStatus.ACTIVE:
            raise ValidationError("Active rental agreements cannot be directly edited; use renewal or termination.")
        serializer.save()

    def perform_destroy(self, instance):
        instance.soft_delete()


class RentalAgreementTransitionView(APIView):
    required_division = "04"
    required_subsection = "04.3"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        agreement = get_object_or_404(RentalAgreement, pk=pk)
        serializer = RentalAgreementActionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        history = transition_rental_agreement(
            agreement=agreement,
            action=serializer.validated_data["action"],
            actor=request.user,
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(
            {
                "agreement": RentalAgreementSerializer(agreement).data,
                "history": RentalAgreementHistorySerializer(history).data,
            }
        )


# ---------------------------------------------------------------------------
# Rent Schedules, Charges, Payments & Receipts
# ---------------------------------------------------------------------------


class RentScheduleListCreateView(generics.ListCreateAPIView):
    serializer_class = RentScheduleSerializer
    required_division = "04"
    required_subsection = "04.4"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        return RentSchedule.objects.select_related("agreement")

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        schedule, charge, created = generate_monthly_rent_schedule_and_charge(
            agreement=serializer.validated_data["agreement"],
            billing_period=serializer.validated_data["billing_period"],
        )
        return Response(
            {
                "schedule": RentScheduleSerializer(schedule).data,
                "charge": RentChargeSerializer(charge).data,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class RentChargeListCreateView(generics.ListCreateAPIView):
    serializer_class = RentChargeSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.4"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentCharge.objects.select_related("agreement", "tenant", "rental_property")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(agreement__landlord__user=user)).distinct()
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.4")
        if not allowed:
            raise PermissionDenied("You do not have permission to view rent charges.")
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        return qs


class RentPaymentListCreateView(generics.ListCreateAPIView):
    serializer_class = RentPaymentSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.4"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentPayment.objects.select_related("charge", "agreement", "tenant", "receipt")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(agreement__landlord__user=user)).distinct()
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.4")
        if not allowed:
            raise PermissionDenied("You do not have permission to view rent payments.")
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        charge = serializer.validated_data.pop("charge")
        payment, created = record_rent_payment(
            charge=charge,
            validated_data=serializer.validated_data,
            actor=request.user,
        )
        return Response(
            self.get_serializer(payment).data,
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class RentReceiptListView(generics.ListAPIView):
    serializer_class = RentReceiptSerializer
    permission_classes = [IsActiveAccount]

    def get_queryset(self):
        user = self.request.user
        qs = RentReceipt.objects.select_related("payment", "charge", "tenant")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(tenant__user=user)
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.4")
        if not allowed:
            raise PermissionDenied("You do not have permission to view rent receipts.")
        return qs


# ---------------------------------------------------------------------------
# Security Deposits (/api/v1/rentals/deposits/)
# ---------------------------------------------------------------------------


class SecurityDepositListCreateView(generics.ListCreateAPIView):
    serializer_class = SecurityDepositSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.5"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = SecurityDeposit.objects.select_related("agreement", "tenant", "rental_property").prefetch_related("transactions")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(agreement__landlord__user=user)).distinct()
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.5")
        if not allowed:
            raise PermissionDenied("You do not have permission to view security deposits.")
        return qs


class SecurityDepositTransactionView(APIView):
    required_division = "04"
    required_subsection = "04.5"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        deposit = get_object_or_404(SecurityDeposit, pk=pk)
        serializer = DepositTransactionCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tx = record_deposit_transaction(
            deposit=deposit,
            transaction_type=serializer.validated_data["transaction_type"],
            amount=serializer.validated_data["amount"],
            transaction_date=serializer.validated_data["transaction_date"],
            actor=request.user,
            reason=serializer.validated_data.get("reason", ""),
            reference_no=serializer.validated_data.get("reference_no", ""),
        )
        return Response(
            {
                "deposit": SecurityDepositSerializer(deposit).data,
                "transaction": SecurityDepositTransactionSerializer(tx).data,
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# Lease Renewals (/api/v1/rentals/renewals/)
# ---------------------------------------------------------------------------


class LeaseRenewalListCreateView(generics.ListCreateAPIView):
    serializer_class = LeaseRenewalRequestSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "POST"):
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.3"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = LeaseRenewalRequest.objects.select_related("agreement", "resulting_agreement")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(agreement__tenant__user=user) | Q(agreement__landlord__user=user)).distinct()
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.3")
        if not allowed:
            raise PermissionDenied("You do not have permission to view lease renewals.")
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user.user_category != UserCategory.CUSTOMER_OWNER:
            allowed, _ = get_effective_division_permission(user, "04", "create", "04.3")
            if not allowed:
                raise PermissionDenied("You do not have permission to create lease renewal requests.")
        serializer.save(requested_by=user)


class LeaseRenewalApproveView(APIView):
    required_division = "04"
    required_subsection = "04.3"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        renewal = get_object_or_404(LeaseRenewalRequest, pk=pk)
        new_agreement = approve_lease_renewal(renewal=renewal, actor=request.user)
        return Response(
            {
                "renewal": LeaseRenewalRequestSerializer(renewal).data,
                "new_agreement": RentalAgreementSerializer(new_agreement).data,
            }
        )


# ---------------------------------------------------------------------------
# Rental Maintenance (/api/v1/rentals/maintenance/)
# ---------------------------------------------------------------------------


class RentalMaintenanceListCreateView(generics.ListCreateAPIView):
    serializer_class = RentalMaintenanceRequestSerializer

    def get_permissions(self):
        if self.request.method in ("GET", "POST"):
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.6"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = RentalMaintenanceRequest.objects.select_related(
            "rental_property", "agreement", "tenant", "landlord"
        )
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(Q(tenant__user=user) | Q(landlord__user=user)).distinct()
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.6")
        if not allowed:
            raise PermissionDenied("You do not have permission to view rental maintenance requests.")
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        if user.user_category != UserCategory.CUSTOMER_OWNER:
            allowed, _ = get_effective_division_permission(user, "04", "create", "04.6")
            if not allowed:
                raise PermissionDenied("You do not have permission to create rental maintenance requests.")
        req = serializer.save()
        sync_rental_maintenance_to_asset(req)


class RentalMaintenanceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = RentalMaintenanceRequest.objects.select_related("rental_property", "agreement", "tenant", "landlord")
    serializer_class = RentalMaintenanceRequestSerializer
    required_division = "04"
    required_subsection = "04.6"
    permission_classes = [HasDivisionPermission]

    def perform_update(self, serializer):
        req = serializer.save()
        sync_rental_maintenance_to_asset(req)

    def perform_destroy(self, instance):
        instance.soft_delete()


# ---------------------------------------------------------------------------
# Landlord Settlements & Rental Expenses (/api/v1/rentals/settlements/, /expenses/)
# ---------------------------------------------------------------------------


class LandlordSettlementListCreateView(generics.ListCreateAPIView):
    serializer_class = LandlordSettlementSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [IsActiveAccount()]
        self.required_division = "04"
        self.required_subsection = "04.7"
        return [HasDivisionPermission()]

    def get_queryset(self):
        user = self.request.user
        qs = LandlordSettlement.objects.select_related("landlord", "agreement")
        if user.user_category == UserCategory.CUSTOMER_OWNER:
            return qs.filter(landlord__user=user)
        allowed, _ = get_effective_division_permission(user, "04", "view", "04.7")
        if not allowed:
            raise PermissionDenied("You do not have permission to view landlord settlements.")
        return qs

    def create(self, request, *args, **kwargs):
        serializer = SettlementCalculateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        settlement = calculate_and_create_landlord_settlement(
            agreement=serializer.validated_data["agreement"],
            settlement_period=serializer.validated_data["settlement_period"],
            actor=request.user,
            maintenance_deductions=serializer.validated_data.get("maintenance_deductions", Decimal("0.00")),
            other_deductions=serializer.validated_data.get("other_deductions", Decimal("0.00")),
            notes=serializer.validated_data.get("notes", ""),
        )
        return Response(LandlordSettlementSerializer(settlement).data, status=status.HTTP_201_CREATED)


class LandlordSettlementMarkPaidView(APIView):
    required_division = "04"
    required_subsection = "04.7"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        settlement = get_object_or_404(LandlordSettlement, pk=pk)
        serializer = SettlementMarkPaidSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        mark_settlement_paid(
            settlement=settlement,
            settlement_date=serializer.validated_data["settlement_date"],
            payment_reference=serializer.validated_data["payment_reference"],
            actor=request.user,
        )
        return Response(LandlordSettlementSerializer(settlement).data)


class RentalExpenseListCreateView(generics.ListCreateAPIView):
    serializer_class = RentalExpenseSerializer
    required_division = "04"
    required_subsection = "04.7"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        return RentalExpense.objects.select_related("rental_property", "agreement")

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


# ---------------------------------------------------------------------------
# Rental Reports & Dashboard (/api/v1/rentals/reports/)
# ---------------------------------------------------------------------------


class RentalReportsView(APIView):
    required_division = "04"
    required_subsection = "04.1"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get(self, request):
        today = timezone.now().date()
        charges = RentCharge.objects.all()
        amount_due = charges.aggregate(total=Sum("amount_due"))["total"] or Decimal("0.00")
        late_fees = charges.aggregate(total=Sum("late_fee"))["total"] or Decimal("0.00")
        amount_received = charges.aggregate(total=Sum("amount_paid"))["total"] or Decimal("0.00")
        amount_refunded = charges.aggregate(total=Sum("amount_refunded"))["total"] or Decimal("0.00")
        amount_outstanding = max((amount_due + late_fees) - amount_received, Decimal("0.00"))

        # Distinguish company-owned rental income vs landlord-owned funds
        company_owned_rent_received = (
            RentPayment.objects.filter(
                status=RentPaymentStatus.COMPLETED,
                is_refund=False,
                agreement__rental_property__is_company_owned=True,
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )
        management_fees_earned = (
            LandlordSettlement.objects.exclude(status=SettlementStatus.CANCELLED).aggregate(
                total=Sum("management_fee_amount")
            )["total"]
            or Decimal("0.00")
        )
        landlord_payable_pending = (
            LandlordSettlement.objects.filter(status=SettlementStatus.PENDING_PAYMENT).aggregate(
                total=Sum("landlord_payable_amount")
            )["total"]
            or Decimal("0.00")
        )

        deposits = SecurityDeposit.objects.all()
        deposit_balance_total = sum((d.deposit_balance for d in deposits), Decimal("0.00"))

        paid_expenses = (
            RentalExpense.objects.filter(payment_status=ExpensePaymentStatus.PAID).aggregate(
                total=Sum("amount")
            )["total"]
            or Decimal("0.00")
        )
        pending_expenses = (
            RentalExpense.objects.filter(
                payment_status__in=[ExpensePaymentStatus.PENDING, ExpensePaymentStatus.APPROVED]
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )

        return Response(
            {
                "total_rental_properties": RentalProperty.objects.count(),
                "available_rental_properties": RentalProperty.objects.filter(
                    rental_status=RentalPropertyStatus.AVAILABLE
                ).count(),
                "occupied_properties": RentalProperty.objects.filter(
                    rental_status=RentalPropertyStatus.OCCUPIED
                ).count(),
                "active_tenants": TenantProfile.objects.filter(status=TenantStatus.ACTIVE).count(),
                "active_landlords": LandlordProfile.objects.filter(status=LandlordStatus.ACTIVE).count(),
                "active_rental_agreements": RentalAgreement.objects.filter(
                    status=AgreementStatus.ACTIVE
                ).count(),
                "upcoming_lease_expiries_30d": RentalAgreement.objects.filter(
                    status=AgreementStatus.ACTIVE,
                    end_date__gte=today,
                    end_date__lte=today + timedelta(days=30),
                ).count(),
                "overdue_charges_count": charges.filter(
                    Q(status=ChargeStatus.OVERDUE)
                    | Q(status__in=[ChargeStatus.PENDING, ChargeStatus.PARTIALLY_PAID], due_date__lt=today)
                ).count(),
                "financial_summary": {
                    "amount_due": amount_due + late_fees,
                    "amount_received": amount_received,
                    "amount_outstanding": amount_outstanding,
                    "amount_refunded": amount_refunded,
                    "deposit_balance": deposit_balance_total,
                    "landlord_payable_amount": landlord_payable_pending,
                    "company_rental_revenue": company_owned_rent_received + management_fees_earned,
                },
                "rental_maintenance_requests": RentalMaintenanceRequest.objects.count(),
                "rental_expenses": {
                    "paid_total": paid_expenses,
                    "pending_total": pending_expenses,
                },
            }
        )
