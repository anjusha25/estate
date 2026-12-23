"""
Division 07 — Finance, Accounting & Investment Management.

Design rules:
- Single-company shared architecture (no multi-tenant / company FKs).
- Double-entry accounting: every posted JournalEntry must balance (total debits == total credits).
- Posted JournalEntries are immutable; corrections use balanced reversal entries.
- Strict separation of company income vs. landlord funds, security deposits, loans, and capital.
- Unique idempotency keys on JournalEntry, CompanyIncome, CompanyExpense, CashBankTransaction,
  ReceivablePayable, and FinancialSyncLog guarantee zero duplicate accounting entries on retry.
- Bank/cash balances, loan balances, and financial reports are calculated via DB aggregation.
"""

import uuid
from decimal import Decimal

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.db.models import F, Q

from apps.assets.models import PropertyAsset
from apps.core.models import BaseDomainModel, TimeStampedModel
from apps.core.validators import validate_document_file
from apps.crm.models import CustomerProfile
from apps.rentals.models import RentalProperty

ZERO = Decimal("0.00")
USER = settings.AUTH_USER_MODEL


def _generate_ref(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:8].upper()}"


def money_field(**kwargs):
    kwargs.setdefault("max_digits", 15)
    kwargs.setdefault("decimal_places", 2)
    kwargs.setdefault("validators", [MinValueValidator(ZERO)])
    return models.DecimalField(**kwargs)


# ---------------------------------------------------------------------------
# Choices
# ---------------------------------------------------------------------------


class AccountType(models.TextChoices):
    ASSET = "asset", "Asset"
    LIABILITY = "liability", "Liability"
    EQUITY = "equity", "Equity"
    INCOME = "income", "Income"
    EXPENSE = "expense", "Expense"


class JournalStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    POSTED = "posted", "Posted"
    REVERSED = "reversed", "Reversed"


class IncomeCategory(models.TextChoices):
    PROPERTY_SALES = "property_sales", "Property Sales Income"
    RENTAL_COMPANY_OWNED = "rental_company_owned", "Company-Owned Rental Income"
    RENTAL_MANAGEMENT_FEE = "rental_management_fee", "Rental Management / Commission Income"
    BROKERAGE_SERVICE = "brokerage_service", "Brokerage & Service Income"
    PROJECT_INCOME = "project_income", "Project-Related Income"
    MARKETING_SERVICE = "marketing_service", "Marketing & Service Income"
    INVESTMENT_RETURN = "investment_return", "Investment Return Income"
    OTHER = "other", "Other Approved Company Income"


class IncomePaymentStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    PARTIALLY_RECEIVED = "partially_received", "Partially Received"
    RECEIVED = "received", "Received"
    FAILED = "failed", "Failed"
    CANCELLED = "cancelled", "Cancelled"
    REFUNDED = "refunded", "Refunded"


class ApprovalStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class ExpenseCategory(models.TextChoices):
    PROPERTY_ACQUISITION = "property_acquisition", "Property Acquisition Expense"
    CONSTRUCTION_DEVELOPMENT = "construction_development", "Construction & Development Expense"
    RENTAL_OPERATIONS = "rental_operations", "Rental Operations Expense"
    MAINTENANCE = "maintenance", "Maintenance Expense"
    EMPLOYEE_SALARY = "employee_salary", "Employee Salaries & Payroll"
    AGENT_COMMISSION = "agent_commission", "Agent Commissions"
    MARKETING_ADVERTISING = "marketing_advertising", "Marketing & Advertising Expense"
    OFFICE_ADMIN = "office_admin", "Office & Administration Expense"
    LEGAL_DOCUMENTATION = "legal_documentation", "Legal & Documentation Expense"
    TAX_STATUTORY = "tax_statutory", "Taxes & Statutory Expense"
    OTHER = "other", "Other Approved Expense"


class FinanceExpenseStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    PARTIALLY_PAID = "partially_paid", "Partially Paid"
    APPROVED = "approved", "Approved (Unpaid)"
    PAID = "paid", "Paid"
    CANCELLED = "cancelled", "Cancelled"


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    BANK_TRANSFER = "bank_transfer", "Bank Transfer"
    UPI = "upi", "UPI / Digital Wallet"
    CHEQUE = "cheque", "Cheque"
    CARD = "card", "Card"
    OTHER = "other", "Other"


