from django.contrib import admin

from apps.assets.models import (
    AssetDocument,
    AssetMaintenanceRecord,
    AssetStatusHistory,
    PropertyAcquisition,
    PropertyAsset,
    PropertyValuation,
)

admin.site.register(PropertyAsset)
admin.site.register(PropertyAcquisition)
admin.site.register(PropertyValuation)
admin.site.register(AssetDocument)
admin.site.register(AssetMaintenanceRecord)
admin.site.register(AssetStatusHistory)
