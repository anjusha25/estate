from django.urls import path

from apps.administration.simple_api import (
    SimpleEmployeeDetailView,
    SimpleEmployeeListCreateView,
)
from apps.administration.views import (
    PlatformAuditLogListView,
    PlatformEmployeeListCreateView,
    PlatformSettingListCreateView,
)

urlpatterns = [
    # Platform Owner boundary endpoints (non-HR)
    path("platform/settings/", PlatformSettingListCreateView.as_view(), name="admin-platform-settings"),
    path("platform/employees/", PlatformEmployeeListCreateView.as_view(), name="admin-platform-employees"),
    path("platform/audit-logs/", PlatformAuditLogListView.as_view(), name="admin-platform-audit-logs"),

    # Simplified Administration: Employee Management ONLY
    # (All HR endpoints: documents, attendance, leave-types, leaves, payroll, performance REMOVED)
    path("hr/employees/", SimpleEmployeeListCreateView.as_view(), name="admin-hr-employees"),
    path("hr/employees/<int:pk>/", SimpleEmployeeDetailView.as_view(), name="admin-hr-employee-detail"),
]
