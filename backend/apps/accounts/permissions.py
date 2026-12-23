"""
Centralized backend RBAC permission classes for Keystone Real Estate Platform.
Enforces account status, organization boundaries, and division/subsection permissions
at the API level (never relying on frontend checks).
"""

from rest_framework.permissions import BasePermission

from apps.accounts.constants import COMPANY_PRIVATE_DIVISIONS, PLATFORM_ONLY_SUBSECTIONS
from apps.accounts.models import RecordScope, User, UserCategory, UserDivisionPermission

ACTION_FIELD_MAP = {
    "view": "can_view",
    "create": "can_create",
    "edit": "can_edit",
    "delete": "can_delete",
    "approve": "can_approve",
    "export": "can_export",
}


def get_effective_division_permission(
    user: User,
    division_code: str,
    action: str,
    subsection_code: str = "",
) -> tuple[bool, str | None]:
    """
    Evaluates whether `user` is permitted to perform `action` on `division_code`
    (and optional `subsection_code`). Returns (is_allowed, record_scope).
    """
    if not user or not user.is_authenticated or not user.is_account_accessible:
        return False, None

    action_field = ACTION_FIELD_MAP.get(action)
    if not action_field:
        return False, None

    # Platform Owner: full access to 11.1 (Platform Admin), NO automatic access to private company divisions
    if user.user_category == UserCategory.PLATFORM_OWNER:
        if division_code == "11" and subsection_code in ("11.1", ""):
            return True, RecordScope.ALL
        if division_code in COMPANY_PRIVATE_DIVISIONS:
            return False, None
        if division_code in ("01", "10") and action == "view":
            return True, RecordScope.ALL

    # Company Admin: full access to company divisions 01-10 and 11.2/11.3, NEVER 11.1 Platform Admin
    if user.user_category == UserCategory.COMPANY_ADMIN:
        if subsection_code in PLATFORM_ONLY_SUBSECTIONS:
            return False, None
        return True, RecordScope.COMPANY

    # Granular DB-backed permissions for Platform Employees, Company Employees, Agents, and Customers
    qs = UserDivisionPermission.objects.filter(
        user=user,
        division_code=division_code,
        is_active=True,
        **{action_field: True},
    )
    if subsection_code:
        # Match either exact subsection or whole-division wildcard ("")
        perm = (
            qs.filter(subsection_code=subsection_code).first()
            or qs.filter(subsection_code="").first()
        )
    else:
        perm = qs.first()

    if not perm:
        return False, None

    # Enforce strict record scopes for external categories
    if user.user_category == UserCategory.INDEPENDENT_AGENT:
        return True, RecordScope.ASSIGNED
    if user.user_category == UserCategory.CUSTOMER_OWNER:
        return True, RecordScope.OWN

    return True, perm.record_scope


class IsActiveAccount(BasePermission):
    message = "Your account is not active and cannot access this resource."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_account_accessible)


class IsPlatformOwner(IsActiveAccount):
    message = "Only the Platform Owner can access this resource."

    def has_permission(self, request, view) -> bool:
        return super().has_permission(request, view) and (
            request.user.user_category == UserCategory.PLATFORM_OWNER
        )


class IsCompanyAdmin(IsActiveAccount):
    message = "Only the Company Admin can access this resource."

    def has_permission(self, request, view) -> bool:
        return super().has_permission(request, view) and (
            request.user.user_category == UserCategory.COMPANY_ADMIN
        )


class IsPlatformOwnerOrCompanyAdmin(IsActiveAccount):
    message = "Administrator privileges are required for this action."

    def has_permission(self, request, view) -> bool:
        return super().has_permission(request, view) and request.user.user_category in (
            UserCategory.PLATFORM_OWNER,
            UserCategory.COMPANY_ADMIN,
        )


class HasDivisionPermission(IsActiveAccount):
    """
    Reusable DRF permission class for all 11 division views.
    Views set `required_division`, optional `required_subsection`, and optional
    `required_action` (defaults from HTTP method).
    """

    METHOD_TO_ACTION = {
        "GET": "view",
        "HEAD": "view",
        "OPTIONS": "view",
        "POST": "create",
        "PUT": "edit",
        "PATCH": "edit",
        "DELETE": "delete",
    }

    message = "You do not have permission to perform this action in this division."

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False

        division_code = getattr(view, "required_division", None)
        if not division_code:
            return False

        subsection_code = getattr(view, "required_subsection", "")
        action = getattr(
            view,
            "required_action",
            self.METHOD_TO_ACTION.get(request.method, "view"),
        )

        allowed, scope = get_effective_division_permission(
            request.user, division_code, action, subsection_code
        )
        if allowed:
            request.effective_record_scope = scope
        return allowed
