"""
Simplified Finance API — ONLY 3 main sections:
1. Finance Dashboard  (/api/v1/finance/dashboard/)
2. Company Income     (/api/v1/finance/incomes/)
3. Company Expenses & Payments (/api/v1/finance/expenses/)

Strict prototype rules:
- All amounts in INR (Decimal arithmetic).
- Total Income Received = received entries + received_amount on partially_received entries.
- Total Expenses Paid = paid entries + paid_amount on partially_paid entries.
- Net Profit / Loss = Total Income Received - Total Expenses Paid.
- Pending income & unpaid expenses NEVER inflate received income / paid expenses.
- Third-party landlord rent and security deposits must NOT be counted as company income.
- Unique idempotency_key prevents duplicate synced entries.
"""

from collections import defaultdict
from decimal import Decimal

from django.db.models import Sum
from rest_framework import filters, generics, serializers
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import HasDivisionPermission
from apps.finance.models import (
    CashBankAccount,
    CashBankKind,
    CompanyExpense,
    CompanyIncome,
    FinanceExpenseStatus,
    IncomePaymentStatus,
)

ZERO = Decimal("0.00")


class SimpleCompanyIncomeSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)
    property_asset_reference = serializers.CharField(source="property_asset.reference_number", read_only=True)
    rental_property_title = serializers.CharField(source="rental_property.title", read_only=True)
    rental_property_reference = serializers.CharField(source="rental_property.reference_number", read_only=True)
    effective_received_amount = serializers.SerializerMethodField()

    class Meta:
        model = CompanyIncome
        fields = [
            "id",
            "income_reference",
            "idempotency_key",
            "title",
            "income_category",
            "description",
            "customer",
            "customer_name",
            "property_asset",
            "property_asset_reference",
            "rental_property",
            "rental_property_title",
            "rental_property_reference",
            "source_division",
            "source_record_id",
            "amount",
            "received_amount",
            "effective_received_amount",
            "income_date",
            "payment_method",
            "payment_reference",
            "payment_status",
            "remarks",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "income_reference", "created_at", "updated_at"]

    def validate(self, attrs):
        # Block third-party landlord rental property from being counted as company income
        rental_prop = attrs.get("rental_property", getattr(self.instance, "rental_property", None))
        cat = attrs.get("income_category", getattr(self.instance, "income_category", ""))
        if rental_prop is not None and not rental_prop.is_company_owned and cat == "rental_company_owned":
            raise serializers.ValidationError(
                {
                    "rental_property": (
                        "Rent collected for a third-party-owned property cannot be recorded as "
                        "Company-Owned Rental Income."
                    )
                }
            )
        amount = attrs.get("amount", getattr(self.instance, "amount", ZERO))
        received = attrs.get("received_amount", getattr(self.instance, "received_amount", ZERO))
        status = attrs.get("payment_status", getattr(self.instance, "payment_status", IncomePaymentStatus.PENDING))
        if status == IncomePaymentStatus.PARTIALLY_RECEIVED:
            if received <= ZERO or received >= amount:
                raise serializers.ValidationError(
                    {"received_amount": "For Partially Received status, received amount must be > 0 and < total amount."}
                )
        elif status == IncomePaymentStatus.RECEIVED:
            attrs["received_amount"] = amount
        elif status == IncomePaymentStatus.PENDING:
            attrs["received_amount"] = ZERO
        return attrs

    def get_effective_received_amount(self, obj: CompanyIncome) -> str:
        if obj.payment_status == IncomePaymentStatus.RECEIVED:
            return f"{obj.amount:.2f}"
        if obj.payment_status == IncomePaymentStatus.PARTIALLY_RECEIVED:
            return f"{(obj.received_amount or ZERO):.2f}"
        return "0.00"


class SimpleCompanyExpenseSerializer(serializers.ModelSerializer):
    property_asset_reference = serializers.CharField(source="property_asset.reference_number", read_only=True)
    effective_paid_amount = serializers.SerializerMethodField()

    class Meta:
        model = CompanyExpense
        fields = [
            "id",
            "expense_reference",
            "idempotency_key",
            "title",
            "expense_category",
            "description",
            "vendor_or_payee_name",
            "source_division",
            "source_record_id",
            "property_asset",
            "property_asset_reference",
            "amount",
            "paid_amount",
            "effective_paid_amount",
            "expense_date",
            "paid_date",
            "payment_method",
            "payment_reference",
            "payment_status",
            "remarks",
            "supporting_document",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "expense_reference", "created_at", "updated_at"]

    def validate(self, attrs):
        amount = attrs.get("amount", getattr(self.instance, "amount", ZERO))
        paid = attrs.get("paid_amount", getattr(self.instance, "paid_amount", ZERO))
        status = attrs.get("payment_status", getattr(self.instance, "payment_status", FinanceExpenseStatus.PENDING))
        if status == FinanceExpenseStatus.PARTIALLY_PAID:
            if paid <= ZERO or paid >= amount:
                raise serializers.ValidationError(
                    {"paid_amount": "For Partially Paid status, paid amount must be > 0 and < total amount."}
                )
        elif status == FinanceExpenseStatus.PAID:
            attrs["paid_amount"] = amount
            if not attrs.get("paid_date") and not getattr(self.instance, "paid_date", None):
                attrs["paid_date"] = attrs.get("expense_date") or getattr(self.instance, "expense_date", None)
            if not (attrs.get("payment_reference") or getattr(self.instance, "payment_reference", "")):
                import uuid
                attrs["payment_reference"] = f"PAY-{uuid.uuid4().hex[:8].upper()}"
        elif status in (FinanceExpenseStatus.PENDING, FinanceExpenseStatus.APPROVED):
            attrs["paid_amount"] = ZERO
        return attrs

    def get_effective_paid_amount(self, obj: CompanyExpense) -> str:
        if obj.payment_status == FinanceExpenseStatus.PAID:
            return f"{obj.amount:.2f}"
        if obj.payment_status == FinanceExpenseStatus.PARTIALLY_PAID:
            return f"{(obj.paid_amount or ZERO):.2f}"
        return "0.00"


