from django.urls import path

from apps.crm.views import (
    CustomerProfileDetailView,
    CustomerProfileListCreateView,
    EnquiryDetailView,
    EnquiryListCreateView,
    EnquiryReviewView,
    SalesSupportEnquiryCreateView,
)

urlpatterns = [
    # Simplified Division 03: ONLY Enquiry Management & Customer Management
    path("enquiries/", EnquiryListCreateView.as_view(), name="crm-enquiries"),
    path("enquiries/support/", SalesSupportEnquiryCreateView.as_view(), name="crm-enquiries-support"),
    path("enquiries/<int:pk>/", EnquiryDetailView.as_view(), name="crm-enquiry-detail"),
    path("enquiries/<int:pk>/review/", EnquiryReviewView.as_view(), name="crm-enquiry-review"),
    path("customers/", CustomerProfileListCreateView.as_view(), name="crm-customers"),
    path("customers/<int:pk>/", CustomerProfileDetailView.as_view(), name="crm-customer-detail"),
]
