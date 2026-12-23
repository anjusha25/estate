from django.contrib import admin

from apps.crm.models import (
    CRMSiteVisit,
    CustomerInteraction,
    CustomerProfile,
    FollowUp,
    Lead,
    PipelineStageHistory,
    SalesPipelineOpportunity,
    SalesRecord,
)

admin.site.register(CustomerProfile)
admin.site.register(Lead)
admin.site.register(SalesPipelineOpportunity)
admin.site.register(PipelineStageHistory)
admin.site.register(FollowUp)
admin.site.register(CRMSiteVisit)
admin.site.register(SalesRecord)
admin.site.register(CustomerInteraction)
