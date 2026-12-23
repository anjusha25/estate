"""
Division 11 RBAC helpers enforcing strict Platform vs. Company administration boundaries.

- 11.1 Platform Administration: ONLY Platform Owner / authorized Platform Employees.
- 11.2 Company Management & 11.3 Employee & HR: ONLY Company Admin / authorized Company Employees.
  Platform Owner, Platform Employees, Independent Agents, and Customers are blocked!
"""

from apps.accounts.models import UserCategory
from apps.accounts.permissions import IsActiveAccount, get_effective_division_permission

DIVISION_CODE = "11"

SUBSECTION_PLATFORM = "11.1"
SUBSECTION_COMPANY = "11.2"
SUBSECTION_HR = "11.3"

METHOD_TO_ACTION = {
    "GET": "view",
    "HEAD": "view",
    "OPTIONS": "view",
    "POST": "create",
    "PUT": "edit",
    "PATCH": "edit",
    "DELETE": "delete",
}


class IsPlatformAdminPermission(IsActiveAccount):
    """Strictly for 11.1 Platform Administration."""

    message = "Only authorized Platform Administration accounts can access this resource."

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False
        user = request.user
        if user.user_category == UserCategory.PLATFORM_OWNER:
            return True
        if user.user_category == UserCategory.PLATFORM_EMPLOYEE:
            action = getattr(view, "required_action", METHOD_TO_ACTION.get(request.method, "view"))
            allowed, _ = get_effective_division_permission(user, DIVISION_CODE, action, SUBSECTION_PLATFORM)
            return allowed
        return False


class HasCompanyAdminHRPermission(IsActiveAccount):
    """Strictly for 11.2 Company Management and 11.3 Employee & HR Management."""

    message = "Only authorized Company Administration or HR accounts can access this resource."

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False
        user = request.user
        if user.user_category not in {UserCategory.COMPANY_ADMIN, UserCategory.COMPANY_EMPLOYEE}:
            return False
        subsection = getattr(view, "required_subsection", SUBSECTION_HR)
        action = getattr(view, "required_action", METHOD_TO_ACTION.get(request.method, "view"))
        allowed, scope = get_effective_division_permission(user, DIVISION_CODE, action, subsection)
        if allowed:
            request.effective_record_scope = scope
        return allowed
