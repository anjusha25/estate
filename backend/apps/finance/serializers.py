"""
DRF Serializers for Division 07 — Finance, Accounting & Investment Management.
"""

from decimal import Decimal

from rest_framework import serializers

from apps.finance.models import (
    CashBankAccount,
    CashBankTransaction,
    ChartOfAccount,
    CompanyBudget,
    CompanyExpense,
    CompanyIncome,
    FinancialAuditLog,
    FinancialSyncLog,
    InvestmentRecord,
    JournalEntry,
    JournalLine,
    LoanRecord,
    LoanRepayment,
    PaymentMethod,
    ReceivablePayable,
    TaxRate,
    TaxRecord,
)
from apps.finance.services import (
    compute_bank_account_balance,
    compute_loan_outstanding,
)


class ChartOfAccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChartOfAccount
        fields = [
            "id",
            "account_code",
            "name",
            "account_type",
            "account_category",
            "parent",
            "description",
            "is_active",
            "is_system_account",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "is_system_account", "created_at", "updated_at"]


class JournalLineSerializer(serializers.ModelSerializer):
    account_code = serializers.CharField(source="account.account_code", read_only=True)
    account_name = serializers.CharField(source="account.name", read_only=True)

    class Meta:
        model = JournalLine
        fields = [
            "id",
            "account",
            "account_code",
            "account_name",
            "description",
            "debit",
            "credit",
            "property_asset",
            "project",
            "customer",
        ]
        read_only_fields = ["id", "account_code", "account_name"]


class JournalEntrySerializer(serializers.ModelSerializer):
    lines = JournalLineSerializer(many=True)
    auto_post = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = JournalEntry
        fields = [
            "id",
            "journal_reference",
            "entry_date",
            "description",
            "source_division",
            "source_record_type",
            "source_record_id",
            "idempotency_key",
            "status",
            "reversed_entry",
            "reversal_reason",
            "created_by",
            "approved_by",
            "approved_at",
            "posted_by",
            "posted_at",
            "reversed_by",
            "reversed_at",
            "lines",
            "auto_post",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "journal_reference",
            "status",
            "reversed_entry",
            "reversal_reason",
            "created_by",
            "approved_by",
            "approved_at",
            "posted_by",
            "posted_at",
            "reversed_by",
            "reversed_at",
            "created_at",
            "updated_at",
        ]


class JournalReverseSerializer(serializers.Serializer):
    reason = serializers.CharField()
    reversal_date = serializers.DateField(required=False, allow_null=True)


class CashBankAccountSerializer(serializers.ModelSerializer):
    current_balance = serializers.SerializerMethodField()

    class Meta:
        model = CashBankAccount
        fields = [
            "id",
            "account_code",
            "account_name",
            "account_kind",
            "bank_name",
            "branch_name",
            "account_number_masked",
            "ledger_account",
            "opening_balance",
            "current_balance",
            "is_active",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "account_code", "current_balance", "created_by", "created_at", "updated_at"]

    def get_current_balance(self, obj) -> Decimal:
        return compute_bank_account_balance(obj)


class CashBankTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = CashBankTransaction
        fields = [
            "id",
            "transaction_reference",
            "idempotency_key",
            "bank_account",
            "counterparty_account",
            "transaction_type",
            "amount",
            "transaction_date",
            "payment_method",
            "external_reference",
            "status",
            "is_internal_transfer",
            "is_reconciled",
            "reconciled_at",
            "reconciled_by",
            "journal_entry",
            "description",
            "recorded_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "transaction_reference",
            "is_internal_transfer",
            "is_reconciled",
            "reconciled_at",
            "reconciled_by",
            "journal_entry",
            "recorded_by",
            "created_at",
            "updated_at",
        ]