class ReceivablePayableKind(models.TextChoices):
    RECEIVABLE = "receivable", "Accounts Receivable"
    PAYABLE = "payable", "Accounts Payable"


class ReceivablePayableCategory(models.TextChoices):
    TRANSACTION_INSTALLMENT = "transaction_installment", "Property Transaction Installment"
    RENTAL_RECEIVABLE = "rental_receivable", "Rental Receivable"
    SERVICE_FEE = "service_fee", "Service Fee / Commission Receivable"
    SUPPLIER_BILL = "supplier_bill", "Supplier Bill Payable"
    CONTRACTOR_BILL = "contractor_bill", "Contractor Bill Payable"
    AGENT_COMMISSION = "agent_commission", "Agent Commission Payable"
    EMPLOYEE_SALARY = "employee_salary", "Employee Salary Payable"
    LANDLORD_SETTLEMENT = "landlord_settlement", "Landlord Settlement Payable"
    OTHER = "other", "Other"


class ReceivablePayableStatus(models.TextChoices):
    OPEN = "open", "Open"
    PARTIALLY_SETTLED = "partially_settled", "Partially Settled"
    SETTLED = "settled", "Settled"
    OVERDUE = "overdue", "Overdue"
    CANCELLED = "cancelled", "Cancelled"


class CashBankKind(models.TextChoices):
    CASH = "cash", "Cash Account"
    BANK = "bank", "Bank Account"


class CashBankTransactionType(models.TextChoices):
    DEPOSIT = "deposit", "Deposit / Receipt"
    WITHDRAWAL = "withdrawal", "Withdrawal / Payment"
    TRANSFER_IN = "transfer_in", "Internal Transfer In"
    TRANSFER_OUT = "transfer_out", "Internal Transfer Out"


class CashBankTransactionStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    CLEARED = "cleared", "Cleared"
    FAILED = "failed", "Failed"
    CANCELLED = "cancelled", "Cancelled"


class BudgetPeriodType(models.TextChoices):
    ANNUAL = "annual", "Annual"
    QUARTERLY = "quarterly", "Quarterly"
    MONTHLY = "monthly", "Monthly"


class BudgetScopeType(models.TextChoices):
    COMPANY = "company", "Company-Wide"
    DIVISION = "division", "Division"
    DEPARTMENT = "department", "Department"
    PROJECT = "project", "Project"


class CompanyBudgetStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    APPROVED = "approved", "Approved"
    CLOSED = "closed", "Closed"


class TaxCategory(models.TextChoices):
    GST_VAT = "gst_vat", "GST / VAT"
    INCOME_TAX = "income_tax", "Corporate Income Tax"
    PROPERTY_TAX = "property_tax", "Property Tax"
    STAMP_DUTY = "stamp_duty", "Stamp Duty / Registration Tax"
    TDS_WITHHOLDING = "tds_withholding", "TDS / Withholding Tax"
    OTHER = "other", "Other Statutory Tax"


class TaxFilingStatus(models.TextChoices):
    PENDING = "pending", "Pending"
    FILED = "filed", "Filed"
    PAID = "paid", "Paid"
    OVERDUE = "overdue", "Overdue"


class InvestmentType(models.TextChoices):
    COMPANY_INVESTMENT = "company_investment", "Company Investment"
    OWNER_CAPITAL = "owner_capital_contribution", "Owner Capital Contribution"
    PROPERTY_INVESTMENT = "property_investment", "Property Investment"
    PROJECT_INVESTMENT = "project_investment", "Project Investment"
    FIXED_DEPOSIT = "fixed_deposit", "Fixed Deposit / Treasury"
    OTHER = "other", "Other Investment"


class InvestmentStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    MATURED = "matured", "Matured"
    CLOSED = "closed", "Closed"
    CANCELLED = "cancelled", "Cancelled"


class LoanDirection(models.TextChoices):
    RECEIVED = "received", "Loan Received (Liability)"
    GIVEN = "given", "Loan Given (Asset)"


class LoanStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    CLOSED = "closed", "Closed"
    DEFAULTED = "defaulted", "Defaulted"
    CANCELLED = "cancelled", "Cancelled"


class SyncLogStatus(models.TextChoices):
    SYNCED = "synced", "Synced"
    SKIPPED = "skipped", "Skipped"
    FAILED = "failed", "Failed"


# ---------------------------------------------------------------------------
# 1. Chart of Accounts & Double-Entry Accounting
# ---------------------------------------------------------------------------


class ChartOfAccount(TimeStampedModel):
    account_code = models.CharField(max_length=32, unique=True, db_index=True)
    name = models.CharField(max_length=200)
    account_type = models.CharField(max_length=16, choices=AccountType.choices, db_index=True)
    account_category = models.CharField(max_length=60, blank=True, default="", db_index=True)
    parent = models.ForeignKey(
        "self", on_delete=models.SET_NULL, null=True, blank=True, related_name="children"
    )
    description = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    is_system_account = models.BooleanField(default=False)

    class Meta:
        db_table = "finance_account"
        ordering = ["account_code"]
        indexes = [models.Index(fields=["account_type", "is_active"], name="idx_facc_type_active")]

    def __str__(self) -> str:
        return f"{self.account_code} — {self.name} ({self.account_type})"


class JournalEntry(TimeStampedModel):
    journal_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    entry_date = models.DateField(db_index=True)
    description = models.CharField(max_length=300)
    source_division = models.CharField(max_length=8, default="07", db_index=True)
    source_record_type = models.CharField(max_length=80, blank=True, default="")
    source_record_id = models.CharField(max_length=80, blank=True, default="")
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True)
    status = models.CharField(
        max_length=16, choices=JournalStatus.choices, default=JournalStatus.DRAFT, db_index=True
    )
    reversed_entry = models.OneToOneField(
        "self", on_delete=models.PROTECT, null=True, blank=True, related_name="reversal_entry"
    )
    reversal_reason = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_journal_entries"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_journal_entries"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    posted_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="posted_journal_entries"
    )
    posted_at = models.DateTimeField(null=True, blank=True)
    reversed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="reversed_journal_entries"
    )
    reversed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "finance_journal_entry"
        ordering = ["-entry_date", "-id"]
        indexes = [
            models.Index(fields=["status", "entry_date"], name="idx_fjrn_status_date"),
            models.Index(fields=["source_division", "source_record_id"], name="idx_fjrn_src_div_id"),
        ]

    def save(self, *args, **kwargs):
        if not self.journal_reference:
            self.journal_reference = _generate_ref("KST-JRN")
        super().save(*args, **kwargs)


class JournalLine(models.Model):
    journal_entry = models.ForeignKey(JournalEntry, on_delete=models.CASCADE, related_name="lines")
    account = models.ForeignKey(ChartOfAccount, on_delete=models.PROTECT, related_name="journal_lines")
    description = models.CharField(max_length=255, blank=True, default="")
    debit = money_field(default=ZERO)
    credit = money_field(default=ZERO)
    property_asset = models.ForeignKey(
        PropertyAsset, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_journal_lines"
    )
    customer = models.ForeignKey(
        CustomerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_journal_lines"
    )

    class Meta:
        db_table = "finance_journal_line"
        ordering = ["id"]
        indexes = [models.Index(fields=["account", "journal_entry"], name="idx_fjline_acc_jrn")]
        constraints = [
            models.CheckConstraint(
                condition=(Q(debit__gt=0) & Q(credit=0)) | (Q(credit__gt=0) & Q(debit=0)),
                name="ck_fjline_single_sided_positive",
            ),
        ]


# ---------------------------------------------------------------------------
# 2. Cash & Bank Management
# ---------------------------------------------------------------------------


