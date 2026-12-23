from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import (
    AccountStatusHistory,
    AgentOnboardingProfile,
    PasswordResetToken,
    User,
    UserDivisionPermission,
)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = (
        "email",
        "username",
        "full_name",
        "user_category",
        "organization_type",
        "account_status",
        "is_active",
        "created_at",
    )
    list_filter = (
        "user_category",
        "organization_type",
        "account_status",
        "is_platform_user",
        "is_company_staff",
        "is_active",
    )
    search_fields = ("email", "username", "first_name", "last_name", "employee_code")
    ordering = ("-created_at",)
    fieldsets = (
        (None, {"fields": ("email", "username", "password")}),
        ("Personal Info", {"fields": ("first_name", "last_name", "phone", "address", "avatar_url")}),
        (
            "Role & Access",
            {
                "fields": (
                    "user_category",
                    "organization_type",
                    "role_name",
                    "subcategory",
                    "department_name",
                    "designation",
                    "employee_code",
                    "is_platform_user",
                    "is_company_staff",
                    "assigned_divisions",
                    "assigned_subsections",
                    "customer_classifications",
                )
            },
        ),
        (
            "Status & Permissions",
            {"fields": ("account_status", "status_reason", "is_active", "is_staff", "is_superuser", "groups", "user_permissions")},
        ),
    )


@admin.register(UserDivisionPermission)
class UserDivisionPermissionAdmin(admin.ModelAdmin):
    list_display = (
        "user",
        "division_code",
        "subsection_code",
        "record_scope",
        "can_view",
        "can_create",
        "can_edit",
        "can_delete",
        "can_approve",
        "can_export",
        "is_active",
        "granted_by",
    )
    list_filter = ("division_code", "record_scope", "is_active")
    search_fields = ("user__email", "user__username", "division_code")


@admin.register(AgentOnboardingProfile)
class AgentOnboardingProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "agent_category", "years_experience", "created_at")
    list_filter = ("agent_category",)
    search_fields = ("user__email", "license_or_id_number")


@admin.register(AccountStatusHistory)
class AccountStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ("user", "previous_status", "new_status", "changed_by", "created_at")
    list_filter = ("new_status",)
    search_fields = ("user__email",)


@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ("user", "expires_at", "used_at", "created_at")
    search_fields = ("user__email",)
