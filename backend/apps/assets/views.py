import csv
from decimal import Decimal

from django.db.models import Count, Sum
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import filters, generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import RecordScope
from apps.accounts.permissions import HasDivisionPermission
from apps.assets.models import (
    AssetDocument,
    AssetMaintenanceRecord,
    AssetOwnershipType,
    AssetStatus,
    AssetStatusHistory,
    ExpensePaymentStatus,
    PropertyAcquisition,
    PropertyAsset,
    PropertyValuation,
)
from apps.assets.serializers import (
    AssetDocumentSerializer,
    AssetMaintenanceRecordSerializer,
    AssetStatusHistorySerializer,
    AssetStatusUpdateSerializer,
    PropertyAcquisitionSerializer,
    PropertyAssetDetailSerializer,
    PropertyAssetSerializer,
    PropertyValuationSerializer,
    VerifyAcquisitionSerializer,
    VerifyAssetDocumentSerializer,
)
from apps.assets.services import (
    record_asset_valuation,
    update_asset_status,
    verify_and_complete_acquisition,
    verify_asset_document,
)


class PropertyAssetListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyAssetSerializer
    required_division = "02"
    required_subsection = "02.1"
    permission_classes = [HasDivisionPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "reference_number", "location", "city", "district"]
    ordering_fields = ["acquisition_cost", "current_valuation", "acquisition_date", "created_at"]

    def get_queryset(self):
        qs = PropertyAsset.objects.select_related("managed_by", "linked_listing")
        rec_scope = getattr(self.request, "effective_record_scope", None)
        if rec_scope == RecordScope.ASSIGNED:
            qs = qs.filter(managed_by=self.request.user)

        params = self.request.query_params
        if params.get("ownership_type"):
            qs = qs.filter(ownership_type=params["ownership_type"])
        if params.get("asset_status"):
            qs = qs.filter(asset_status=params["asset_status"])
        if params.get("category_group"):
            qs = qs.filter(category_group=params["category_group"])
        if params.get("city"):
            qs = qs.filter(city__icontains=params["city"])
        return qs

    def perform_create(self, serializer):
        asset = serializer.save(managed_by=serializer.validated_data.get("managed_by") or self.request.user)
        AssetStatusHistory.objects.create(
            asset=asset,
            previous_status="",
            new_status=asset.asset_status,
            reason="Asset portfolio record created.",
            changed_by=self.request.user,
        )


class PropertyAssetDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = PropertyAsset.objects.select_related("managed_by", "linked_listing").prefetch_related(
        "acquisitions",
        "valuations",
        "documents",
        "maintenance_records",
        "status_history",
    )
    required_division = "02"
    required_subsection = "02.1"
    permission_classes = [HasDivisionPermission]

    def get_serializer_class(self):
        if self.request.method == "GET":
            return PropertyAssetDetailSerializer
        return PropertyAssetSerializer

    def perform_destroy(self, instance):
        instance.asset_status = AssetStatus.INACTIVE
        instance.save(update_fields=["asset_status", "updated_at"])
        instance.soft_delete()


class PropertyAssetStatusUpdateView(APIView):
    required_division = "02"
    required_subsection = "02.6"
    required_action = "edit"
    permission_classes = [HasDivisionPermission]

    def patch(self, request, pk: int):
        asset = get_object_or_404(PropertyAsset, pk=pk)
        serializer = AssetStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        history = update_asset_status(
            asset=asset,
            new_status=serializer.validated_data["asset_status"],
            actor=request.user,
            reason=serializer.validated_data.get("reason", ""),
        )
        return Response(
            {
                "asset": PropertyAssetSerializer(asset).data,
                "history": AssetStatusHistorySerializer(history).data,
            }
        )


class PropertyAcquisitionListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyAcquisitionSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "02"
    required_subsection = "02.2"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        qs = PropertyAcquisition.objects.select_related("asset", "verified_by")
        transfer_status = self.request.query_params.get("transfer_status")
        if transfer_status:
            qs = qs.filter(transfer_status=transfer_status)
        return qs


