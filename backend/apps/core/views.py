from django.db import connection
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Public foundation health endpoint verifying Django & PostgreSQL connectivity."""

    permission_classes = [AllowAny]

    def get(self, request):
        db_ok = False
        db_error = None
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                db_ok = True
        except Exception as exc:
            db_error = str(exc)

        payload = {
            "service": "keystone-real-estate-backend",
            "status": "ok" if db_ok else "degraded",
            "database": "connected" if db_ok else "unavailable",
            "database_engine": connection.vendor,
        }
        if db_error:
            payload["database_error"] = db_error

        return Response(
            payload,
            status=status.HTTP_200_OK if db_ok else status.HTTP_503_SERVICE_UNAVAILABLE,
        )
