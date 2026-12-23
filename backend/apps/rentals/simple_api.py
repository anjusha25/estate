"""
Simplified Division 04 API:
- Available Properties
- Occupied Properties
Workflow: Add Rental Property -> Available -> Move to Occupied -> Occupied -> Move Back to Available (preserving history)
"""

from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, serializers, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RecordScope, UserCategory
from apps.accounts.permissions import HasDivisionPermission, IsActiveAccount
from apps.rentals.models import (
    RentalOccupancyHistory,
    RentalProperty,
    RentalPropertyStatus,
)


class RentalOccupancyHistorySerializer(serializers.ModelSerializer):
    performed_by_email = serializers.EmailField(source="performed_by.email", read_only=True)

    class Meta:
        model = RentalOccupancyHistory
        fields = [
            "id",
            "action",
            "previous_status",
            "new_status",
            "tenant_name",
            "tenant_phone",
            "tenant_email",
            "start_date",
            "end_date",
            "agreed_monthly_rent",
            "deposit_received",
            "agreement_reference",
            "remarks",
            "performed_by_email",
            "created_at",
        ]


class SimpleRentalPropertySerializer(serializers.ModelSerializer):
    occupancy_history = RentalOccupancyHistorySerializer(many=True, read_only=True)
    occupied_by_staff_email = serializers.EmailField(source="occupied_by_staff.email", read_only=True)
    asset_reference = serializers.CharField(source="asset.reference_number", read_only=True)

    class Meta:
        model = RentalProperty
        fields = [
            "id",
            "reference_number",
            "listing",
            "asset",
            "asset_reference",
            "is_company_owned",
            "title",
            "category_group",
            "location",
            "address",
            "city",
            "description",
            "area_size",
            "monthly_rent",
            "security_deposit",
            "available_date",
            "rental_terms",
            "remarks",
            "owner_name",
            "owner_phone",
            "owner_email",
            "ownership_details",
            "rental_status",
            "current_tenant_name",
            "current_tenant_phone",
            "current_tenant_email",
            "occupancy_start_date",
            "occupancy_end_date",
            "agreed_monthly_rent",
            "deposit_received",
            "agreement_reference",
            "agreement_document",
            "occupancy_remarks",
            "occupied_by_staff_email",
            "occupied_at",
            "occupancy_history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "rental_status",
            "occupied_by_staff_email",
            "occupied_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        # Third-party-owned properties must NOT be registered as linked company-owned assets
        is_company_owned = attrs.get(
            "is_company_owned",
            getattr(self.instance, "is_company_owned", False),
        )
        asset = attrs.get("asset", getattr(self.instance, "asset", None))
        if not is_company_owned and asset is not None:
            raise serializers.ValidationError(
                {"asset": "Third-party-owned rental properties cannot be linked to a company-owned Asset ID."}
            )
        return attrs


class PublicRentalPropertySerializer(serializers.ModelSerializer):
    """
    Customer-safe serializer for AVAILABLE rentals only.
    NEVER exposes tenant details, owner contact/ownership info, internal remarks,
    agreements, occupancy history, or asset links.
    """

    images = serializers.SerializerMethodField()

    class Meta:
        model = RentalProperty
        fields = [
            "id",
            "reference_number",
            "title",
            "category_group",
            "location",
            "city",
            "description",
            "area_size",
            "monthly_rent",
            "security_deposit",
            "available_date",
            "rental_terms",
            "rental_status",
            "images",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_images(self, obj):
        listing = obj.listing
        if not listing:
            return []
        request = self.context.get("request")
        out = []
        for img in listing.images.all():
            url = img.image.url if img.image else ""
            if request and url:
                url = request.build_absolute_uri(url)
            out.append({"id": img.id, "image": url, "caption": img.caption, "is_primary": img.is_primary})
        return out


class MoveToOccupiedSerializer(serializers.Serializer):
    tenant_name = serializers.CharField(max_length=200)
    tenant_phone = serializers.CharField(max_length=30)
    tenant_email = serializers.EmailField(required=False, allow_blank=True, default="")
    occupancy_start_date = serializers.DateField()
    occupancy_end_date = serializers.DateField(required=False, allow_null=True, default=None)
    agreed_monthly_rent = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    deposit_received = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, allow_null=True, default=None
    )
    agreement_reference = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    agreement_document = serializers.FileField(required=False, allow_null=True)
    occupancy_remarks = serializers.CharField(required=False, allow_blank=True, default="")


class UpdateOccupancySerializer(serializers.Serializer):
    tenant_name = serializers.CharField(max_length=200, required=False)
    tenant_phone = serializers.CharField(max_length=30, required=False)
    tenant_email = serializers.EmailField(required=False, allow_blank=True)
    occupancy_start_date = serializers.DateField(required=False)
    occupancy_end_date = serializers.DateField(required=False, allow_null=True)
    agreed_monthly_rent = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    deposit_received = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    agreement_reference = serializers.CharField(max_length=100, required=False, allow_blank=True)
    occupancy_remarks = serializers.CharField(required=False, allow_blank=True)


class MoveToAvailableSerializer(serializers.Serializer):
    end_date = serializers.DateField(required=False, allow_null=True)
    remarks = serializers.CharField(required=False, allow_blank=True, default="")


class SimpleRentalPropertyListCreateView(generics.ListCreateAPIView):
    serializer_class = SimpleRentalPropertySerializer
    required_division = "04"
    required_subsection = "04.1"
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "reference_number",
        "title",
        "location",
        "city",
        "owner_name",
        "current_tenant_name",
        "current_tenant_phone",
    ]
    ordering_fields = ["created_at", "monthly_rent", "agreed_monthly_rent", "available_date"]

    def _is_customer(self):
        return getattr(self.request.user, "user_category", None) == UserCategory.CUSTOMER_OWNER

    def get_serializer_class(self):
        if self.request.method == "GET" and self._is_customer():
            return PublicRentalPropertySerializer
        return SimpleRentalPropertySerializer

    def get_permissions(self):
        if self.request.method == "GET" and self._is_customer():
            return [IsActiveAccount()]
        return [HasDivisionPermission()]

    def get_queryset(self):
        qs = RentalProperty.objects.select_related("asset", "occupied_by_staff", "listing").prefetch_related(
            "occupancy_history", "occupancy_history__performed_by", "listing__images"
        )
        if self._is_customer():
            # Customers may browse ONLY currently available rentals (live status check)
            return qs.filter(rental_status=RentalPropertyStatus.AVAILABLE).order_by("-created_at")
        rec_scope = getattr(self.request, "effective_record_scope", None)
        if rec_scope == RecordScope.ASSIGNED:
            qs = qs.filter(assigned_employee=self.request.user)

        params = self.request.query_params
        if params.get("rental_status"):
            qs = qs.filter(rental_status=params["rental_status"])
        if params.get("category_group"):
            qs = qs.filter(category_group=params["category_group"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        if params.get("location"):
            qs = qs.filter(location__icontains=params["location"])
        if params.get("min_rent"):
            qs = qs.filter(monthly_rent__gte=params["min_rent"])
        if params.get("max_rent"):
            qs = qs.filter(monthly_rent__lte=params["max_rent"])
        return qs

    def perform_create(self, serializer):
        prop = serializer.save(
            rental_status=RentalPropertyStatus.AVAILABLE,
            assigned_employee=self.request.user if self.request.user.is_company_staff else None,
        )
        RentalOccupancyHistory.objects.create(
            rental_property=prop,
            action="property_created",
            previous_status="",
            new_status=RentalPropertyStatus.AVAILABLE,
            remarks="Rental property added to Available Properties.",
            performed_by=self.request.user,
        )


class SimpleRentalPropertyDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = RentalProperty.objects.select_related("asset", "occupied_by_staff").prefetch_related(
        "occupancy_history", "occupancy_history__performed_by"
    )
    serializer_class = SimpleRentalPropertySerializer
    required_division = "04"
    required_subsection = "04.1"
    permission_classes = [HasDivisionPermission]

    def perform_destroy(self, instance):
        if instance.rental_status == RentalPropertyStatus.OCCUPIED:
            raise ValidationError("Occupied properties cannot be deleted. Move back to Available first.")
        instance.soft_delete()


class MoveToOccupiedView(APIView):
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "04"
    required_subsection = "04.1"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    @transaction.atomic
    def post(self, request, pk: int):
        if request.user.user_category == UserCategory.CUSTOMER_OWNER:
            raise PermissionDenied("Customers cannot change property occupancy status.")
        prop = get_object_or_404(RentalProperty.objects.select_for_update(), pk=pk)
        if prop.rental_status == RentalPropertyStatus.OCCUPIED:
            raise ValidationError("This property is already marked as Occupied.")

        serializer = MoveToOccupiedSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        prev_status = prop.rental_status
        prop.rental_status = RentalPropertyStatus.OCCUPIED
        prop.current_tenant_name = data["tenant_name"].strip()
        prop.current_tenant_phone = data["tenant_phone"].strip()
        prop.current_tenant_email = data.get("tenant_email", "").strip()
        prop.occupancy_start_date = data["occupancy_start_date"]
        prop.occupancy_end_date = data.get("occupancy_end_date")
        prop.agreed_monthly_rent = data["agreed_monthly_rent"]
        prop.deposit_received = data.get("deposit_received")
        prop.agreement_reference = data.get("agreement_reference", "").strip()
        if data.get("agreement_document"):
            prop.agreement_document = data["agreement_document"]
        prop.occupancy_remarks = data.get("occupancy_remarks", "").strip()
        prop.occupied_by_staff = request.user
        prop.occupied_at = timezone.now()
        prop.save()

        RentalOccupancyHistory.objects.create(
            rental_property=prop,
            action="moved_to_occupied",
            previous_status=prev_status,
            new_status=RentalPropertyStatus.OCCUPIED,
            tenant_name=prop.current_tenant_name,
            tenant_phone=prop.current_tenant_phone,
            tenant_email=prop.current_tenant_email,
            start_date=prop.occupancy_start_date,
            end_date=prop.occupancy_end_date,
            agreed_monthly_rent=prop.agreed_monthly_rent,
            deposit_received=prop.deposit_received,
            agreement_reference=prop.agreement_reference,
            remarks=prop.occupancy_remarks or "Moved from Available to Occupied.",
            performed_by=request.user,
        )
        return Response(SimpleRentalPropertySerializer(prop).data, status=status.HTTP_200_OK)


class UpdateOccupancyView(APIView):
    required_division = "04"
    required_subsection = "04.2"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    @transaction.atomic
    def patch(self, request, pk: int):
        prop = get_object_or_404(RentalProperty.objects.select_for_update(), pk=pk)
        if prop.rental_status != RentalPropertyStatus.OCCUPIED:
            raise ValidationError("Only occupied properties can update occupancy details.")
        serializer = UpdateOccupancySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        mapping = {
            "tenant_name": "current_tenant_name",
            "tenant_phone": "current_tenant_phone",
            "tenant_email": "current_tenant_email",
            "occupancy_start_date": "occupancy_start_date",
            "occupancy_end_date": "occupancy_end_date",
            "agreed_monthly_rent": "agreed_monthly_rent",
            "deposit_received": "deposit_received",
            "agreement_reference": "agreement_reference",
            "occupancy_remarks": "occupancy_remarks",
        }
        for src, dst in mapping.items():
            if src in data:
                setattr(prop, dst, data[src])
        prop.save()

        RentalOccupancyHistory.objects.create(
            rental_property=prop,
            action="occupancy_updated",
            previous_status=RentalPropertyStatus.OCCUPIED,
            new_status=RentalPropertyStatus.OCCUPIED,
            tenant_name=prop.current_tenant_name,
            tenant_phone=prop.current_tenant_phone,
            tenant_email=prop.current_tenant_email,
            start_date=prop.occupancy_start_date,
            end_date=prop.occupancy_end_date,
            agreed_monthly_rent=prop.agreed_monthly_rent,
            deposit_received=prop.deposit_received,
            agreement_reference=prop.agreement_reference,
            remarks=prop.occupancy_remarks or "Occupancy details updated.",
            performed_by=request.user,
        )
        return Response(SimpleRentalPropertySerializer(prop).data, status=status.HTTP_200_OK)


class MoveToAvailableView(APIView):
    required_division = "04"
    required_subsection = "04.2"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    @transaction.atomic
    def post(self, request, pk: int):
        if request.user.user_category == UserCategory.CUSTOMER_OWNER:
            raise PermissionDenied("Customers cannot change property occupancy status.")
        prop = get_object_or_404(RentalProperty.objects.select_for_update(), pk=pk)
        if prop.rental_status != RentalPropertyStatus.OCCUPIED:
            raise ValidationError("Only occupied properties can be moved back to Available.")

        serializer = MoveToAvailableSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        end_date = serializer.validated_data.get("end_date") or timezone.now().date()
        remarks = serializer.validated_data.get("remarks", "").strip()

        # Archive current occupancy into history BEFORE resetting current fields
        RentalOccupancyHistory.objects.create(
            rental_property=prop,
            action="moved_to_available",
            previous_status=RentalPropertyStatus.OCCUPIED,
            new_status=RentalPropertyStatus.AVAILABLE,
            tenant_name=prop.current_tenant_name,
            tenant_phone=prop.current_tenant_phone,
            tenant_email=prop.current_tenant_email,
            start_date=prop.occupancy_start_date,
            end_date=end_date,
            agreed_monthly_rent=prop.agreed_monthly_rent,
            deposit_received=prop.deposit_received,
            agreement_reference=prop.agreement_reference,
            remarks=remarks or "Occupancy ended; property returned to Available Properties.",
            performed_by=request.user,
        )

        prop.rental_status = RentalPropertyStatus.AVAILABLE
        prop.current_tenant_name = ""
        prop.current_tenant_phone = ""
        prop.current_tenant_email = ""
        prop.occupancy_start_date = None
        prop.occupancy_end_date = None
        prop.agreed_monthly_rent = None
        prop.deposit_received = None
        prop.agreement_reference = ""
        prop.occupancy_remarks = ""
        prop.available_date = end_date
        prop.save()

        return Response(SimpleRentalPropertySerializer(prop).data, status=status.HTTP_200_OK)