class InternalTransferSerializer(serializers.Serializer):
    from_account = serializers.PrimaryKeyRelatedField(queryset=CashBankAccount.objects.filter(is_active=True))
    to_account = serializers.PrimaryKeyRelatedField(queryset=CashBankAccount.objects.filter(is_active=True))
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, min_value=Decimal("0.01"))
    transfer_date = serializers.DateField()
    payment_method = serializers.ChoiceField(choices=PaymentMethod.choices, default=PaymentMethod.BANK_TRANSFER)
    external_reference = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    description = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")
    idempotency_key = serializers.CharField(max_length=120, required=False, allow_blank=True, allow_null=True)


class CompanyIncomeSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyIncome
        fields = [
            "id",
            "income_reference",
            "idempotency_key",
            "income_category",
            "source_division",
            "source_record_id",
            "property_asset",
            "project",
            "customer",
            "bank_account",
            "description",
            "amount",
            "tax_amount",
            "income_date",
            "payment_method",
            "payment_reference",
            "payment_status",
            "approval_status",
            "supporting_document",
            "journal_entry",
            "created_by",
            "approved_by",
            "approved_at",
            "verified_by",
            "verified_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "income_reference",
            "payment_status",
            "approval_status",
            "journal_entry",
            "created_by",
            "approved_by",
            "approved_at",
            "verified_by",
            "verified_at",
            "created_at",
            "updated_at",
        ]


class IncomeVerifySerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    payment_reference = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class CompanyExpenseSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyExpense
        fields = [
            "id",
            "expense_reference",
            "idempotency_key",
            "expense_category",
            "source_division",
            "source_record_id",
            "property_asset",
            "project",
            "bank_account",
            "vendor_or_payee_name",
            "description",
            "amount",
            "tax_amount",
            "expense_date",
            "due_date",
            "payment_status",
            "payment_method",
            "payment_reference",
            "paid_date",
            "supporting_document",
            "journal_entry",
            "submitted_by",
            "approved_by",
            "approved_at",
            "paid_by",
            "rejection_reason",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "expense_reference",
            "payment_status",
            "payment_method",
            "payment_reference",
            "paid_date",
            "journal_entry",
            "submitted_by",
            "approved_by",
            "approved_at",
            "paid_by",
            "rejection_reason",
            "created_at",
            "updated_at",
        ]


class ExpenseReviewSerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    rejection_reason = serializers.CharField(required=False, allow_blank=True, default="")


class ExpensePaySerializer(serializers.Serializer):
    paid_date = serializers.DateField()
    payment_reference = serializers.CharField(max_length=120)
    payment_method = serializers.ChoiceField(choices=PaymentMethod.choices)


class ReceivablePayableSerializer(serializers.ModelSerializer):
    outstanding_balance = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)

    class Meta:
        model = ReceivablePayable
        fields = [
            "id",
            "reference_number",
            "idempotency_key",
            "entry_kind",
            "category",
            "source_division",
            "source_record_id",
            "party_name",
            "customer",
            "property_asset",
            "project",
            "total_amount",
            "settled_amount",
            "outstanding_balance",
            "due_date",
            "status",
            "notes",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "reference_number",
            "settled_amount",
            "outstanding_balance",
            "status",
            "created_by",
            "created_at",
            "updated_at",
        ]


class ARAPSettleSerializer(serializers.Serializer):
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, min_value=Decimal("0.01"))


class CompanyBudgetSerializer(serializers.ModelSerializer):
    effective_expense_limit = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)

    class Meta:
        model = CompanyBudget
        fields = [
            "id",
            "budget_code",
            "name",
            "fiscal_year",
            "period_type",
            "month",
            "scope_type",
            "division_code",
            "department_name",
            "project",
            "income_target",
            "expense_limit",
            "approved_expense_limit",
            "effective_expense_limit",
            "alert_threshold_pct",
            "status",
            "created_by",
            "approved_by",
            "approved_at",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "budget_code",
            "approved_expense_limit",
            "effective_expense_limit",
            "status",
            "created_by",
            "approved_by",
            "approved_at",
            "created_at",
            "updated_at",
        ]


class TaxRateSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxRate
        fields = ["id", "name", "tax_category", "rate_pct", "effective_from", "effective_to", "is_active", "description", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class TaxRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = TaxRecord
        fields = [
            "id",
            "tax_reference",
            "tax_rate",
            "period_label",
            "taxable_amount",
            "tax_amount",
            "due_date",
            "filing_status",
            "paid_date",
            "payment_reference",
            "supporting_document",
            "notes",
            "recorded_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "tax_reference", "recorded_by", "created_at", "updated_at"]


class InvestmentRecordSerializer(serializers.ModelSerializer):
    class Meta:
        model = InvestmentRecord
        fields = [
            "id",
            "investment_reference",
            "title",
            "investment_type",
            "source_or_investor",
            "investment_date",
            "maturity_date",
            "amount_invested",
            "expected_return",
            "actual_return",
            "status",
            "supporting_document",
            "journal_entry",
            "notes",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "investment_reference", "journal_entry", "created_by", "created_at", "updated_at"]


class LoanRepaymentSerializer(serializers.ModelSerializer):
    class Meta:
        model = LoanRepayment
        fields = [
            "id",
            "repayment_reference",
            "loan",
            "repayment_date",
            "principal_paid",
            "interest_paid",
            "payment_method",
            "payment_reference",
            "journal_entry",
            "recorded_by",
            "created_at",
        ]
        read_only_fields = ["id", "repayment_reference", "loan", "journal_entry", "recorded_by", "created_at"]


class LoanRecordSerializer(serializers.ModelSerializer):
    outstanding_balance = serializers.SerializerMethodField()

    class Meta:
        model = LoanRecord
        fields = [
            "id",
            "loan_reference",
            "loan_direction",
            "counterparty_name",
            "principal_amount",
            "interest_rate_pct",
            "term_months",
            "start_date",
            "maturity_date",
            "status",
            "outstanding_balance",
            "supporting_document",
            "journal_entry",
            "notes",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "loan_reference", "outstanding_balance", "journal_entry", "created_by", "created_at", "updated_at"]

    def get_outstanding_balance(self, obj) -> Decimal:
        return compute_loan_outstanding(obj)


class AgentCommissionSyncSerializer(serializers.Serializer):
    commission_reference = serializers.CharField(max_length=80)
    agent_name = serializers.CharField(max_length=200)
    amount = serializers.DecimalField(max_digits=15, decimal_places=2, min_value=Decimal("0.01"))
    commission_date = serializers.DateField()
    is_paid = serializers.BooleanField(default=False)
    payment_reference = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    due_date = serializers.DateField(required=False, allow_null=True)


class PayrollSyncSerializer(serializers.Serializer):
    payroll_reference = serializers.CharField(max_length=80)
    employee_name = serializers.CharField(max_length=200)
    payroll_period = serializers.CharField(max_length=20)
    net_salary = serializers.DecimalField(max_digits=15, decimal_places=2, min_value=Decimal("0.01"))
    allowances = serializers.DecimalField(max_digits=15, decimal_places=2, default=Decimal("0.00"))
    deductions = serializers.DecimalField(max_digits=15, decimal_places=2, default=Decimal("0.00"))
    payment_date = serializers.DateField()
    is_paid = serializers.BooleanField(default=False)
    payment_reference = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")


class FinancialSyncLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialSyncLog
        fields = [
            "id",
            "source_division",
            "source_record_type",
            "source_record_id",
            "idempotency_key",
            "status",
            "journal_entry",
            "income_record",
            "expense_record",
            "message",
            "synced_by",
            "created_at",
        ]
        read_only_fields = fields


class FinancialAuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialAuditLog
        fields = ["id", "action", "entity_type", "entity_id", "description", "metadata", "performed_by", "created_at"]
        read_only_fields = fields
