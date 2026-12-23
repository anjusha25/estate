"""
Simplified Administration API — Employee Management ONLY.
Removes attendance, leave management, payroll processing, recruitment, performance, and HR reports.
Reuses existing admin_employee_profile table and preserves links to accounts.User.
"""

from rest_framework import filters, generics, permissions, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from apps.accounts.models import UserCategory
from apps.accounts.permissions import IsActiveAccount
from apps.administration.models import EmployeeProfile, OrgScope


class EmployeeManagementPermission(permissions.BasePermission):
    """
    - Platform Owner & Company Admin: full CRUD access.
    - Company Employee: read-only access (CANNOT modify salary or administrative details).
    - Independent Agents & Customers: denied (403).
    """

    def has_permission(self, request, view):
        user = request.user
        if not user or not user.is_authenticated:
            return False
        cat = getattr(user, "user_category", None)
        if cat == UserCategory.COMPANY_ADMIN:
            return True
        if cat == UserCategory.COMPANY_EMPLOYEE:
            return request.method in permissions.SAFE_METHODS
        return False


class SimpleEmployeeSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()
    display_email = serializers.SerializerMethodField()
    display_department = serializers.SerializerMethodField()
    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = EmployeeProfile
        fields = [
            "id",
            "employee_code",
            "user",
            "username",
            "full_name",
            "display_name",
            "email",
            "display_email",
            "profile_photo",
            "gender",
            "date_of_birth",
            "phone",
            "address",
            "designation",
            "department",
            "department_name",
            "display_department",
            "reporting_manager",
            "employment_type",
            "employment_status",
            "joining_date",
            "base_salary",
            "salary_effective_date",
            "remarks",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "employee_code", "created_at", "updated_at"]

    def get_display_name(self, obj: EmployeeProfile) -> str:
        if obj.full_name:
            return obj.full_name
        if obj.user:
            return obj.user.full_name or obj.user.username
        return obj.employee_code

    def get_display_email(self, obj: EmployeeProfile) -> str:
        return obj.email or (obj.user.email if obj.user else "")

    def get_display_department(self, obj: EmployeeProfile) -> str:
        return obj.department_name or (obj.department.name if obj.department else "")

    def validate(self, attrs):
        if self.instance is None:
            if not attrs.get("full_name") and not attrs.get("user"):
                raise serializers.ValidationError({"full_name": "Full Name is required."})
        return attrs


class SimpleEmployeeListCreateView(generics.ListCreateAPIView):
    serializer_class = SimpleEmployeeSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    permission_classes = [IsActiveAccount, EmployeeManagementPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = [
        "employee_code",
        "full_name",
        "email",
        "phone",
        "designation",
        "department_name",
        "user__first_name",
        "user__last_name",
        "user__email",
    ]
    ordering_fields = ["employee_code", "joining_date", "base_salary", "created_at", "full_name"]

    def get_queryset(self):
        qs = EmployeeProfile.objects.select_related("user", "department").filter(
            organization_scope=OrgScope.COMPANY
        )
        p = self.request.query_params
        if p.get("department"):
            dept = p["department"].strip()
            qs = qs.filter(department_name__iexact=dept) | qs.filter(department__name__iexact=dept)
        if p.get("designation"):
            qs = qs.filter(designation__icontains=p["designation"].strip())
        if p.get("employment_status"):
            qs = qs.filter(employment_status=p["employment_status"])
        return qs.distinct()

    def perform_create(self, serializer):
        serializer.save(organization_scope=OrgScope.COMPANY, created_by=self.request.user)


class SimpleEmployeeDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = EmployeeProfile.objects.select_related("user", "department").filter(
        organization_scope=OrgScope.COMPANY
    )
    serializer_class = SimpleEmployeeSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    permission_classes = [IsActiveAccount, EmployeeManagementPermission]

    def perform_update(self, serializer):
        if self.request.user.user_category != UserCategory.COMPANY_ADMIN:
            raise PermissionDenied("Only Company Admin can modify employee records.")
        serializer.save()

    def perform_destroy(self, instance):
        instance.soft_delete()
