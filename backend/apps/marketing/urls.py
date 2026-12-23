from django.urls import path

from apps.marketing.simple_api import (
    SimpleCampaignDetailView,
    SimpleCampaignListCreateView,
    SimpleMarketingEnquiryListCreateView,
)

urlpatterns = [
    # Simplified Marketing (ONLY 2 sections): Campaigns & Advertisements + Enquiries (CRM-integrated)
    path("campaigns/", SimpleCampaignListCreateView.as_view(), name="marketing-campaigns"),
    path("campaigns/<int:pk>/", SimpleCampaignDetailView.as_view(), name="marketing-campaign-detail"),
    path("enquiries/", SimpleMarketingEnquiryListCreateView.as_view(), name="marketing-enquiries"),
]