class CashBankAccount(BaseDomainModel):
    """Company cash or bank account. Never stores banking passwords, PINs, or credentials."""

    account_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    account_name = models.CharField(max_length=200, unique=True)
    account_kind = models.CharField(max_length=12, choices=CashBankKind.choices, db_index=True)
    bank_name = models.CharField(max_length=200, blank=True, default="")
    branch_name = models.CharField(max_length=200, blank=True, default="")
    account_number_masked = models.CharField(max_length=40, blank=True, default="")
    ledger_account = models.ForeignKey(
        ChartOfAccount, on_delete=models.PROTECT, null=True, blank=True, related_name="cash_bank_accounts"
    )
    opening_balance = models.DecimalField(max_digits=16, decimal_places=2, default=ZERO)
    is_active = models.BooleanField(default=True, db_index=True)
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_bank_accounts"
    )

    class Meta:
        db_table = "finance_bank_account"
        ordering = ["account_kind", "account_name"]

    def save(self, *args, **kwargs):
        if not self.account_code:
            self.account_code = _generate_ref("KST-BNK")
        super().save(*args, **kwargs)


class CashBankTransaction(TimeStampedModel):
    transaction_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True)
    bank_account = models.ForeignKey(CashBankAccount, on_delete=models.PROTECT, related_name="transactions")
    counterparty_account = models.ForeignKey(
        CashBankAccount, on_delete=models.PROTECT, null=True, blank=True, related_name="counterparty_transactions"
    )
    transaction_type = models.CharField(max_length=20, choices=CashBankTransactionType.choices, db_index=True)
    amount = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    transaction_date = models.DateField(db_index=True)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.BANK_TRANSFER)
    external_reference = models.CharField(max_length=120, blank=True, default="")
    status = models.CharField(
        max_length=16, choices=CashBankTransactionStatus.choices, default=CashBankTransactionStatus.CLEARED, db_index=True
    )
    is_internal_transfer = models.BooleanField(default=False, db_index=True)
    is_reconciled = models.BooleanField(default=False, db_index=True)
    reconciled_at = models.DateTimeField(null=True, blank=True)
    reconciled_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="reconciled_bank_transactions"
    )
    journal_entry = models.ForeignKey(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="bank_transactions"
    )
    description = models.CharField(max_length=300, blank=True, default="")
    recorded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="recorded_bank_transactions"
    )

    class Meta:
        db_table = "finance_bank_transaction"
        ordering = ["-transaction_date", "-id"]
        indexes = [models.Index(fields=["bank_account", "status", "transaction_date"], name="idx_fcbt_acc_stat_date")]

    def save(self, *args, **kwargs):
        if not self.transaction_reference:
            self.transaction_reference = _generate_ref("KST-CBT")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 3. Company Income & Expense Management
# ---------------------------------------------------------------------------


class CompanyIncome(BaseDomainModel):
    income_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True)
    income_category = models.CharField(max_length=32, choices=IncomeCategory.choices, db_index=True)
    source_division = models.CharField(max_length=8, default="07", db_index=True)
    source_record_id = models.CharField(max_length=80, blank=True, default="")
    property_asset = models.ForeignKey(
        PropertyAsset, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_incomes"
    )
    rental_property = models.ForeignKey(
        RentalProperty, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_incomes"
    )
    customer = models.ForeignKey(
        CustomerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_incomes"
    )
    bank_account = models.ForeignKey(
        CashBankAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name="incomes"
    )
    title = models.CharField(max_length=200, blank=True, default="")
    description = models.CharField(max_length=300)
    amount = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    received_amount = money_field(default=ZERO)
    remarks = models.TextField(blank=True, default="")
    tax_amount = money_field(default=ZERO)
    income_date = models.DateField(db_index=True)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.BANK_TRANSFER)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    payment_status = models.CharField(
        max_length=24, choices=IncomePaymentStatus.choices, default=IncomePaymentStatus.PENDING, db_index=True
    )
    approval_status = models.CharField(
        max_length=16, choices=ApprovalStatus.choices, default=ApprovalStatus.PENDING, db_index=True
    )
    supporting_document = models.FileField(
        upload_to="finance/incomes/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    journal_entry = models.OneToOneField(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="income_record"
    )
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_company_incomes"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_company_incomes"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    verified_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="verified_company_incomes"
    )
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "finance_income"
        ordering = ["-income_date", "-id"]
        indexes = [
            models.Index(fields=["payment_status", "income_date"], name="idx_finc_status_date"),
            models.Index(fields=["source_division", "income_category"], name="idx_finc_div_cat"),
        ]

    def save(self, *args, **kwargs):
        if not self.income_reference:
            self.income_reference = _generate_ref("KST-INC")
        super().save(*args, **kwargs)


