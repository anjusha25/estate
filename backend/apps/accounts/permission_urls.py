from django.urls import path

from apps.accounts.views import (
    PermissionCatalogView,
    PermissionCheckView,
    PermissionDetailView,
    PermissionListCreateView,
)

urlpatterns = [
    path("", PermissionListCreateView.as_view(), name="permission-list-create"),
    path("catalog/", PermissionCatalogView.as_view(), name="permission-catalog"),
    path("check/", PermissionCheckView.as_view(), name="permission-check"),
    path("<int:pk>/", PermissionDetailView.as_view(), name="permission-detail"),
]
