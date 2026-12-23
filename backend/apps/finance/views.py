"""
DRF Views for Division 07 — Finance, Accounting & Investment Management.
"""

from datetime import date

from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import filters, generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.finance.models import (
    CashBankAccount,
    CashBankTransaction,
    ChartOfAccount,
    CompanyBudget,
    CompanyBudgetStatus,
    CompanyExpense,
    CompanyIncome,
    FinancialAuditLog,
    FinancialSyncLog,
    InvestmentRecord,
    JournalEntry,
    JournalLine,
    JournalStatus,
    LoanRecord,
    LoanRepayment,
    ReceivablePayable,
    TaxRate,
    TaxRecord,
)
from apps.finance.permissions import (
    HasFinancePermission,
    SUBSECTION_ACCOUNTING,
    SUBSECTION_AR_AP,
    SUBSECTION_BUDGET,
    SUBSECTION_CASH_BANK,
    SUBSECTION_DASHBOARD,
    SUBSECTION_EXPENSE,
    SUBSECTION_INCOME,
    SUBSECTION_LOANS_INVEST,
    SUBSECTION_REPORTS,
)
from apps.finance.serializers import (
    ARAPSettleSerializer,
    AgentCommissionSyncSerializer,
    CashBankAccountSerializer,
    CashBankTransactionSerializer,
    ChartOfAccountSerializer,
    CompanyBudgetSerializer,
    CompanyExpenseSerializer,
    CompanyIncomeSerializer,
    ExpensePaySerializer,
    ExpenseReviewSerializer,
    FinancialAuditLogSerializer,
    FinancialSyncLogSerializer,
    IncomeVerifySerializer,
    InternalTransferSerializer,
    InvestmentRecordSerializer,
    JournalEntrySerializer,
    JournalLineSerializer,
    JournalReverseSerializer,
    LoanRecordSerializer,
    LoanRepaymentSerializer,
    PayrollSyncSerializer,
    ReceivablePayableSerializer,
    TaxRateSerializer,
    TaxRecordSerializer,
)
from apps.finance.services import (
    approve_company_expense,
    build_balance_sheet,
    build_cash_flow_statement,
    build_finance_dashboard,
    build_profit_and_loss,
    build_trial_balance,
    create_investment_record,
    create_journal_entry,
    create_loan_record,
    ensure_default_chart_of_accounts,
    pay_company_expense,
    post_journal_entry,
    record_ar_ap_settlement,
    record_internal_transfer,
    record_loan_repayment,
    reverse_journal_entry,
    sync_agent_commission_event,
    sync_all_divisions,
    sync_division_04_rentals,
    sync_division_05_construction,
    sync_division_06_transactions,
    sync_payroll_event,
    verify_company_income,
)


def _parse_date(val: str | None) -> date | None:
    if not val:
        return None
    try:
        return date.fromisoformat(val)
    except ValueError:
        raise ValidationError({"date": f"Invalid ISO date '{val}'. Expected YYYY-MM-DD."})


class FinanceBaseMixin:
    permission_classes = [HasFinancePermission]


# ---------------------------------------------------------------------------
# 1. Central Finance Dashboard (07.1)
# ---------------------------------------------------------------------------


class FinanceDashboardView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_DASHBOARD
    required_action = "view"

    def get(self, request):
        return Response(
            build_finance_dashboard(
                date_from=_parse_date(request.query_params.get("date_from")),
                date_to=_parse_date(request.query_params.get("date_to")),
                division=request.query_params.get("division") or None,
                project_id=request.query_params.get("project") or None,
                property_id=request.query_params.get("property") or None,
            )
        )


# ---------------------------------------------------------------------------
# 2. Chart of Accounts & Double-Entry Journals (07.4)
# ---------------------------------------------------------------------------


class ChartOfAccountListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = ChartOfAccountSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["account_code", "name", "account_category"]
    ordering_fields = ["account_code", "name"]

    def get_queryset(self):
        qs = ChartOfAccount.objects.all()
        acc_type = self.request.query_params.get("account_type")
        if acc_type:
            qs = qs.filter(account_type=acc_type)
        return qs


class ChartOfAccountBootstrapView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "create"

    def post(self, request):
        accounts = ensure_default_chart_of_accounts()
        return Response({"created_or_verified": len(accounts)})


class JournalEntryListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = JournalEntrySerializer

    def get_queryset(self):
        qs = JournalEntry.objects.prefetch_related("lines__account")
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        entry = create_journal_entry(
            entry_date=d["entry_date"],
            description=d["description"],
            lines_data=d["lines"],
            user=request.user,
            source_division=d.get("source_division", "07"),
            source_record_type=d.get("source_record_type", ""),
            source_record_id=d.get("source_record_id", ""),
            idempotency_key=d.get("idempotency_key") or None,
            auto_post=d.get("auto_post", False),
        )
        return Response(self.get_serializer(entry).data, status=status.HTTP_201_CREATED)


class JournalEntryDetailView(FinanceBaseMixin, generics.RetrieveAPIView):
    """Posted journal entries are immutable; edits/deletes are intentionally disallowed."""

    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = JournalEntrySerializer
    queryset = JournalEntry.objects.prefetch_related("lines__account")


class JournalEntryPostView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request, pk):
        entry = get_object_or_404(JournalEntry, pk=pk)
        posted = post_journal_entry(entry, request.user)
        return Response(JournalEntrySerializer(posted).data)


class JournalEntryReverseView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request, pk):
        entry = get_object_or_404(JournalEntry, pk=pk)
        ser = JournalReverseSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        orig, reversal = reverse_journal_entry(
            entry,
            request.user,
            reason=ser.validated_data["reason"],
            reversal_date=ser.validated_data.get("reversal_date"),
        )
        return Response(
            {
                "original": JournalEntrySerializer(orig).data,
                "reversal": JournalEntrySerializer(reversal).data,
            }
        )


# ---------------------------------------------------------------------------
# 3. Income (07.2) & Expense Management (07.3)
# ---------------------------------------------------------------------------


class CompanyIncomeListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_INCOME
    serializer_class = CompanyIncomeSerializer

    def get_queryset(self):
        qs = CompanyIncome.objects.all()
        for param in ("income_category", "payment_status", "source_division"):
            val = self.request.query_params.get(param)
            if val:
                qs = qs.filter(**{param: val})
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CompanyIncomeDetailView(FinanceBaseMixin, generics.RetrieveAPIView):
    required_subsection = SUBSECTION_INCOME
    serializer_class = CompanyIncomeSerializer
    queryset = CompanyIncome.objects.all()


class CompanyIncomeVerifyView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_INCOME
    required_action = "approve"

    def post(self, request, pk):
        inc = get_object_or_404(CompanyIncome, pk=pk)
        ser = IncomeVerifySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        updated = verify_company_income(
            inc,
            request.user,
            approve=ser.validated_data["approve"],
            payment_reference=ser.validated_data.get("payment_reference", ""),
        )
        return Response(CompanyIncomeSerializer(updated).data)


class CompanyExpenseListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_EXPENSE
    serializer_class = CompanyExpenseSerializer

    def get_queryset(self):
        qs = CompanyExpense.objects.all()
        for param in ("expense_category", "payment_status", "source_division"):
            val = self.request.query_params.get(param)
            if val:
                qs = qs.filter(**{param: val})
        return qs

    def perform_create(self, serializer):
        serializer.save(submitted_by=self.request.user)


class CompanyExpenseDetailView(FinanceBaseMixin, generics.RetrieveAPIView):
    required_subsection = SUBSECTION_EXPENSE
    serializer_class = CompanyExpenseSerializer
    queryset = CompanyExpense.objects.all()


class CompanyExpenseReviewView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_EXPENSE
    required_action = "approve"

    def post(self, request, pk):
        exp = get_object_or_404(CompanyExpense, pk=pk)
        ser = ExpenseReviewSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        updated = approve_company_expense(
            exp,
            request.user,
            approve=ser.validated_data["approve"],
            rejection_reason=ser.validated_data.get("rejection_reason", ""),
        )
        return Response(CompanyExpenseSerializer(updated).data)


class CompanyExpensePayView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_EXPENSE
    required_action = "approve"

    def post(self, request, pk):
        exp = get_object_or_404(CompanyExpense, pk=pk)
        ser = ExpensePaySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        updated = pay_company_expense(
            exp,
            request.user,
            paid_date=d["paid_date"],
            payment_reference=d["payment_reference"],
            payment_method=d["payment_method"],
        )
        return Response(CompanyExpenseSerializer(updated).data)


# ---------------------------------------------------------------------------
# 4. Accounts Receivable & Payable (07.8)
# ---------------------------------------------------------------------------


class ReceivablePayableListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_AR_AP
    serializer_class = ReceivablePayableSerializer

    def get_queryset(self):
        qs = ReceivablePayable.objects.all()
        for param in ("entry_kind", "category", "status"):
            val = self.request.query_params.get(param)
            if val:
                qs = qs.filter(**{param: val})
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ReceivablePayableSettleView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_AR_AP
    required_action = "edit"

    def post(self, request, pk):
        rec = get_object_or_404(ReceivablePayable, pk=pk)
        ser = ARAPSettleSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        updated = record_ar_ap_settlement(rec, ser.validated_data["amount"], request.user)
        return Response(ReceivablePayableSerializer(updated).data)


# ---------------------------------------------------------------------------
# 5. Cash & Bank Management (07.7)
# ---------------------------------------------------------------------------


class CashBankAccountListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_CASH_BANK
    serializer_class = CashBankAccountSerializer
    queryset = CashBankAccount.objects.all()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CashBankAccountDetailView(FinanceBaseMixin, generics.RetrieveUpdateAPIView):
    required_subsection = SUBSECTION_CASH_BANK
    serializer_class = CashBankAccountSerializer
    queryset = CashBankAccount.objects.all()


class CashBankTransactionListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_CASH_BANK
    serializer_class = CashBankTransactionSerializer

    def get_queryset(self):
        qs = CashBankTransaction.objects.select_related("bank_account")
        acc = self.request.query_params.get("bank_account")
        if acc:
            qs = qs.filter(bank_account_id=acc)
        return qs

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class CashBankReconcileView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_CASH_BANK
    required_action = "approve"

    def post(self, request, pk):
        tx = get_object_or_404(CashBankTransaction, pk=pk)
        tx.is_reconciled = True
        tx.reconciled_at = timezone.now()
        tx.reconciled_by = request.user
        tx.save(update_fields=["is_reconciled", "reconciled_at", "reconciled_by", "updated_at"])
        return Response(CashBankTransactionSerializer(tx).data)