class PropertyAcquisitionDetailView(generics.RetrieveUpdateAPIView):
    queryset = PropertyAcquisition.objects.select_related("asset", "verified_by")
    serializer_class = PropertyAcquisitionSerializer
    required_division = "02"
    required_subsection = "02.2"
    permission_classes = [HasDivisionPermission]


class PropertyAcquisitionVerifyView(APIView):
    required_division = "02"
    required_subsection = "02.2"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def post(self, request, pk: int):
        acquisition = get_object_or_404(PropertyAcquisition, pk=pk)
        serializer = VerifyAcquisitionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        asset = verify_and_complete_acquisition(
            acquisition=acquisition,
            actor=request.user,
            notes=serializer.validated_data.get("notes", ""),
        )
        return Response(
            {
                "acquisition": PropertyAcquisitionSerializer(acquisition).data,
                "asset": PropertyAssetSerializer(asset).data,
            },
            status=status.HTTP_200_OK,
        )


class PropertyValuationListCreateView(generics.ListCreateAPIView):
    serializer_class = PropertyValuationSerializer
    required_division = "02"
    required_subsection = "02.3"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        qs = PropertyValuation.objects.select_related("asset", "recorded_by")
        asset_id = self.request.query_params.get("asset_id")
        if asset_id:
            qs = qs.filter(asset_id=asset_id)
        return qs

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        asset = serializer.validated_data.pop("asset")
        valuation = record_asset_valuation(
            asset=asset,
            validated_data=serializer.validated_data,
            actor=request.user,
        )
        return Response(self.get_serializer(valuation).data, status=status.HTTP_201_CREATED)


class AssetDocumentListCreateView(generics.ListCreateAPIView):
    serializer_class = AssetDocumentSerializer
    parser_classes = [MultiPartParser, FormParser, JSONParser]
    required_division = "02"
    required_subsection = "02.4"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        qs = AssetDocument.objects.select_related("asset", "uploaded_by", "verified_by")
        asset_id = self.request.query_params.get("asset_id")
        if asset_id:
            qs = qs.filter(asset_id=asset_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)


class AssetDocumentVerifyView(APIView):
    required_division = "02"
    required_subsection = "02.4"
    required_action = "approve"
    permission_classes = [HasDivisionPermission]

    def patch(self, request, pk: int):
        doc = get_object_or_404(AssetDocument, pk=pk)
        serializer = VerifyAssetDocumentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        verify_asset_document(
            document=doc,
            new_status=serializer.validated_data["verification_status"],
            actor=request.user,
        )
        return Response(AssetDocumentSerializer(doc).data)


class AssetMaintenanceListCreateView(generics.ListCreateAPIView):
    serializer_class = AssetMaintenanceRecordSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "02"
    required_subsection = "02.5"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        qs = AssetMaintenanceRecord.objects.select_related("asset", "assigned_staff")
        params = self.request.query_params
        if params.get("asset_id"):
            qs = qs.filter(asset_id=params["asset_id"])
        if params.get("payment_status"):
            qs = qs.filter(payment_status=params["payment_status"])
        if params.get("maintenance_status"):
            qs = qs.filter(maintenance_status=params["maintenance_status"])
        return qs


class AssetMaintenanceDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = AssetMaintenanceRecord.objects.select_related("asset", "assigned_staff")
    serializer_class = AssetMaintenanceRecordSerializer
    required_division = "02"
    required_subsection = "02.5"
    permission_classes = [HasDivisionPermission]

    def perform_destroy(self, instance):
        instance.soft_delete()


class AssetStatusHistoryListView(generics.ListAPIView):
    serializer_class = AssetStatusHistorySerializer
    required_division = "02"
    required_subsection = "02.6"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get_queryset(self):
        qs = AssetStatusHistory.objects.select_related("asset", "changed_by")
        asset_id = self.request.query_params.get("asset_id")
        if asset_id:
            qs = qs.filter(asset_id=asset_id)
        return qs


