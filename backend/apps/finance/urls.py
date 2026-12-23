from django.urls import path

from apps.finance.simple_api import (
    SimpleExpenseDetailView,
    SimpleExpenseListCreateView,
    SimpleFinanceDashboardView,
    SimpleIncomeDetailView,
    SimpleIncomeListCreateView,
)

urlpatterns = [
    # Simplified Finance: ONLY 3 main sections
    path("dashboard/", SimpleFinanceDashboardView.as_view(), name="finance-dashboard"),
    path("incomes/", SimpleIncomeListCreateView.as_view(), name="finance-incomes"),
    path("incomes/<int:pk>/", SimpleIncomeDetailView.as_view(), name="finance-income-detail"),
    path("expenses/", SimpleExpenseListCreateView.as_view(), name="finance-expenses"),
    path("expenses/<int:pk>/", SimpleExpenseDetailView.as_view(), name="finance-expense-detail"),
]