class InternalTransferCreateView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_CASH_BANK
    required_action = "create"

    def post(self, request):
        ser = InternalTransferSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        tx_out, tx_in, journal = record_internal_transfer(
            from_account=d["from_account"],
            to_account=d["to_account"],
            amount=d["amount"],
            transfer_date=d["transfer_date"],
            user=request.user,
            payment_method=d["payment_method"],
            external_reference=d.get("external_reference", ""),
            description=d.get("description", ""),
            idempotency_key=d.get("idempotency_key") or None,
        )
        return Response(
            {
                "transfer_out": CashBankTransactionSerializer(tx_out).data,
                "transfer_in": CashBankTransactionSerializer(tx_in).data,
                "journal_reference": journal.journal_reference,
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# 6. Company Budgets (07.6) & Taxes
# ---------------------------------------------------------------------------


class CompanyBudgetListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_BUDGET
    serializer_class = CompanyBudgetSerializer
    queryset = CompanyBudget.objects.all()

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class CompanyBudgetApproveView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_BUDGET
    required_action = "approve"

    def post(self, request, pk):
        budget = get_object_or_404(CompanyBudget, pk=pk)
        if budget.status != CompanyBudgetStatus.DRAFT:
            raise ValidationError({"status": "Only draft budgets can be approved."})
        budget.status = CompanyBudgetStatus.APPROVED
        budget.approved_expense_limit = budget.expense_limit
        budget.approved_by = request.user
        budget.approved_at = timezone.now()
        budget.save()
        return Response(CompanyBudgetSerializer(budget).data)


class TaxRateListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = TaxRateSerializer
    queryset = TaxRate.objects.all()


class TaxRecordListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = TaxRecordSerializer
    queryset = TaxRecord.objects.select_related("tax_rate")

    def perform_create(self, serializer):
        serializer.save(recorded_by=self.request.user)


class TaxRecordDetailView(FinanceBaseMixin, generics.RetrieveUpdateAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = TaxRecordSerializer
    queryset = TaxRecord.objects.select_related("tax_rate")


# ---------------------------------------------------------------------------
# 7. Investments & Loans (07.9)
# ---------------------------------------------------------------------------


class InvestmentListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_LOANS_INVEST
    serializer_class = InvestmentRecordSerializer
    queryset = InvestmentRecord.objects.all()

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        inv = create_investment_record(ser.validated_data, request.user)
        return Response(self.get_serializer(inv).data, status=status.HTTP_201_CREATED)


class InvestmentDetailView(FinanceBaseMixin, generics.RetrieveUpdateAPIView):
    required_subsection = SUBSECTION_LOANS_INVEST
    serializer_class = InvestmentRecordSerializer
    queryset = InvestmentRecord.objects.all()


class LoanListCreateView(FinanceBaseMixin, generics.ListCreateAPIView):
    required_subsection = SUBSECTION_LOANS_INVEST
    serializer_class = LoanRecordSerializer
    queryset = LoanRecord.objects.all()

    def create(self, request, *args, **kwargs):
        ser = self.get_serializer(data=request.data)
        ser.is_valid(raise_exception=True)
        loan = create_loan_record(ser.validated_data, request.user)
        return Response(self.get_serializer(loan).data, status=status.HTTP_201_CREATED)


class LoanDetailView(FinanceBaseMixin, generics.RetrieveAPIView):
    required_subsection = SUBSECTION_LOANS_INVEST
    serializer_class = LoanRecordSerializer
    queryset = LoanRecord.objects.all()


class LoanRepaymentCreateView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_LOANS_INVEST
    required_action = "create"

    def post(self, request, pk):
        loan = get_object_or_404(LoanRecord, pk=pk)
        ser = LoanRepaymentSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        rep = record_loan_repayment(
            loan,
            repayment_date=d["repayment_date"],
            principal_paid=d.get("principal_paid", 0),
            interest_paid=d.get("interest_paid", 0),
            payment_method=d.get("payment_method", "bank_transfer"),
            payment_reference=d.get("payment_reference", ""),
            user=request.user,
        )
        return Response(LoanRepaymentSerializer(rep).data, status=status.HTTP_201_CREATED)


# ---------------------------------------------------------------------------
# 8. Cross-Division Financial Synchronization
# ---------------------------------------------------------------------------


class SyncAllDivisionsView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        return Response(sync_all_divisions(request.user))


class SyncDivision04View(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        return Response(sync_division_04_rentals(request.user))


class SyncDivision05View(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        return Response(sync_division_05_construction(request.user))


class SyncDivision06View(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        return Response(sync_division_06_transactions(request.user))


class SyncAgentCommissionView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        ser = AgentCommissionSyncSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response(sync_agent_commission_event(user=request.user, **ser.validated_data))


class SyncPayrollView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_ACCOUNTING
    required_action = "approve"

    def post(self, request):
        ser = PayrollSyncSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        return Response(sync_payroll_event(user=request.user, **ser.validated_data))


class FinancialSyncLogListView(FinanceBaseMixin, generics.ListAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = FinancialSyncLogSerializer
    queryset = FinancialSyncLog.objects.all()


class FinancialAuditLogListView(FinanceBaseMixin, generics.ListAPIView):
    required_subsection = SUBSECTION_ACCOUNTING
    serializer_class = FinancialAuditLogSerializer
    queryset = FinancialAuditLog.objects.all()


# ---------------------------------------------------------------------------
# 9. Financial Reports (07.10)
# ---------------------------------------------------------------------------


class TrialBalanceReportView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_REPORTS
    required_action = "view"

    def get(self, request):
        return Response(
            build_trial_balance(
                date_from=_parse_date(request.query_params.get("date_from")),
                date_to=_parse_date(request.query_params.get("date_to")),
            )
        )


class ProfitAndLossReportView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_REPORTS
    required_action = "view"

    def get(self, request):
        return Response(
            build_profit_and_loss(
                date_from=_parse_date(request.query_params.get("date_from")),
                date_to=_parse_date(request.query_params.get("date_to")),
            )
        )


class BalanceSheetReportView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_REPORTS
    required_action = "view"

    def get(self, request):
        return Response(
            build_balance_sheet(as_of_date=_parse_date(request.query_params.get("as_of_date")))
        )


class CashFlowReportView(FinanceBaseMixin, APIView):
    required_subsection = SUBSECTION_REPORTS
    required_action = "view"

    def get(self, request):
        return Response(
            build_cash_flow_statement(
                date_from=_parse_date(request.query_params.get("date_from")),
                date_to=_parse_date(request.query_params.get("date_to")),
            )
        )


class GeneralLedgerReportView(FinanceBaseMixin, generics.ListAPIView):
    required_subsection = SUBSECTION_REPORTS
    serializer_class = JournalLineSerializer

    def get_queryset(self):
        qs = JournalLine.objects.filter(
            journal_entry__status=JournalStatus.POSTED
        ).select_related("account", "journal_entry")
        account_id = self.request.query_params.get("account")
        if account_id:
            qs = qs.filter(account_id=account_id)
        date_from = _parse_date(self.request.query_params.get("date_from"))
        date_to = _parse_date(self.request.query_params.get("date_to"))
        if date_from:
            qs = qs.filter(journal_entry__entry_date__gte=date_from)
        if date_to:
            qs = qs.filter(journal_entry__entry_date__lte=date_to)
        return qs.order_by("journal_entry__entry_date", "id")
