from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import FileResponse, HttpResponse, JsonResponse
from django.urls import include, path, re_path
from django.views import View
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)


def api_not_found_view(request, *args, **kwargs):
    """Ensure unknown /api/* routes return JSON 404 rather than the React SPA."""
    return JsonResponse(
        {
            "status": 404,
            "code": "NOT_FOUND",
            "message": f"API endpoint '{request.path}' was not found.",
        },
        status=404,
    )


class FrontendAppView(View):
    """Serve the compiled React production build (frontend/dist/index.html)."""

    def get(self, request, *args, **kwargs):
        index_file = settings.FRONTEND_DIST_DIR / "index.html"
        if not index_file.exists():
            return HttpResponse(
                "Frontend production build not found. Run 'npm run build' in frontend/.",
                status=503,
                content_type="text/plain",
            )
        response = FileResponse(index_file.open("rb"), content_type="text/html; charset=utf-8")
        response["Cache-Control"] = "no-cache, no-store, must-revalidate"
        return response


urlpatterns = [
    # 1. Django Admin
    path("admin/", admin.site.urls),
    # 2. OpenAPI 3.0 Documentation
    path("api/v1/schema/", SpectacularAPIView.as_view(), name="api-schema"),
    path("api/v1/docs/", SpectacularSwaggerView.as_view(url_name="api-schema"), name="api-swagger-ui"),
    path("api/v1/redoc/", SpectacularRedocView.as_view(url_name="api-schema"), name="api-redoc"),
    # 3. Core, Auth, Users & RBAC
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/users/", include("apps.accounts.user_urls")),
    path("api/v1/permissions/", include("apps.accounts.permission_urls")),
    # 4. Central API routing for the 7 final business divisions
    path("api/v1/marketplace/", include("apps.marketplace.urls")),
    path("api/v1/assets/", include("apps.assets.urls")),
    path("api/v1/crm/", include("apps.crm.urls")),
    path("api/v1/rentals/", include("apps.rentals.urls")),
    path("api/v1/finance/", include("apps.finance.urls")),
    path("api/v1/marketing/", include("apps.marketing.urls")),
    path("api/v1/administration/", include("apps.administration.urls")),
    # 5. Guard unknown /api/* paths so they never fall back to index.html
    re_path(r"^api/.*$", api_not_found_view, name="api-not-found"),
]

if settings.DEBUG and not settings.USE_SUPABASE_STORAGE:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)

# 6. React SPA Fallback for root and all client-side React Router paths
urlpatterns += [
    re_path(
        r"^(?!admin/|api/|static/|media/|assets/).*$",
        FrontendAppView.as_view(),
        name="frontend-spa",
    ),
]