class CompanyExpense(BaseDomainModel):
    expense_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True)
    expense_category = models.CharField(max_length=32, choices=ExpenseCategory.choices, db_index=True)
    source_division = models.CharField(max_length=8, default="07", db_index=True)
    source_record_id = models.CharField(max_length=80, blank=True, default="")
    property_asset = models.ForeignKey(
        PropertyAsset, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_expenses"
    )
    bank_account = models.ForeignKey(
        CashBankAccount, on_delete=models.SET_NULL, null=True, blank=True, related_name="expenses"
    )
    vendor_or_payee_name = models.CharField(max_length=200, blank=True, default="")
    title = models.CharField(max_length=200, blank=True, default="")
    description = models.CharField(max_length=300)
    amount = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    paid_amount = money_field(default=ZERO)
    remarks = models.TextField(blank=True, default="")
    tax_amount = money_field(default=ZERO)
    expense_date = models.DateField(db_index=True)
    due_date = models.DateField(null=True, blank=True)
    payment_status = models.CharField(
        max_length=24, choices=FinanceExpenseStatus.choices, default=FinanceExpenseStatus.PENDING, db_index=True
    )
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, blank=True, default="")
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    paid_date = models.DateField(null=True, blank=True)
    supporting_document = models.FileField(
        upload_to="finance/expenses/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    journal_entry = models.OneToOneField(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="expense_record"
    )
    submitted_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="submitted_company_expenses"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_company_expenses"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    paid_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="paid_company_expenses"
    )
    rejection_reason = models.TextField(blank=True, default="")

    class Meta:
        db_table = "finance_expense"
        ordering = ["-expense_date", "-id"]
        indexes = [
            models.Index(fields=["payment_status", "expense_date"], name="idx_fexp_status_date"),
            models.Index(fields=["source_division", "expense_category"], name="idx_fexp_div_cat"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(payment_status="paid") | (Q(paid_date__isnull=False) & ~Q(payment_reference="")),
                name="ck_fexp_paid_requires_details",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.expense_reference:
            self.expense_reference = _generate_ref("KST-EXP")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 4. Accounts Receivable & Accounts Payable
# ---------------------------------------------------------------------------


class ReceivablePayable(BaseDomainModel):
    reference_number = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    idempotency_key = models.CharField(max_length=120, unique=True, null=True, blank=True)
    entry_kind = models.CharField(max_length=16, choices=ReceivablePayableKind.choices, db_index=True)
    category = models.CharField(max_length=32, choices=ReceivablePayableCategory.choices, db_index=True)
    source_division = models.CharField(max_length=8, default="07", db_index=True)
    source_record_id = models.CharField(max_length=80, blank=True, default="")
    party_name = models.CharField(max_length=200)
    customer = models.ForeignKey(
        CustomerProfile, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_ar_ap"
    )
    property_asset = models.ForeignKey(
        PropertyAsset, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_ar_ap"
    )
    total_amount = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    settled_amount = money_field(default=ZERO)
    due_date = models.DateField(db_index=True)
    status = models.CharField(
        max_length=24, choices=ReceivablePayableStatus.choices, default=ReceivablePayableStatus.OPEN, db_index=True
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_ar_ap"
    )

    class Meta:
        db_table = "finance_receivable_payable"
        ordering = ["due_date", "-id"]
        indexes = [models.Index(fields=["entry_kind", "status", "due_date"], name="idx_farp_kind_stat_due")]

    @property
    def outstanding_balance(self) -> Decimal:
        bal = (self.total_amount or ZERO) - (self.settled_amount or ZERO)
        return bal if bal > ZERO else ZERO

    def save(self, *args, **kwargs):
        if not self.reference_number:
            self.reference_number = _generate_ref("KST-ARP")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 5. Company Budgets
# ---------------------------------------------------------------------------


class CompanyBudget(BaseDomainModel):
    budget_code = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    name = models.CharField(max_length=200)
    fiscal_year = models.PositiveSmallIntegerField(db_index=True)
    period_type = models.CharField(max_length=16, choices=BudgetPeriodType.choices, default=BudgetPeriodType.ANNUAL)
    month = models.PositiveSmallIntegerField(
        null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(12)]
    )
    scope_type = models.CharField(max_length=16, choices=BudgetScopeType.choices, default=BudgetScopeType.COMPANY)
    division_code = models.CharField(max_length=8, blank=True, default="")
    department_name = models.CharField(max_length=120, blank=True, default="")
    income_target = money_field(default=ZERO)
    expense_limit = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    approved_expense_limit = money_field(default=ZERO)
    alert_threshold_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=Decimal("90.00"),
        validators=[MinValueValidator(ZERO), MaxValueValidator(Decimal("100"))],
    )
    status = models.CharField(
        max_length=16, choices=CompanyBudgetStatus.choices, default=CompanyBudgetStatus.DRAFT, db_index=True
    )
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_company_budgets"
    )
    approved_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="approved_company_budgets"
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    notes = models.TextField(blank=True, default="")

    class Meta:
        db_table = "finance_budget"
        ordering = ["-fiscal_year", "-id"]

    @property
    def effective_expense_limit(self) -> Decimal:
        return self.approved_expense_limit if self.status == CompanyBudgetStatus.APPROVED else self.expense_limit

    def save(self, *args, **kwargs):
        if not self.budget_code:
            self.budget_code = _generate_ref("KST-BDG")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 6. Tax & Statutory Tracking
