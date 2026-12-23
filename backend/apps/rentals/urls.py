from django.urls import path

from apps.rentals.simple_api import (
    MoveToAvailableView,
    MoveToOccupiedView,
    SimpleRentalPropertyDetailView,
    SimpleRentalPropertyListCreateView,
    UpdateOccupancyView,
)

urlpatterns = [
    # Simplified Division 04: ONLY Available Properties <-> Occupied Properties
    path("properties/", SimpleRentalPropertyListCreateView.as_view(), name="rentals-properties"),
    path("properties/<int:pk>/", SimpleRentalPropertyDetailView.as_view(), name="rentals-property-detail"),
    path("properties/<int:pk>/move-to-occupied/", MoveToOccupiedView.as_view(), name="rentals-move-to-occupied"),
    path("properties/<int:pk>/move-to-available/", MoveToAvailableView.as_view(), name="rentals-move-to-available"),
    path("properties/<int:pk>/update-occupancy/", UpdateOccupancyView.as_view(), name="rentals-update-occupancy"),
]
