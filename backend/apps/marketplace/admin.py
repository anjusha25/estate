from django.contrib import admin

from apps.marketplace.models import (
    FeaturedListingPromotion,
    ListingApprovalHistory,
    PropertyActivityLog,
    PropertyCategory,
    PropertyDocument,
    PropertyEnquiry,
    PropertyFavourite,
    PropertyImage,
    PropertyListing,
    PropertyVisitRequest,
)

admin.site.register(PropertyCategory)
admin.site.register(PropertyListing)
admin.site.register(PropertyImage)
admin.site.register(PropertyDocument)
admin.site.register(ListingApprovalHistory)
admin.site.register(FeaturedListingPromotion)
admin.site.register(PropertyEnquiry)
admin.site.register(PropertyVisitRequest)
admin.site.register(PropertyFavourite)
admin.site.register(PropertyActivityLog)