class SimpleIncomeListCreateView(generics.ListCreateAPIView):
    serializer_class = SimpleCompanyIncomeSerializer
    required_division = "07"
    required_subsection = "07.2"
    permission_classes = [HasDivisionPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["income_reference", "title", "description", "payment_reference", "customer__full_name"]
    ordering_fields = ["income_date", "amount", "created_at"]

    def get_queryset(self):
        qs = CompanyIncome.objects.select_related("customer", "property_asset", "rental_property")
        p = self.request.query_params
        if p.get("income_category"):
            qs = qs.filter(income_category=p["income_category"])
        if p.get("payment_status"):
            qs = qs.filter(payment_status=p["payment_status"])
        if p.get("source_division"):
            qs = qs.filter(source_division=p["source_division"])
        if p.get("date_from"):
            qs = qs.filter(income_date__gte=p["date_from"])
        if p.get("date_to"):
            qs = qs.filter(income_date__lte=p["date_to"])
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class SimpleIncomeDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = CompanyIncome.objects.select_related("customer", "property_asset", "rental_property")
    serializer_class = SimpleCompanyIncomeSerializer
    required_division = "07"
    required_subsection = "07.2"
    permission_classes = [HasDivisionPermission]

    def perform_destroy(self, instance):
        instance.soft_delete()


class SimpleExpenseListCreateView(generics.ListCreateAPIView):
    serializer_class = SimpleCompanyExpenseSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "07"
    required_subsection = "07.3"
    permission_classes = [HasDivisionPermission]
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["expense_reference", "title", "description", "vendor_or_payee_name", "payment_reference"]
    ordering_fields = ["expense_date", "amount", "created_at"]

    def get_queryset(self):
        qs = CompanyExpense.objects.select_related("property_asset")
        p = self.request.query_params
        if p.get("expense_category"):
            qs = qs.filter(expense_category=p["expense_category"])
        if p.get("payment_status"):
            qs = qs.filter(payment_status=p["payment_status"])
        if p.get("source_division"):
            qs = qs.filter(source_division=p["source_division"])
        if p.get("date_from"):
            qs = qs.filter(expense_date__gte=p["date_from"])
        if p.get("date_to"):
            qs = qs.filter(expense_date__lte=p["date_to"])
        return qs

    def perform_create(self, serializer):
        serializer.save(submitted_by=self.request.user)


class SimpleExpenseDetailView(generics.RetrieveUpdateDestroyAPIView):
    queryset = CompanyExpense.objects.select_related("property_asset")
    serializer_class = SimpleCompanyExpenseSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    required_division = "07"
    required_subsection = "07.3"
    permission_classes = [HasDivisionPermission]

    def perform_destroy(self, instance):
        instance.soft_delete()


class SimpleFinanceDashboardView(APIView):
    """
    Consolidated real-time Finance Dashboard computed directly from PostgreSQL records.
    """

    required_division = "07"
    required_subsection = "07.1"
    required_action = "view"
    permission_classes = [HasDivisionPermission]

    def get(self, request):
        incomes = CompanyIncome.objects.all()
        expenses = CompanyExpense.objects.all()

        # Optional date range filters
        date_from = request.query_params.get("date_from")
        date_to = request.query_params.get("date_to")
        if date_from:
            incomes = incomes.filter(income_date__gte=date_from)
            expenses = expenses.filter(expense_date__gte=date_from)
        if date_to:
            incomes = incomes.filter(income_date__lte=date_to)
            expenses = expenses.filter(expense_date__lte=date_to)

        total_income_received = ZERO
        pending_income = ZERO
        monthly_income = defaultdict(lambda: ZERO)

        for inc in incomes:
            if inc.payment_status == IncomePaymentStatus.RECEIVED:
                eff = inc.amount
                total_income_received += eff
                monthly_income[inc.income_date.strftime("%Y-%m")] += eff
            elif inc.payment_status == IncomePaymentStatus.PARTIALLY_RECEIVED:
                eff = inc.received_amount or ZERO
                total_income_received += eff
                pending_income += max(ZERO, inc.amount - eff)
                monthly_income[inc.income_date.strftime("%Y-%m")] += eff
            elif inc.payment_status == IncomePaymentStatus.PENDING:
                pending_income += inc.amount

        total_expenses_paid = ZERO
        pending_payments = ZERO
        monthly_expense = defaultdict(lambda: ZERO)

        for exp in expenses:
            if exp.payment_status == FinanceExpenseStatus.PAID:
                eff = exp.amount
                total_expenses_paid += eff
                monthly_expense[exp.expense_date.strftime("%Y-%m")] += eff
            elif exp.payment_status == FinanceExpenseStatus.PARTIALLY_PAID:
                eff = exp.paid_amount or ZERO
                total_expenses_paid += eff
                pending_payments += max(ZERO, exp.amount - eff)
                monthly_expense[exp.expense_date.strftime("%Y-%m")] += eff
            elif exp.payment_status in (FinanceExpenseStatus.PENDING, FinanceExpenseStatus.APPROVED):
                pending_payments += exp.amount

        net_profit_or_loss = total_income_received - total_expenses_paid

        # Calculate simple Cash & Bank balances (opening balance + net received/paid by method)
        opening_cash = (
            CashBankAccount.objects.filter(account_kind=CashBankKind.CASH, is_active=True).aggregate(
                total=Sum("opening_balance")
            )["total"]
            or ZERO
        )
        opening_bank = (
            CashBankAccount.objects.filter(account_kind=CashBankKind.BANK, is_active=True).aggregate(
                total=Sum("opening_balance")
            )["total"]
            or ZERO
        )
        cash_in = sum(
            (i.amount if i.payment_status == IncomePaymentStatus.RECEIVED else (i.received_amount or ZERO))
            for i in incomes
            if i.payment_method == "cash" and i.payment_status in (IncomePaymentStatus.RECEIVED, IncomePaymentStatus.PARTIALLY_RECEIVED)
        )
        cash_out = sum(
            (e.amount if e.payment_status == FinanceExpenseStatus.PAID else (e.paid_amount or ZERO))
            for e in expenses
            if e.payment_method == "cash" and e.payment_status in (FinanceExpenseStatus.PAID, FinanceExpenseStatus.PARTIALLY_PAID)
        )
        bank_in = total_income_received - cash_in
        bank_out = total_expenses_paid - cash_out

        current_cash_balance = opening_cash + cash_in - cash_out
        current_bank_balance = opening_bank + bank_in - bank_out

        months = sorted(set(monthly_income.keys()) | set(monthly_expense.keys()))
        monthly_overview = [
            {
                "month": m,
                "income_received": f"{monthly_income[m]:.2f}",
                "expenses_paid": f"{monthly_expense[m]:.2f}",
                "profit_or_loss": f"{(monthly_income[m] - monthly_expense[m]):.2f}",
            }
            for m in months[-12:]
        ]

        # Recent activity (combined latest income & expense entries)
        recent = []
        for i in incomes.order_by("-income_date", "-id")[:10]:
            recent.append(
                {
                    "entry_id": i.income_reference,
                    "type": "income",
                    "description": i.title or i.description,
                    "category": i.income_category,
                    "related_division": i.source_division,
                    "amount": f"{i.amount:.2f}",
                    "date": i.income_date.isoformat(),
                    "payment_status": i.payment_status,
                }
            )
        for e in expenses.order_by("-expense_date", "-id")[:10]:
            recent.append(
                {
                    "entry_id": e.expense_reference,
                    "type": "expense",
                    "description": e.title or e.description,
                    "category": e.expense_category,
                    "related_division": e.source_division,
                    "amount": f"{e.amount:.2f}",
                    "date": e.expense_date.isoformat(),
                    "payment_status": e.payment_status,
                }
            )
        recent.sort(key=lambda r: r["date"], reverse=True)

        return Response(
            {
                "currency": "INR",
                "total_income_received": f"{total_income_received:.2f}",
                "total_expenses_paid": f"{total_expenses_paid:.2f}",
                "net_profit_or_loss": f"{net_profit_or_loss:.2f}",
                "pending_income": f"{pending_income:.2f}",
                "pending_payments": f"{pending_payments:.2f}",
                "current_cash_balance": f"{current_cash_balance:.2f}",
                "current_bank_balance": f"{current_bank_balance:.2f}",
                # Compatibility aliases
                "total_company_income": f"{total_income_received:.2f}",
                "total_company_expenses": f"{total_expenses_paid:.2f}",
                "total_cash_and_bank": f"{(current_cash_balance + current_bank_balance):.2f}",
                "monthly_overview": monthly_overview,
                "recent_activity": recent[:12],
            }
        )
