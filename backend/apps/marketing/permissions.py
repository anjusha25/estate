"""
Division 09 RBAC helpers.
"""

from apps.accounts.models import UserCategory
from apps.accounts.permissions import IsActiveAccount, get_effective_division_permission

DIVISION_CODE = "09"

SUBSECTION_DASHBOARD = "09.1"
SUBSECTION_CAMPAIGNS = "09.2"
SUBSECTION_CONTENT = "09.3"
SUBSECTION_LEADS = "09.4"
SUBSECTION_BUDGET = "09.5"
SUBSECTION_MARKETPLACE = "09.6"

EXCLUDED_CATEGORIES = {
    UserCategory.PLATFORM_OWNER,
    UserCategory.PLATFORM_EMPLOYEE,
    UserCategory.INDEPENDENT_AGENT,
    UserCategory.CUSTOMER_OWNER,
}

METHOD_TO_ACTION = {
    "GET": "view",
    "HEAD": "view",
    "OPTIONS": "view",
    "POST": "create",
    "PUT": "edit",
    "PATCH": "edit",
    "DELETE": "delete",
}


class HasMarketingPermission(IsActiveAccount):
    message = "You do not have permission to access this Division 09 marketing resource."

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False
        if request.user.user_category in EXCLUDED_CATEGORIES:
            return False
        subsection = getattr(view, "required_subsection", "")
        action = getattr(view, "required_action", METHOD_TO_ACTION.get(request.method, "view"))
        allowed, scope = get_effective_division_permission(request.user, DIVISION_CODE, action, subsection)
        if allowed:
            request.effective_record_scope = scope
        return allowed