class AssetPortfolioReportView(APIView):
    required_division = "02"
    required_subsection = "02.1"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get(self, request):
        assets = PropertyAsset.objects.all()
        maintenance = AssetMaintenanceRecord.objects.all()

        params = request.query_params
        if params.get("category_group"):
            assets = assets.filter(category_group=params["category_group"])
            maintenance = maintenance.filter(asset__category_group=params["category_group"])
        if params.get("city"):
            assets = assets.filter(city__icontains=params["city"])
            maintenance = maintenance.filter(asset__city__icontains=params["city"])
        if params.get("asset_status"):
            assets = assets.filter(asset_status=params["asset_status"])
        if params.get("date_from"):
            assets = assets.filter(acquisition_date__gte=params["date_from"])
        if params.get("date_to"):
            assets = assets.filter(acquisition_date__lte=params["date_to"])

        if params.get("export") == "csv":
            response = HttpResponse(content_type="text/csv; charset=utf-8")
            response["Content-Disposition"] = 'attachment; filename="keystone_property_portfolio_inr.csv"'
            writer = csv.writer(response)
            writer.writerow([
                "Asset ID",
                "Property Name",
                "Property Type",
                "Ownership Type",
                "Location",
                "City",
                "State",
                "Area (sqft)",
                "Acquisition Date",
                "Acquisition Cost (INR)",
                "Current Valuation (INR)",
                "Status",
            ])
            for a in assets.order_by("-created_at"):
                writer.writerow([
                    a.reference_number,
                    a.title,
                    a.category_group,
                    a.ownership_type,
                    a.location,
                    a.city,
                    a.state,
                    a.area_sqft or "",
                    a.acquisition_date or "",
                    a.acquisition_cost or "0.00",
                    a.current_valuation or "0.00",
                    a.asset_status,
                ])
            return response

        paid_maintenance = (
            maintenance.filter(payment_status=ExpensePaymentStatus.PAID).aggregate(
                total=Sum("amount")
            )["total"]
            or Decimal("0.00")
        )
        pending_maintenance = (
            maintenance.filter(
                payment_status__in=[ExpensePaymentStatus.PENDING, ExpensePaymentStatus.APPROVED]
            ).aggregate(total=Sum("amount"))["total"]
            or Decimal("0.00")
        )

        by_category_group = list(
            assets.values("category_group")
            .annotate(
                count=Count("id"),
                acquisition_total=Sum("acquisition_cost"),
                valuation_total=Sum("current_valuation"),
            )
            .order_by("category_group")
        )
        by_city = list(
            assets.values("city")
            .annotate(
                count=Count("id"),
                valuation_total=Sum("current_valuation"),
            )
            .order_by("-count")
        )
        by_status = list(
            assets.values("asset_status").annotate(count=Count("id")).order_by("asset_status")
        )

        return Response(
            {
                "currency": "INR",
                "total_property_assets": assets.count(),
                "owned_properties": assets.filter(
                    ownership_type__in=[
                        AssetOwnershipType.COMPANY_OWNED,
                        AssetOwnershipType.COMPANY_ACQUIRED,
                    ]
                ).count(),
                "managed_properties": assets.filter(
                    ownership_type__in=[
                        AssetOwnershipType.COMPANY_MANAGED,
                        AssetOwnershipType.EXTERNAL_MANAGED,
                    ]
                ).count(),
                "available_properties": assets.filter(
                    asset_status__in=[AssetStatus.ACTIVE, AssetStatus.VACANT]
                ).count(),
                "occupied_properties": assets.filter(asset_status=AssetStatus.OCCUPIED).count(),
                "properties_under_maintenance": assets.filter(
                    asset_status=AssetStatus.UNDER_MAINTENANCE
                ).count(),
                "vacant_properties": assets.filter(asset_status=AssetStatus.VACANT).count(),
                "total_acquisition_value": assets.aggregate(total=Sum("acquisition_cost"))["total"]
                or Decimal("0.00"),
                "latest_recorded_valuation_total": assets.aggregate(total=Sum("current_valuation"))["total"]
                or Decimal("0.00"),
                "maintenance_expenses": {
                    "paid_total": paid_maintenance,
                    "pending_total": pending_maintenance,
                    "total_records": maintenance.count(),
                },
                "by_category_group": by_category_group,
                "by_city": by_city,
                "by_status": by_status,
            }
        )
