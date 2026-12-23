"""
Division 07 RBAC helpers.

- Platform Owner / Platform Employees: excluded from private company financial data.
- Independent Agents & Customers: excluded from internal company accounting records.
- Company Admin: full Division 07 access.
- Company Employees: access only to explicitly granted Division 07 subsections and actions.
"""

from apps.accounts.models import UserCategory
from apps.accounts.permissions import IsActiveAccount, get_effective_division_permission

DIVISION_CODE = "07"

SUBSECTION_DASHBOARD = "07.1"
SUBSECTION_INCOME = "07.2"
SUBSECTION_EXPENSE = "07.3"
SUBSECTION_ACCOUNTING = "07.4"
SUBSECTION_PAYMENTS = "07.5"
SUBSECTION_BUDGET = "07.6"
SUBSECTION_CASH_BANK = "07.7"
SUBSECTION_AR_AP = "07.8"
SUBSECTION_LOANS_INVEST = "07.9"
SUBSECTION_REPORTS = "07.10"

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


def check_finance_permission(user, action: str, subsection: str = "") -> tuple[bool, str | None]:
    if not user or not user.is_authenticated or not user.is_account_accessible:
        return False, None
    if user.user_category in EXCLUDED_CATEGORIES:
        return False, None
    return get_effective_division_permission(user, DIVISION_CODE, action, subsection)


class HasFinancePermission(IsActiveAccount):
    message = "You do not have permission to access this Division 07 finance resource."

    def has_permission(self, request, view) -> bool:
        if not super().has_permission(request, view):
            return False
        subsection = getattr(view, "required_subsection", "")
        if hasattr(view, "get_permission_action"):
            action = view.get_permission_action(request)
        else:
            action = getattr(view, "required_action", METHOD_TO_ACTION.get(request.method, "view"))
        allowed, scope = check_finance_permission(request.user, action, subsection)
        if allowed:
            request.effective_record_scope = scope
        return allowed
