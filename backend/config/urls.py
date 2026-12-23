from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)

urlpatterns = [
    path("admin/", admin.site.urls),
    # OpenAPI 3.0 Documentation
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-swagger-ui"),
    path("api/v1/redoc/", SpectacularRedocView.as_view(url_name="api-schema"), name="api-redoc"),
    # Core, Auth, Users & RBAC
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/users/", include("apps.accounts.user_urls")),
    path("api/v1/permissions/", include("apps.accounts.permission_urls")),
    # Central API routing for the 7 final business divisions
    path("api/v1/marketplace/", include("apps.marketplace.urls")),
    path("api/v1/assets/", include("apps.assets.urls")),
    path("api/v1/crm/", include("apps.crm.urls")),
    path("api/v1/rentals/", include("apps.rentals.urls")),
    path("api/v1/finance/", include("apps.finance.urls")),
    path("api/v1/marketing/", include("apps.marketing.urls")),
    path("api/v1/administration/", include("apps.administration.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
