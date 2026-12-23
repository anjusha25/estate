from django.urls import path

from apps.assets.views import (
    AssetDocumentListCreateView,
    AssetDocumentVerifyView,
    AssetMaintenanceDetailView,
    AssetMaintenanceListCreateView,
    AssetPortfolioReportView,
    AssetStatusHistoryListView,
    PropertyAcquisitionDetailView,
    PropertyAcquisitionListCreateView,
    PropertyAcquisitionVerifyView,
    PropertyAssetDetailView,
    PropertyAssetListCreateView,
    PropertyAssetStatusUpdateView,
    PropertyValuationListCreateView,
)

urlpatterns = [
    path("portfolio/", PropertyAssetListCreateView.as_view(), name="assets-portfolio"),
    path("portfolio/<int:pk>/", PropertyAssetDetailView.as_view(), name="assets-portfolio-detail"),
    path("portfolio/<int:pk>/status/", PropertyAssetStatusUpdateView.as_view(), name="assets-portfolio-status"),
    path("acquisitions/", PropertyAcquisitionListCreateView.as_view(), name="assets-acquisitions"),
    path("acquisitions/<int:pk>/", PropertyAcquisitionDetailView.as_view(), name="assets-acquisition-detail"),
    path("acquisitions/<int:pk>/verify/", PropertyAcquisitionVerifyView.as_view(), name="assets-acquisition-verify"),
    path("valuations/", PropertyValuationListCreateView.as_view(), name="assets-valuations"),
    path("documents/", AssetDocumentListCreateView.as_view(), name="assets-documents"),
    path("documents/<int:pk>/verify/", AssetDocumentVerifyView.as_view(), name="assets-document-verify"),
    path("maintenance/", AssetMaintenanceListCreateView.as_view(), name="assets-maintenance"),
    path("maintenance/<int:pk>/", AssetMaintenanceDetailView.as_view(), name="assets-maintenance-detail"),
    path("history/", AssetStatusHistoryListView.as_view(), name="assets-history"),
    path("reports/", AssetPortfolioReportView.as_view(), name="assets-reports"),
]