# ---------------------------------------------------------------------------


class TaxRate(TimeStampedModel):
    name = models.CharField(max_length=120, unique=True)
    tax_category = models.CharField(max_length=24, choices=TaxCategory.choices, db_index=True)
    rate_pct = models.DecimalField(
        max_digits=5, decimal_places=2, validators=[MinValueValidator(ZERO), MaxValueValidator(Decimal("100"))]
    )
    effective_from = models.DateField()
    effective_to = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    description = models.TextField(blank=True, default="")

    class Meta:
        db_table = "finance_tax_rate"
        ordering = ["tax_category", "name"]


class TaxRecord(TimeStampedModel):
    tax_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    tax_rate = models.ForeignKey(TaxRate, on_delete=models.PROTECT, related_name="records")
    period_label = models.CharField(max_length=32, db_index=True)
    taxable_amount = money_field()
    tax_amount = money_field()
    due_date = models.DateField(db_index=True)
    filing_status = models.CharField(
        max_length=16, choices=TaxFilingStatus.choices, default=TaxFilingStatus.PENDING, db_index=True
    )
    paid_date = models.DateField(null=True, blank=True)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    supporting_document = models.FileField(
        upload_to="finance/taxes/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    notes = models.TextField(blank=True, default="")
    recorded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="recorded_tax_records"
    )

    class Meta:
        db_table = "finance_tax_record"
        ordering = ["-due_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.tax_reference:
            self.tax_reference = _generate_ref("KST-TAX")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 7. Investments & Loans
# ---------------------------------------------------------------------------


class InvestmentRecord(BaseDomainModel):
    investment_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    title = models.CharField(max_length=200)
    investment_type = models.CharField(max_length=32, choices=InvestmentType.choices, db_index=True)
    source_or_investor = models.CharField(max_length=200, blank=True, default="")
    investment_date = models.DateField(db_index=True)
    maturity_date = models.DateField(null=True, blank=True)
    amount_invested = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    expected_return = money_field(default=ZERO)
    actual_return = money_field(default=ZERO)
    status = models.CharField(
        max_length=16, choices=InvestmentStatus.choices, default=InvestmentStatus.ACTIVE, db_index=True
    )
    supporting_document = models.FileField(
        upload_to="finance/investments/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    journal_entry = models.ForeignKey(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="investments"
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_investments"
    )

    class Meta:
        db_table = "finance_investment"
        ordering = ["-investment_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.investment_reference:
            self.investment_reference = _generate_ref("KST-INV")
        super().save(*args, **kwargs)


class LoanRecord(BaseDomainModel):
    loan_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    loan_direction = models.CharField(max_length=16, choices=LoanDirection.choices, default=LoanDirection.RECEIVED, db_index=True)
    counterparty_name = models.CharField(max_length=200)
    principal_amount = money_field(validators=[MinValueValidator(Decimal("0.01"))])
    interest_rate_pct = models.DecimalField(
        max_digits=5, decimal_places=2, default=ZERO, validators=[MinValueValidator(ZERO)]
    )
    term_months = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    start_date = models.DateField(db_index=True)
    maturity_date = models.DateField()
    status = models.CharField(max_length=16, choices=LoanStatus.choices, default=LoanStatus.ACTIVE, db_index=True)
    supporting_document = models.FileField(
        upload_to="finance/loans/%Y/%m/", validators=[validate_document_file], null=True, blank=True
    )
    journal_entry = models.ForeignKey(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="loans"
    )
    notes = models.TextField(blank=True, default="")
    created_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_loans"
    )

    class Meta:
        db_table = "finance_loan"
        ordering = ["-start_date", "-id"]
        constraints = [
            models.CheckConstraint(condition=Q(maturity_date__gte=F("start_date")), name="ck_floan_dates"),
        ]

    def save(self, *args, **kwargs):
        if not self.loan_reference:
            self.loan_reference = _generate_ref("KST-LON")
        super().save(*args, **kwargs)


class LoanRepayment(TimeStampedModel):
    repayment_reference = models.CharField(max_length=40, unique=True, db_index=True, blank=True)
    loan = models.ForeignKey(LoanRecord, on_delete=models.PROTECT, related_name="repayments")
    repayment_date = models.DateField(db_index=True)
    principal_paid = money_field(default=ZERO)
    interest_paid = money_field(default=ZERO)
    payment_method = models.CharField(max_length=20, choices=PaymentMethod.choices, default=PaymentMethod.BANK_TRANSFER)
    payment_reference = models.CharField(max_length=120, blank=True, default="")
    journal_entry = models.ForeignKey(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="loan_repayments"
    )
    recorded_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="recorded_loan_repayments"
    )

    class Meta:
        db_table = "finance_loan_repayment"
        ordering = ["-repayment_date", "-id"]

    def save(self, *args, **kwargs):
        if not self.repayment_reference:
            self.repayment_reference = _generate_ref("KST-LRP")
        super().save(*args, **kwargs)


