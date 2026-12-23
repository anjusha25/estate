from django.urls import path

from apps.accounts.views import (
    UserDetailUpdateView,
    UserListCreateView,
    UserStatusUpdateView,
)

urlpatterns = [
    path("", UserListCreateView.as_view(), name="user-list-create"),
    path("<int:pk>/", UserDetailUpdateView.as_view(), name="user-detail-update"),
    path("<int:pk>/status/", UserStatusUpdateView.as_view(), name="user-status-update"),
]