# ---------------------------------------------------------------------------
# 8. Synchronization & Financial Audit Logs
# ---------------------------------------------------------------------------


class FinancialSyncLog(models.Model):
    source_division = models.CharField(max_length=8, db_index=True)
    source_record_type = models.CharField(max_length=80)
    source_record_id = models.CharField(max_length=80)
    idempotency_key = models.CharField(max_length=120, unique=True, db_index=True)
    status = models.CharField(max_length=16, choices=SyncLogStatus.choices, db_index=True)
    journal_entry = models.ForeignKey(
        JournalEntry, on_delete=models.SET_NULL, null=True, blank=True, related_name="sync_logs"
    )
    income_record = models.ForeignKey(
        CompanyIncome, on_delete=models.SET_NULL, null=True, blank=True, related_name="sync_logs"
    )
    expense_record = models.ForeignKey(
        CompanyExpense, on_delete=models.SET_NULL, null=True, blank=True, related_name="sync_logs"
    )
    message = models.TextField(blank=True, default="")
    synced_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_sync_logs"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "finance_sync_log"
        ordering = ["-created_at", "-id"]


class FinancialAuditLog(models.Model):
    action = models.CharField(max_length=80, db_index=True)
    entity_type = models.CharField(max_length=60, blank=True, default="")
    entity_id = models.PositiveBigIntegerField(null=True, blank=True)
    description = models.TextField(blank=True, default="")
    metadata = models.JSONField(default=dict, blank=True)
    performed_by = models.ForeignKey(
        USER, on_delete=models.SET_NULL, null=True, blank=True, related_name="finance_audit_logs"
    )
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        db_table = "finance_audit_log"
        ordering = ["-created_at", "-id"]
