"""
Business service layer for Division 07 — Finance, Accounting & Investment Management.

Provides:
- Default Chart of Accounts bootstrapper.
- Double-entry Journal Entry creation, validation, posting, and immutable reversal.
- Company Income, Expense, AR/AP, Cash/Bank, Internal Transfer, Budget, Tax,
  Investment, and Loan workflows.
- Idempotent, retry-safe cross-division financial synchronization for Divisions 04, 05, 06,
  plus clean integration interfaces for Division 08 (commissions) and Division 11 (payroll).
- Finance dashboard and accounting reports (Trial Balance, P&L, Balance Sheet obeying
  Assets = Liabilities + Equity, Cash Flow, General Ledger, Budget vs Actual).
"""

from __future__ import annotations

from datetime import date
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.assets.models import ExpensePaymentStatus, FinanceSyncStatus
from apps.finance.models import (
    AccountType,
    ApprovalStatus,
    CashBankAccount,
    CashBankKind,
    CashBankTransaction,
    CashBankTransactionStatus,
    CashBankTransactionType,
    ChartOfAccount,
    CompanyBudget,
    CompanyBudgetStatus,
    CompanyExpense,
    CompanyIncome,
    ExpenseCategory,
    FinanceExpenseStatus,
    FinancialAuditLog,
    FinancialSyncLog,
    IncomeCategory,
    IncomePaymentStatus,
    InvestmentRecord,
    InvestmentType,
    JournalEntry,
    JournalLine,
    JournalStatus,
    LoanDirection,
    LoanRecord,
    LoanRepayment,
    LoanStatus,
    PaymentMethod,
    ReceivablePayable,
    ReceivablePayableCategory,
    ReceivablePayableKind,
    ReceivablePayableStatus,
    SyncLogStatus,
    TaxRecord,
)
from apps.rentals.models import (
    LandlordSettlement,
    RentPayment,
    RentPaymentStatus,
    RentalExpense,
    SecurityDeposit,
    SettlementStatus,
)

ZERO = Decimal("0.00")
MONEY_FIELD = DecimalField(max_digits=15, decimal_places=2)

DEFAULT_ACCOUNTS = [
    ("1000", "Cash on Hand", AccountType.ASSET, "cash"),
    ("1010", "Operating Bank Account", AccountType.ASSET, "bank"),
    ("1100", "Accounts Receivable", AccountType.ASSET, "receivable"),
    ("1200", "Company Investments & Fixed Deposits", AccountType.ASSET, "investment"),
    ("1300", "Loans Receivable", AccountType.ASSET, "loan_receivable"),
    ("2000", "Accounts Payable", AccountType.LIABILITY, "payable"),
    ("2100", "Tenant Security Deposits & Client Escrow", AccountType.LIABILITY, "escrow"),
    ("2200", "Landlord Funds Payable", AccountType.LIABILITY, "landlord_payable"),
    ("2300", "Loans Payable", AccountType.LIABILITY, "loan_payable"),
    ("2400", "Taxes Payable", AccountType.LIABILITY, "tax_payable"),
    ("2500", "Payroll & Salaries Payable", AccountType.LIABILITY, "payroll_payable"),
    ("3000", "Owner Capital & Equity", AccountType.EQUITY, "capital"),
    ("4000", "Property Sales Revenue", AccountType.INCOME, "operating_income"),
    ("4100", "Company-Owned Rental Revenue", AccountType.INCOME, "operating_income"),
    ("4200", "Rental Management Fee Income", AccountType.INCOME, "operating_income"),
    ("4300", "Brokerage & Service Income", AccountType.INCOME, "operating_income"),
    ("4400", "Investment Return Income", AccountType.INCOME, "investment_income"),
    ("5000", "Property Acquisition & Construction Expense", AccountType.EXPENSE, "operating_expense"),
    ("5100", "Rental & Maintenance Operations Expense", AccountType.EXPENSE, "operating_expense"),
    ("5200", "Agent Commission Expense", AccountType.EXPENSE, "operating_expense"),
    ("5300", "Marketing & Advertising Expense", AccountType.EXPENSE, "operating_expense"),
    ("5400", "Employee Salaries & Payroll Expense", AccountType.EXPENSE, "operating_expense"),
    ("5500", "Office, Legal & Statutory Expense", AccountType.EXPENSE, "operating_expense"),
    ("5600", "Loan Interest Expense", AccountType.EXPENSE, "financing_expense"),
]

INCOME_CATEGORY_ACCOUNT_CODE = {
    IncomeCategory.PROPERTY_SALES: "4000",
    IncomeCategory.RENTAL_COMPANY_OWNED: "4100",
    IncomeCategory.RENTAL_MANAGEMENT_FEE: "4200",
    IncomeCategory.BROKERAGE_SERVICE: "4300",
    IncomeCategory.PROJECT_INCOME: "4000",
    IncomeCategory.MARKETING_SERVICE: "4300",
    IncomeCategory.INVESTMENT_RETURN: "4400",
    IncomeCategory.OTHER: "4300",
}

EXPENSE_CATEGORY_ACCOUNT_CODE = {
    ExpenseCategory.PROPERTY_ACQUISITION: "5000",
    ExpenseCategory.CONSTRUCTION_DEVELOPMENT: "5000",
    ExpenseCategory.RENTAL_OPERATIONS: "5100",
    ExpenseCategory.MAINTENANCE: "5100",
    ExpenseCategory.AGENT_COMMISSION: "5200",
    ExpenseCategory.MARKETING_ADVERTISING: "5300",
    ExpenseCategory.EMPLOYEE_SALARY: "5400",
    ExpenseCategory.OFFICE_ADMIN: "5500",
    ExpenseCategory.LEGAL_DOCUMENTATION: "5500",
    ExpenseCategory.TAX_STATUTORY: "5500",
    ExpenseCategory.OTHER: "5500",
}


def log_finance_audit(
    action: str,
    *,
    entity_type: str = "",
    entity_id: int | None = None,
    description: str = "",
    metadata: dict | None = None,
    performed_by=None,
) -> FinancialAuditLog:
    return FinancialAuditLog.objects.create(
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        description=description,
        metadata=metadata or {},
        performed_by=performed_by,
    )


def ensure_default_chart_of_accounts() -> dict[str, ChartOfAccount]:
    accounts = {}
    for code, name, acc_type, category in DEFAULT_ACCOUNTS:
        acc, _ = ChartOfAccount.objects.get_or_create(
            account_code=code,
            defaults={
                "name": name,
                "account_type": acc_type,
                "account_category": category,
                "is_active": True,
                "is_system_account": True,
            },
        )
        accounts[code] = acc
    return accounts


# ---------------------------------------------------------------------------
# 1. Double-Entry Journal Accounting
# ---------------------------------------------------------------------------


def _validate_journal_lines(lines_data: list[dict]) -> tuple[Decimal, Decimal]:
    if not lines_data or len(lines_data) < 2:
        raise ValidationError({"lines": "A journal entry must contain at least 2 lines."})

    total_debit = ZERO
    total_credit = ZERO
    for idx, line in enumerate(lines_data):
        acc = line["account"]
        if not acc.is_active:
            raise ValidationError({"lines": f"Account {acc.account_code} is inactive."})
        debit = Decimal(str(line.get("debit", ZERO)))
        credit = Decimal(str(line.get("credit", ZERO)))
        if (debit > ZERO and credit > ZERO) or (debit <= ZERO and credit <= ZERO):
            raise ValidationError(
                {"lines": f"Line {idx + 1} must have strictly positive debit OR credit, not both."}
            )
        total_debit += debit
        total_credit += credit
    return total_debit, total_credit


@transaction.atomic
def create_journal_entry(
    *,
    entry_date: date,
    description: str,
    lines_data: list[dict],
    user,
    source_division: str = "07",
    source_record_type: str = "",
    source_record_id: str = "",
    idempotency_key: str | None = None,
    auto_post: bool = False,
) -> JournalEntry:
    if idempotency_key:
        existing = JournalEntry.objects.filter(idempotency_key=idempotency_key).first()
        if existing is not None:
            raise ValidationError(
                {"idempotency_key": f"Duplicate journal entry (already recorded as {existing.journal_reference})."}
            )

    total_debit, total_credit = _validate_journal_lines(lines_data)
    if auto_post and total_debit != total_credit:
        raise ValidationError(
            {"lines": f"Cannot post unbalanced journal entry: debit ({total_debit}) != credit ({total_credit})."}
        )

    entry = JournalEntry.objects.create(
        entry_date=entry_date,
        description=description,
        source_division=source_division,
        source_record_type=source_record_type,
        source_record_id=str(source_record_id or ""),
        idempotency_key=idempotency_key,
        status=JournalStatus.DRAFT,
        created_by=user,
    )

    for line in lines_data:
        JournalLine.objects.create(
            journal_entry=entry,
            account=line["account"],
            description=line.get("description", ""),
            debit=Decimal(str(line.get("debit", ZERO))),
            credit=Decimal(str(line.get("credit", ZERO))),
            property_asset=line.get("property_asset"),
            customer=line.get("customer"),
        )

    if auto_post:
        entry = post_journal_entry(entry, user)
    else:
        log_finance_audit(
            "journal_created",
            entity_type="JournalEntry",
            entity_id=entry.id,
            description=f"Draft journal {entry.journal_reference} created.",
            performed_by=user,
        )
    return entry


@transaction.atomic
def post_journal_entry(entry: JournalEntry, user) -> JournalEntry:
    entry = JournalEntry.objects.select_for_update().get(pk=entry.pk)
    if entry.status != JournalStatus.DRAFT:
        raise ValidationError({"status": f"Only draft journal entries can be posted (current: '{entry.status}')."})

    agg = entry.lines.aggregate(
        total_debit=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD),
        total_credit=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD),
        line_count=Count("id"),
    )
    if agg["line_count"] < 2:
        raise ValidationError({"lines": "Journal entry must have at least 2 lines before posting."})
    if agg["total_debit"] <= ZERO or agg["total_debit"] != agg["total_credit"]:
        raise ValidationError(
            {
                "lines": (
                    f"Unbalanced journal entry cannot be posted: "
                    f"total debit ({agg['total_debit']}) != total credit ({agg['total_credit']})."
                )
            }
        )

    now = timezone.now()
    entry.status = JournalStatus.POSTED
    entry.approved_by = entry.approved_by or user
    entry.approved_at = entry.approved_at or now
    entry.posted_by = user
    entry.posted_at = now
    entry.save()

    log_finance_audit(
        "journal_posted",
        entity_type="JournalEntry",
        entity_id=entry.id,
        description=f"Journal {entry.journal_reference} posted (total {agg['total_debit']}).",
        performed_by=user,
    )
    return entry


@transaction.atomic
def reverse_journal_entry(
    entry: JournalEntry,
    user,
    *,
    reason: str,
    reversal_date: date | None = None,
) -> tuple[JournalEntry, JournalEntry]:
    entry = JournalEntry.objects.select_for_update().get(pk=entry.pk)
    if entry.status != JournalStatus.POSTED:
        raise ValidationError({"status": "Only posted journal entries can be reversed."})
    if hasattr(entry, "reversal_entry") and entry.reversal_entry is not None:
        raise ValidationError({"journal": "This journal entry has already been reversed."})
    if not reason or not reason.strip():
        raise ValidationError({"reason": "A reversal reason is required."})

    rev_lines = [
        {
            "account": line.account,
            "description": f"Reversal of {entry.journal_reference}: {line.description}",
            "debit": line.credit,
            "credit": line.debit,
            "property_asset": line.property_asset,
            "customer": line.customer,
        }
        for line in entry.lines.select_related("account").all()
    ]

    reversal = create_journal_entry(
        entry_date=reversal_date or timezone.localdate(),
        description=f"Reversal of {entry.journal_reference}: {reason.strip()}",
        lines_data=rev_lines,
        user=user,
        source_division=entry.source_division,
        source_record_type=entry.source_record_type,
        source_record_id=entry.source_record_id,
        auto_post=True,
    )
    reversal.reversed_entry = entry
    reversal.save(update_fields=["reversed_entry", "updated_at"])

    entry.status = JournalStatus.REVERSED
    entry.reversed_by = user
    entry.reversed_at = timezone.now()
    entry.reversal_reason = reason.strip()
    entry.save()

    log_finance_audit(
        "journal_reversed",
        entity_type="JournalEntry",
        entity_id=entry.id,
        description=f"Journal {entry.journal_reference} reversed by {reversal.journal_reference}.",
        performed_by=user,
    )
    return entry, reversal


# ---------------------------------------------------------------------------
# 2. Cash & Bank Management
# ---------------------------------------------------------------------------


def compute_bank_account_balance(account: CashBankAccount) -> Decimal:
    cleared = account.transactions.filter(status=CashBankTransactionStatus.CLEARED)
    inflows = cleared.filter(
        transaction_type__in=[CashBankTransactionType.DEPOSIT, CashBankTransactionType.TRANSFER_IN]
    ).aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    outflows = cleared.filter(
        transaction_type__in=[CashBankTransactionType.WITHDRAWAL, CashBankTransactionType.TRANSFER_OUT]
    ).aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    return (account.opening_balance or ZERO) + inflows - outflows


@transaction.atomic
def record_internal_transfer(
    *,
    from_account: CashBankAccount,
    to_account: CashBankAccount,
    amount: Decimal,
    transfer_date: date,
    user,
    payment_method: str = PaymentMethod.BANK_TRANSFER,
    external_reference: str = "",
    description: str = "",
    idempotency_key: str | None = None,
) -> tuple[CashBankTransaction, CashBankTransaction, JournalEntry]:
    if from_account.id == to_account.id:
        raise ValidationError({"to_account": "Source and destination accounts must be different."})
    if amount <= ZERO:
        raise ValidationError({"amount": "Transfer amount must be positive."})
    if idempotency_key and CashBankTransaction.objects.filter(idempotency_key=f"{idempotency_key}-OUT").exists():
        raise ValidationError({"idempotency_key": "Duplicate internal transfer request."})

    accounts = ensure_default_chart_of_accounts()
    src_ledger = from_account.ledger_account or accounts["1000" if from_account.account_kind == CashBankKind.CASH else "1010"]
    dst_ledger = to_account.ledger_account or accounts["1000" if to_account.account_kind == CashBankKind.CASH else "1010"]

    journal = create_journal_entry(
        entry_date=transfer_date,
        description=description or f"Internal transfer: {from_account.account_name} -> {to_account.account_name}",
        lines_data=[
            {"account": dst_ledger, "debit": amount, "credit": ZERO, "description": f"Transfer in to {to_account.account_name}"},
            {"account": src_ledger, "debit": ZERO, "credit": amount, "description": f"Transfer out from {from_account.account_name}"},
        ],
        user=user,
        source_division="07",
        source_record_type="InternalTransfer",
        idempotency_key=f"XFER-{idempotency_key}" if idempotency_key else None,
        auto_post=True,
    )

    tx_out = CashBankTransaction.objects.create(
        idempotency_key=f"{idempotency_key}-OUT" if idempotency_key else None,
        bank_account=from_account,
        counterparty_account=to_account,
        transaction_type=CashBankTransactionType.TRANSFER_OUT,
        amount=amount,
        transaction_date=transfer_date,
        payment_method=payment_method,
        external_reference=external_reference,
        status=CashBankTransactionStatus.CLEARED,
        is_internal_transfer=True,
        journal_entry=journal,
        description=description or f"Internal transfer to {to_account.account_name}",
        recorded_by=user,
    )
    tx_in = CashBankTransaction.objects.create(
        idempotency_key=f"{idempotency_key}-IN" if idempotency_key else None,
        bank_account=to_account,
        counterparty_account=from_account,
        transaction_type=CashBankTransactionType.TRANSFER_IN,
        amount=amount,
        transaction_date=transfer_date,
        payment_method=payment_method,
        external_reference=external_reference,
        status=CashBankTransactionStatus.CLEARED,
        is_internal_transfer=True,
        journal_entry=journal,
        description=description or f"Internal transfer from {from_account.account_name}",
        recorded_by=user,
    )
    return tx_out, tx_in, journal


# ---------------------------------------------------------------------------
# 3. Income, Expense & AR/AP Workflows
# ---------------------------------------------------------------------------


@transaction.atomic
def verify_company_income(
    income: CompanyIncome,
    user,
    *,
    approve: bool = True,
    payment_reference: str = "",
) -> CompanyIncome:
    income = CompanyIncome.objects.select_for_update().get(pk=income.pk)
    if income.payment_status == IncomePaymentStatus.RECEIVED and income.journal_entry_id:
        raise ValidationError({"income": "This income record has already been verified and posted."})

    if not approve:
        income.approval_status = ApprovalStatus.REJECTED
        income.payment_status = IncomePaymentStatus.CANCELLED
        income.approved_by = user
        income.approved_at = timezone.now()
        income.save()
        return income

    if payment_reference:
        income.payment_reference = payment_reference.strip()

    accounts = ensure_default_chart_of_accounts()
    cash_acc = (
        income.bank_account.ledger_account
        if income.bank_account and income.bank_account.ledger_account
        else accounts["1010"]
    )
    rev_code = INCOME_CATEGORY_ACCOUNT_CODE.get(income.income_category, "4300")
    rev_acc = accounts[rev_code]

    journal = create_journal_entry(
        entry_date=income.income_date,
        description=f"Income {income.income_reference}: {income.description}",
        lines_data=[
            {"account": cash_acc, "debit": income.amount, "credit": ZERO, "property_asset": income.property_asset, "customer": income.customer},
            {"account": rev_acc, "debit": ZERO, "credit": income.amount, "property_asset": income.property_asset, "customer": income.customer},
        ],
        user=user,
        source_division=income.source_division,
        source_record_type="CompanyIncome",
        source_record_id=str(income.id),
        auto_post=True,
    )

    now = timezone.now()
    income.approval_status = ApprovalStatus.APPROVED
    income.payment_status = IncomePaymentStatus.RECEIVED
    income.approved_by = user
    income.approved_at = now
    income.verified_by = user
    income.verified_at = now
    income.journal_entry = journal
    income.save()

    if income.bank_account:
        CashBankTransaction.objects.create(
            bank_account=income.bank_account,
            transaction_type=CashBankTransactionType.DEPOSIT,
            amount=income.amount,
            transaction_date=income.income_date,
            payment_method=income.payment_method,
            external_reference=income.payment_reference,
            status=CashBankTransactionStatus.CLEARED,
            journal_entry=journal,
            description=f"Income {income.income_reference}",
            recorded_by=user,
        )
    return income


@transaction.atomic
def approve_company_expense(expense: CompanyExpense, user, *, approve: bool = True, rejection_reason: str = "") -> CompanyExpense:
    expense = CompanyExpense.objects.select_for_update().get(pk=expense.pk)
    if expense.payment_status != FinanceExpenseStatus.PENDING:
        raise ValidationError({"payment_status": "Only pending expenses can be approved or rejected."})
    if approve:
        expense.payment_status = FinanceExpenseStatus.APPROVED
        expense.approved_by = user
        expense.approved_at = timezone.now()
        expense.rejection_reason = ""
    else:
        if not rejection_reason.strip():
            raise ValidationError({"rejection_reason": "Rejection reason is required."})
        expense.payment_status = FinanceExpenseStatus.CANCELLED
        expense.rejection_reason = rejection_reason.strip()
    expense.save()
    return expense


@transaction.atomic
def pay_company_expense(
    expense: CompanyExpense,
    user,
    *,
    paid_date: date,
    payment_reference: str,
    payment_method: str,
) -> CompanyExpense:
    expense = CompanyExpense.objects.select_for_update().get(pk=expense.pk)
    if expense.payment_status != FinanceExpenseStatus.APPROVED:
        raise ValidationError({"payment_status": f"Only approved expenses can be paid (current: '{expense.payment_status}')."})
    if not payment_reference or not payment_reference.strip():
        raise ValidationError({"payment_reference": "Payment reference is required."})

    accounts = ensure_default_chart_of_accounts()
    cash_acc = (
        expense.bank_account.ledger_account
        if expense.bank_account and expense.bank_account.ledger_account
        else accounts["1010"]
    )
    exp_code = EXPENSE_CATEGORY_ACCOUNT_CODE.get(expense.expense_category, "5500")
    exp_acc = accounts[exp_code]

    journal = create_journal_entry(
        entry_date=paid_date,
        description=f"Expense {expense.expense_reference}: {expense.description}",
        lines_data=[
            {"account": exp_acc, "debit": expense.amount, "credit": ZERO, "property_asset": expense.property_asset},
            {"account": cash_acc, "debit": ZERO, "credit": expense.amount, "property_asset": expense.property_asset},
        ],
        user=user,
        source_division=expense.source_division,
        source_record_type="CompanyExpense",
        source_record_id=str(expense.id),
        auto_post=True,
    )

    expense.payment_status = FinanceExpenseStatus.PAID
    expense.paid_date = paid_date
    expense.payment_reference = payment_reference.strip()
    expense.payment_method = payment_method
    expense.paid_by = user
    expense.journal_entry = journal
    expense.save()

    if expense.bank_account:
        CashBankTransaction.objects.create(
            bank_account=expense.bank_account,
            transaction_type=CashBankTransactionType.WITHDRAWAL,
            amount=expense.amount,
            transaction_date=paid_date,
            payment_method=payment_method,
            external_reference=expense.payment_reference,
            status=CashBankTransactionStatus.CLEARED,
            journal_entry=journal,
            description=f"Expense {expense.expense_reference}",
            recorded_by=user,
        )
    return expense


@transaction.atomic
def record_ar_ap_settlement(record: ReceivablePayable, amount: Decimal, user) -> ReceivablePayable:
    record = ReceivablePayable.objects.select_for_update().get(pk=record.pk)
    if record.status in {ReceivablePayableStatus.SETTLED, ReceivablePayableStatus.CANCELLED}:
        raise ValidationError({"status": f"Cannot settle a '{record.status}' record."})
    if amount <= ZERO or amount > record.outstanding_balance:
        raise ValidationError(
            {"amount": f"Settlement amount must be > 0 and <= outstanding balance ({record.outstanding_balance})."}
        )

    record.settled_amount += amount
    record.status = (
        ReceivablePayableStatus.SETTLED
        if record.settled_amount >= record.total_amount
        else ReceivablePayableStatus.PARTIALLY_SETTLED
    )
    record.save()
    log_finance_audit(
        "ar_ap_settlement_recorded",
        entity_type="ReceivablePayable",
        entity_id=record.id,
        description=f"Settled {amount} on {record.reference_number} ({record.status}).",
        performed_by=user,
    )
    return record


# ---------------------------------------------------------------------------
# 4. Investments & Loans (Strictly Separated from Operating Income)
# ---------------------------------------------------------------------------


@transaction.atomic
def create_investment_record(validated_data: dict, user) -> InvestmentRecord:
    accounts = ensure_default_chart_of_accounts()
    inv = InvestmentRecord.objects.create(created_by=user, **validated_data)

    if inv.investment_type == InvestmentType.OWNER_CAPITAL:
        # Owner capital contribution -> Asset (Bank) Debit, Equity (Capital) Credit — NEVER operating income!
        lines = [
            {"account": accounts["1010"], "debit": inv.amount_invested, "credit": ZERO, "description": f"Capital contribution: {inv.title}"},
            {"account": accounts["3000"], "debit": ZERO, "credit": inv.amount_invested, "description": f"Owner equity: {inv.title}"},
        ]
    else:
        # Company investment -> Asset (Investments) Debit, Asset (Bank) Credit
        lines = [
            {"account": accounts["1200"], "debit": inv.amount_invested, "credit": ZERO, "description": f"Investment: {inv.title}"},
            {"account": accounts["1010"], "debit": ZERO, "credit": inv.amount_invested, "description": f"Investment outflow: {inv.title}"},
        ]

    journal = create_journal_entry(
        entry_date=inv.investment_date,
        description=f"Investment {inv.investment_reference}: {inv.title}",
        lines_data=lines,
        user=user,
        source_division="07",
        source_record_type="InvestmentRecord",
        source_record_id=str(inv.id),
        auto_post=True,
    )
    inv.journal_entry = journal
    inv.save(update_fields=["journal_entry", "updated_at"])
    return inv


def compute_loan_outstanding(loan: LoanRecord) -> Decimal:
    paid = loan.repayments.aggregate(
        total=Coalesce(Sum("principal_paid"), Value(ZERO), output_field=MONEY_FIELD)
    )["total"]
    bal = (loan.principal_amount or ZERO) - paid
    return bal if bal > ZERO else ZERO


@transaction.atomic
def create_loan_record(validated_data: dict, user) -> LoanRecord:
    accounts = ensure_default_chart_of_accounts()
    loan = LoanRecord.objects.create(created_by=user, **validated_data)

    if loan.loan_direction == LoanDirection.RECEIVED:
        # Loan received -> Asset (Bank) Debit, Liability (Loans Payable) Credit — NEVER operating income!
        lines = [
            {"account": accounts["1010"], "debit": loan.principal_amount, "credit": ZERO, "description": f"Loan received from {loan.counterparty_name}"},
            {"account": accounts["2300"], "debit": ZERO, "credit": loan.principal_amount, "description": f"Loan liability {loan.loan_reference}"},
        ]
    else:
        lines = [
            {"account": accounts["1300"], "debit": loan.principal_amount, "credit": ZERO, "description": f"Loan given to {loan.counterparty_name}"},
            {"account": accounts["1010"], "debit": ZERO, "credit": loan.principal_amount, "description": f"Loan disbursement {loan.loan_reference}"},
        ]

    journal = create_journal_entry(
        entry_date=loan.start_date,
        description=f"Loan {loan.loan_reference} ({loan.loan_direction}) — {loan.counterparty_name}",
        lines_data=lines,
        user=user,
        source_division="07",
        source_record_type="LoanRecord",
        source_record_id=str(loan.id),
        auto_post=True,
    )
    loan.journal_entry = journal
    loan.save(update_fields=["journal_entry", "updated_at"])
    return loan


@transaction.atomic
def record_loan_repayment(
    loan: LoanRecord,
    *,
    repayment_date: date,
    principal_paid: Decimal,
    interest_paid: Decimal,
    payment_method: str,
    payment_reference: str,
    user,
) -> LoanRepayment:
    loan = LoanRecord.objects.select_for_update().get(pk=loan.pk)
    if loan.status != LoanStatus.ACTIVE:
        raise ValidationError({"loan": "Repayments can only be recorded on active loans."})
    if principal_paid <= ZERO and interest_paid <= ZERO:
        raise ValidationError({"amount": "Principal or interest paid must be positive."})
    outstanding = compute_loan_outstanding(loan)
    if principal_paid > outstanding:
        raise ValidationError({"principal_paid": f"Principal paid ({principal_paid}) exceeds outstanding loan balance ({outstanding})."})

    accounts = ensure_default_chart_of_accounts()
    total_cash = principal_paid + interest_paid
    lines = []
    if loan.loan_direction == LoanDirection.RECEIVED:
        if principal_paid > ZERO:
            lines.append({"account": accounts["2300"], "debit": principal_paid, "credit": ZERO, "description": "Loan principal repayment"})
        if interest_paid > ZERO:
            lines.append({"account": accounts["5600"], "debit": interest_paid, "credit": ZERO, "description": "Loan interest expense"})
        lines.append({"account": accounts["1010"], "debit": ZERO, "credit": total_cash, "description": f"Loan repayment {loan.loan_reference}"})
    else:
        lines.append({"account": accounts["1010"], "debit": total_cash, "credit": ZERO, "description": f"Loan collection {loan.loan_reference}"})
        if principal_paid > ZERO:
            lines.append({"account": accounts["1300"], "debit": ZERO, "credit": principal_paid, "description": "Loan principal collected"})
        if interest_paid > ZERO:
            lines.append({"account": accounts["4400"], "debit": ZERO, "credit": interest_paid, "description": "Loan interest income"})

    journal = create_journal_entry(
        entry_date=repayment_date,
        description=f"Loan repayment for {loan.loan_reference}",
        lines_data=lines,
        user=user,
        source_division="07",
        source_record_type="LoanRepayment",
        source_record_id=str(loan.id),
        auto_post=True,
    )

    rep = LoanRepayment.objects.create(
        loan=loan,
        repayment_date=repayment_date,
        principal_paid=principal_paid,
        interest_paid=interest_paid,
        payment_method=payment_method,
        payment_reference=payment_reference,
        journal_entry=journal,
        recorded_by=user,
    )

    if compute_loan_outstanding(loan) == ZERO:
        loan.status = LoanStatus.CLOSED
        loan.save(update_fields=["status", "updated_at"])
    return rep


# ---------------------------------------------------------------------------
# 5. Cross-Division Financial Synchronization (Idempotent & Retry-Safe)
# ---------------------------------------------------------------------------


def _already_synced(idempotency_key: str) -> bool:
    return FinancialSyncLog.objects.filter(
        idempotency_key=idempotency_key, status=SyncLogStatus.SYNCED
    ).exists()


@transaction.atomic
def sync_division_04_rentals(user) -> dict:
    """Syncs eligible Division 04 rental payments, security deposits, landlord settlements, and rental expenses."""
    accounts = ensure_default_chart_of_accounts()
    synced_count = 0
    skipped_count = 0

    # 1) Completed Rent Payments
    for rp in RentPayment.objects.select_related("agreement__rental_property").filter(
        status=RentPaymentStatus.COMPLETED,
        is_refund=False,
        finance_sync_status=FinanceSyncStatus.READY_FOR_FINANCE,
    ):
        key = f"SYNC-D04-RPAY-{rp.id}"
        if _already_synced(key):
            skipped_count += 1
            continue

        is_company_owned = rp.agreement.rental_property.is_company_owned
        income_rec = None
        if is_company_owned:
            journal = create_journal_entry(
                entry_date=rp.payment_date,
                description=f"Div 04 Company Rent Payment {rp.reference_number}",
                lines_data=[
                    {"account": accounts["1010"], "debit": rp.amount, "credit": ZERO},
                    {"account": accounts["4100"], "debit": ZERO, "credit": rp.amount},
                ],
                user=user,
                source_division="04",
                source_record_type="RentPayment",
                source_record_id=str(rp.id),
                idempotency_key=key,
                auto_post=True,
            )
            income_rec = CompanyIncome.objects.create(
                idempotency_key=key,
                income_category=IncomeCategory.RENTAL_COMPANY_OWNED,
                source_division="04",
                source_record_id=str(rp.id),
                property_asset=rp.agreement.rental_property.asset,
                description=f"Company-owned rent payment {rp.reference_number}",
                amount=rp.amount,
                income_date=rp.payment_date,
                payment_reference=rp.transaction_reference or rp.reference_number,
                payment_status=IncomePaymentStatus.RECEIVED,
                approval_status=ApprovalStatus.APPROVED,
                journal_entry=journal,
                created_by=user,
                approved_by=user,
                verified_by=user,
            )
        else:
            # Landlord-owned rent -> Liability (Landlord Funds Payable), NEVER company income!
            journal = create_journal_entry(
                entry_date=rp.payment_date,
                description=f"Div 04 Landlord Rent Collection (Escrow/Payable) {rp.reference_number}",
                lines_data=[
                    {"account": accounts["1010"], "debit": rp.amount, "credit": ZERO},
                    {"account": accounts["2200"], "debit": ZERO, "credit": rp.amount},
                ],
                user=user,
                source_division="04",
                source_record_type="RentPayment",
                source_record_id=str(rp.id),
                idempotency_key=key,
                auto_post=True,
            )

        rp.finance_sync_status = FinanceSyncStatus.SYNCED
        rp.save(update_fields=["finance_sync_status", "updated_at"])
        FinancialSyncLog.objects.create(
            source_division="04",
            source_record_type="RentPayment",
            source_record_id=str(rp.id),
            idempotency_key=key,
            status=SyncLogStatus.SYNCED,
            journal_entry=journal,
            income_record=income_rec,
            message="Synced completed rent payment.",
            synced_by=user,
        )
        synced_count += 1

    # 2) Security Deposits -> Liability (Escrow), NEVER company income!
    for dep in SecurityDeposit.objects.filter(
        finance_sync_status=FinanceSyncStatus.READY_FOR_FINANCE, amount_received__gt=ZERO
    ):
        key = f"SYNC-D04-DEP-{dep.id}"
        if _already_synced(key):
            skipped_count += 1
            continue
        journal = create_journal_entry(
            entry_date=timezone.localdate(),
            description=f"Div 04 Security Deposit Liability {dep.reference_number}",
            lines_data=[
                {"account": accounts["1010"], "debit": dep.amount_received, "credit": ZERO},
                {"account": accounts["2100"], "debit": ZERO, "credit": dep.amount_received},
            ],
            user=user,
            source_division="04",
            source_record_type="SecurityDeposit",
            source_record_id=str(dep.id),
            idempotency_key=key,
            auto_post=True,
        )
        dep.finance_sync_status = FinanceSyncStatus.SYNCED
        dep.save(update_fields=["finance_sync_status", "updated_at"])
        FinancialSyncLog.objects.create(
            source_division="04",
            source_record_type="SecurityDeposit",
            source_record_id=str(dep.id),
            idempotency_key=key,
            status=SyncLogStatus.SYNCED,
            journal_entry=journal,
            message="Synced security deposit as escrow liability.",
            synced_by=user,
        )
        synced_count += 1

    # 3) Paid Landlord Settlements -> recognizes ONLY management fee as company income!
    for stl in LandlordSettlement.objects.select_related("agreement__rental_property").filter(
        status=SettlementStatus.PAID,
        finance_sync_status=FinanceSyncStatus.READY_FOR_FINANCE,
    ):
        key = f"SYNC-D04-STL-{stl.id}"
        if _already_synced(key):
            skipped_count += 1
            continue

        lines = [{"account": accounts["2200"], "debit": stl.rent_collected, "credit": ZERO, "description": f"Settle landlord funds {stl.reference_number}"}]
        if stl.management_fee_amount > ZERO:
            lines.append({"account": accounts["4200"], "debit": ZERO, "credit": stl.management_fee_amount, "description": "Rental management fee earned"})
        total_ded = (stl.maintenance_deductions or ZERO) + (stl.other_deductions or ZERO)
        if total_ded > ZERO:
            lines.append({"account": accounts["5100"], "debit": ZERO, "credit": total_ded, "description": "Maintenance/other deduction recovery"})
        if stl.landlord_payable_amount > ZERO:
            lines.append({"account": accounts["1010"], "debit": ZERO, "credit": stl.landlord_payable_amount, "description": f"Landlord payout {stl.payment_reference}"})

        journal = create_journal_entry(
            entry_date=stl.settlement_date or timezone.localdate(),
            description=f"Div 04 Landlord Settlement {stl.reference_number}",
            lines_data=lines,
            user=user,
            source_division="04",
            source_record_type="LandlordSettlement",
            source_record_id=str(stl.id),
            idempotency_key=key,
            auto_post=True,
        )

        income_rec = None
        if stl.management_fee_amount > ZERO:
            income_rec = CompanyIncome.objects.create(
                idempotency_key=key,
                income_category=IncomeCategory.RENTAL_MANAGEMENT_FEE,
                source_division="04",
                source_record_id=str(stl.id),
                property_asset=stl.agreement.rental_property.asset,
                description=f"Management fee from settlement {stl.reference_number}",
                amount=stl.management_fee_amount,
                income_date=stl.settlement_date or timezone.localdate(),
                payment_reference=stl.payment_reference,
                payment_status=IncomePaymentStatus.RECEIVED,
                approval_status=ApprovalStatus.APPROVED,
                journal_entry=journal,
                created_by=user,
                approved_by=user,
                verified_by=user,
            )

        stl.finance_sync_status = FinanceSyncStatus.SYNCED
        stl.save(update_fields=["finance_sync_status", "updated_at"])
        FinancialSyncLog.objects.create(
            source_division="04",
            source_record_type="LandlordSettlement",
            source_record_id=str(stl.id),
            idempotency_key=key,
            status=SyncLogStatus.SYNCED,
            journal_entry=journal,
            income_record=income_rec,
            message="Synced paid landlord settlement (management fee recognized as company income).",
            synced_by=user,
        )
        synced_count += 1

    # 4) Paid Rental Expenses
    for rexp in RentalExpense.objects.select_related("rental_property").filter(
        payment_status=ExpensePaymentStatus.PAID,
        finance_sync_status=FinanceSyncStatus.READY_FOR_FINANCE,
    ):
        key = f"SYNC-D04-REXP-{rexp.id}"
        if _already_synced(key):
            skipped_count += 1
            continue
        journal = create_journal_entry(
            entry_date=rexp.expense_date,
            description=f"Div 04 Rental Expense {rexp.reference_number}",
            lines_data=[
                {"account": accounts["5100"], "debit": rexp.amount, "credit": ZERO},
                {"account": accounts["1010"], "debit": ZERO, "credit": rexp.amount},
            ],
            user=user,
            source_division="04",
            source_record_type="RentalExpense",
            source_record_id=str(rexp.id),
            idempotency_key=key,
            auto_post=True,
        )
        exp_rec = CompanyExpense.objects.create(
            idempotency_key=key,
            expense_category=ExpenseCategory.RENTAL_OPERATIONS,
            source_division="04",
            source_record_id=str(rexp.id),
            property_asset=rexp.rental_property.asset,
            vendor_or_payee_name=rexp.vendor_name,
            description=f"Rental expense {rexp.reference_number}: {rexp.description[:200]}",
            amount=rexp.amount,
            expense_date=rexp.expense_date,
            paid_date=rexp.expense_date,
            payment_status=FinanceExpenseStatus.PAID,
            payment_reference=rexp.reference_number,
            payment_method=PaymentMethod.BANK_TRANSFER,
            journal_entry=journal,
            submitted_by=user,
            approved_by=user,
            paid_by=user,
        )
        rexp.finance_sync_status = FinanceSyncStatus.SYNCED
        rexp.save(update_fields=["finance_sync_status", "updated_at"])
        FinancialSyncLog.objects.create(
            source_division="04",
            source_record_type="RentalExpense",
            source_record_id=str(rexp.id),
            idempotency_key=key,
            status=SyncLogStatus.SYNCED,
            journal_entry=journal,
            expense_record=exp_rec,
            message="Synced paid rental expense.",
            synced_by=user,
        )
        synced_count += 1

    return {"division": "04", "synced": synced_count, "skipped": skipped_count}


@transaction.atomic
def sync_division_05_construction(user) -> dict:
    """Division 05 (Construction) has been removed from this deployment."""
    return {"division": "05", "synced": 0, "skipped": 0, "removed": True}


@transaction.atomic
def sync_division_06_transactions(user) -> dict:
    """Division 06 (Transactions) has been removed from this deployment."""
    return {"division": "06", "synced": 0, "skipped": 0, "removed": True}


@transaction.atomic
def sync_agent_commission_event(
    *,
    commission_reference: str,
    agent_name: str,
    amount: Decimal,
    commission_date: date,
    is_paid: bool,
    user,
    payment_reference: str = "",
    due_date: date | None = None,
) -> dict:
    """Idempotent integration interface for Division 08 agent commissions."""
    key = f"SYNC-D08-COM-{commission_reference}"
    if _already_synced(key):
        return {"status": "skipped", "idempotency_key": key, "message": "Commission already synced."}

    accounts = ensure_default_chart_of_accounts()
    exp_rec = None
    journal = None

    if is_paid:
        if not payment_reference:
            raise ValidationError({"payment_reference": "Payment reference is required for paid commission sync."})
        journal = create_journal_entry(
            entry_date=commission_date,
            description=f"Div 08 Agent Commission Paid ({commission_reference}) — {agent_name}",
            lines_data=[
                {"account": accounts["5200"], "debit": amount, "credit": ZERO},
                {"account": accounts["1010"], "debit": ZERO, "credit": amount},
            ],
            user=user,
            source_division="08",
            source_record_type="AgentCommission",
            source_record_id=commission_reference,
            idempotency_key=key,
            auto_post=True,
        )
        exp_rec = CompanyExpense.objects.create(
            idempotency_key=key,
            expense_category=ExpenseCategory.AGENT_COMMISSION,
            source_division="08",
            source_record_id=commission_reference,
            vendor_or_payee_name=agent_name,
            description=f"Agent commission {commission_reference} — {agent_name}",
            amount=amount,
            expense_date=commission_date,
            paid_date=commission_date,
            payment_status=FinanceExpenseStatus.PAID,
            payment_reference=payment_reference,
            payment_method=PaymentMethod.BANK_TRANSFER,
            journal_entry=journal,
            submitted_by=user,
            approved_by=user,
            paid_by=user,
        )
    else:
        ReceivablePayable.objects.create(
            idempotency_key=key,
            entry_kind=ReceivablePayableKind.PAYABLE,
            category=ReceivablePayableCategory.AGENT_COMMISSION,
            source_division="08",
            source_record_id=commission_reference,
            party_name=agent_name,
            total_amount=amount,
            due_date=due_date or commission_date,
            created_by=user,
        )

    FinancialSyncLog.objects.create(
        source_division="08",
        source_record_type="AgentCommission",
        source_record_id=commission_reference,
        idempotency_key=key,
        status=SyncLogStatus.SYNCED,
        journal_entry=journal,
        expense_record=exp_rec,
        message=f"Synced agent commission ({'paid' if is_paid else 'payable'}).",
        synced_by=user,
    )
    return {"status": "synced", "idempotency_key": key, "is_paid": is_paid}


@transaction.atomic
def sync_payroll_event(
    *,
    payroll_reference: str,
    employee_name: str,
    payroll_period: str,
    net_salary: Decimal,
    payment_date: date,
    is_paid: bool,
    user,
    allowances: Decimal = ZERO,
    deductions: Decimal = ZERO,
    payment_reference: str = "",
) -> dict:
    """Idempotent integration interface for Division 11 payroll & salary accounting."""
    key = f"SYNC-D11-PAY-{payroll_reference}"
    if _already_synced(key):
        return {"status": "skipped", "idempotency_key": key, "message": "Payroll entry already synced."}

    accounts = ensure_default_chart_of_accounts()
    exp_rec = None
    journal = None

    if is_paid:
        if not payment_reference:
            raise ValidationError({"payment_reference": "Payment reference is required for paid payroll sync."})
        journal = create_journal_entry(
            entry_date=payment_date,
            description=f"Div 11 Payroll Paid ({payroll_period}) — {employee_name}",
            lines_data=[
                {"account": accounts["5400"], "debit": net_salary, "credit": ZERO},
                {"account": accounts["1010"], "debit": ZERO, "credit": net_salary},
            ],
            user=user,
            source_division="11",
            source_record_type="PayrollPayslip",
            source_record_id=payroll_reference,
            idempotency_key=key,
            auto_post=True,
        )
        exp_rec = CompanyExpense.objects.create(
            idempotency_key=key,
            expense_category=ExpenseCategory.EMPLOYEE_SALARY,
            source_division="11",
            source_record_id=payroll_reference,
            vendor_or_payee_name=employee_name,
            description=f"Salary ({payroll_period}) — {employee_name} (allowances: {allowances}, deductions: {deductions})",
            amount=net_salary,
            expense_date=payment_date,
            paid_date=payment_date,
            payment_status=FinanceExpenseStatus.PAID,
            payment_reference=payment_reference,
            payment_method=PaymentMethod.BANK_TRANSFER,
            journal_entry=journal,
            submitted_by=user,
            approved_by=user,
            paid_by=user,
        )
    else:
        ReceivablePayable.objects.create(
            idempotency_key=key,
            entry_kind=ReceivablePayableKind.PAYABLE,
            category=ReceivablePayableCategory.EMPLOYEE_SALARY,
            source_division="11",
            source_record_id=payroll_reference,
            party_name=employee_name,
            total_amount=net_salary,
            due_date=payment_date,
            notes=f"Payroll period {payroll_period}",
            created_by=user,
        )

    FinancialSyncLog.objects.create(
        source_division="11",
        source_record_type="PayrollPayslip",
        source_record_id=payroll_reference,
        idempotency_key=key,
        status=SyncLogStatus.SYNCED,
        journal_entry=journal,
        expense_record=exp_rec,
        message=f"Synced payroll record ({'paid' if is_paid else 'payable'}).",
        synced_by=user,
    )
    return {"status": "synced", "idempotency_key": key, "is_paid": is_paid}


def sync_all_divisions(user) -> dict:
    return {
        "division_04": sync_division_04_rentals(user),
        "division_05": sync_division_05_construction(user),
        "division_06": sync_division_06_transactions(user),
    }


# ---------------------------------------------------------------------------
# 6. Accounting Reports & Central Finance Dashboard
# ---------------------------------------------------------------------------


def _posted_lines_qs(date_from: date | None = None, date_to: date | None = None):
    qs = JournalLine.objects.filter(journal_entry__status=JournalStatus.POSTED).select_related("account", "journal_entry")
    if date_from:
        qs = qs.filter(journal_entry__entry_date__gte=date_from)
    if date_to:
        qs = qs.filter(journal_entry__entry_date__lte=date_to)
    return qs


def build_trial_balance(date_from: date | None = None, date_to: date | None = None) -> dict:
    rows = (
        _posted_lines_qs(date_from, date_to)
        .values("account__account_code", "account__name", "account__account_type")
        .annotate(
            total_debit=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD),
            total_credit=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD),
        )
        .order_by("account__account_code")
    )
    total_debits = sum((r["total_debit"] for r in rows), ZERO)
    total_credits = sum((r["total_credit"] for r in rows), ZERO)
    return {
        "date_from": date_from,
        "date_to": date_to,
        "accounts": list(rows),
        "total_debit": total_debits,
        "total_credit": total_credits,
        "is_balanced": total_debits == total_credits,
    }


def build_profit_and_loss(date_from: date | None = None, date_to: date | None = None) -> dict:
    lines = _posted_lines_qs(date_from, date_to)

    income_rows = list(
        lines.filter(account__account_type=AccountType.INCOME)
        .values("account__account_code", "account__name")
        .annotate(
            credit=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD),
            debit=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD),
        )
        .order_by("account__account_code")
    )
    expense_rows = list(
        lines.filter(account__account_type=AccountType.EXPENSE)
        .values("account__account_code", "account__name")
        .annotate(
            debit=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD),
            credit=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD),
        )
        .order_by("account__account_code")
    )

    incomes = [
        {"account_code": r["account__account_code"], "name": r["account__name"], "net_amount": r["credit"] - r["debit"]}
        for r in income_rows
    ]
    expenses = [
        {"account_code": r["account__account_code"], "name": r["account__name"], "net_amount": r["debit"] - r["credit"]}
        for r in expense_rows
    ]
    total_income = sum((i["net_amount"] for i in incomes), ZERO)
    total_expenses = sum((e["net_amount"] for e in expenses), ZERO)
    return {
        "date_from": date_from,
        "date_to": date_to,
        "income_accounts": incomes,
        "expense_accounts": expenses,
        "total_income": total_income,
        "total_expenses": total_expenses,
        "net_profit_or_loss": total_income - total_expenses,
    }


def build_balance_sheet(as_of_date: date | None = None) -> dict:
    """
    Balance Sheet from POSTED journal entries obeying:
      Assets = Liabilities + Equity (including Retained Earnings = Cumulative Net Profit/Loss).
    """
    lines = _posted_lines_qs(date_to=as_of_date)

    def _agg_by_type(acc_type: str, normal_debit: bool):
        rows = (
            lines.filter(account__account_type=acc_type)
            .values("account__account_code", "account__name")
            .annotate(
                debit=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD),
                credit=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD),
            )
            .order_by("account__account_code")
        )
        out = []
        for r in rows:
            bal = (r["debit"] - r["credit"]) if normal_debit else (r["credit"] - r["debit"])
            out.append({"account_code": r["account__account_code"], "name": r["account__name"], "balance": bal})
        return out

    assets = _agg_by_type(AccountType.ASSET, normal_debit=True)
    liabilities = _agg_by_type(AccountType.LIABILITY, normal_debit=False)
    equity = _agg_by_type(AccountType.EQUITY, normal_debit=False)

    pnl = build_profit_and_loss(date_to=as_of_date)
    retained_earnings = pnl["net_profit_or_loss"]

    total_assets = sum((a["balance"] for a in assets), ZERO)
    total_liabilities = sum((l["balance"] for l in liabilities), ZERO)
    total_equity = sum((e["balance"] for e in equity), ZERO) + retained_earnings

    return {
        "as_of_date": as_of_date or timezone.localdate(),
        "assets": assets,
        "liabilities": liabilities,
        "equity": equity,
        "retained_earnings": retained_earnings,
        "total_assets": total_assets,
        "total_liabilities": total_liabilities,
        "total_equity": total_equity,
        "liabilities_plus_equity": total_liabilities + total_equity,
        "accounting_equation_balanced": total_assets == (total_liabilities + total_equity),
    }


def build_cash_flow_statement(date_from: date | None = None, date_to: date | None = None) -> dict:
    lines = _posted_lines_qs(date_from, date_to).filter(
        account__account_category__in=["cash", "bank"]
    )
    inflows = lines.aggregate(total=Coalesce(Sum("debit"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    outflows = lines.aggregate(total=Coalesce(Sum("credit"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    return {
        "date_from": date_from,
        "date_to": date_to,
        "total_cash_inflows": inflows,
        "total_cash_outflows": outflows,
        "net_cash_flow": inflows - outflows,
    }


def build_finance_dashboard(
    *,
    date_from: date | None = None,
    date_to: date | None = None,
    division: str | None = None,
    project_id: int | None = None,
    property_id: int | None = None,
) -> dict:
    inc_qs = CompanyIncome.objects.filter(payment_status=IncomePaymentStatus.RECEIVED)
    exp_qs = CompanyExpense.objects.filter(payment_status=FinanceExpenseStatus.PAID)
    pending_exp_qs = CompanyExpense.objects.filter(
        payment_status__in=[FinanceExpenseStatus.PENDING, FinanceExpenseStatus.APPROVED]
    )

    if date_from:
        inc_qs = inc_qs.filter(income_date__gte=date_from)
        exp_qs = exp_qs.filter(paid_date__gte=date_from)
    if date_to:
        inc_qs = inc_qs.filter(income_date__lte=date_to)
        exp_qs = exp_qs.filter(paid_date__lte=date_to)
    if division:
        inc_qs = inc_qs.filter(source_division=division)
        exp_qs = exp_qs.filter(source_division=division)
    # project filter removed (Division 05 Construction removed)
    if property_id:
        inc_qs = inc_qs.filter(property_asset_id=property_id)
        exp_qs = exp_qs.filter(property_asset_id=property_id)

    total_income = inc_qs.aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    total_expenses = exp_qs.aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]
    pending_approvals = pending_exp_qs.aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]

    ar_open = ReceivablePayable.objects.filter(
        entry_kind=ReceivablePayableKind.RECEIVABLE,
        status__in=[ReceivablePayableStatus.OPEN, ReceivablePayableStatus.PARTIALLY_SETTLED, ReceivablePayableStatus.OVERDUE],
    )
    ap_open = ReceivablePayable.objects.filter(
        entry_kind=ReceivablePayableKind.PAYABLE,
        status__in=[ReceivablePayableStatus.OPEN, ReceivablePayableStatus.PARTIALLY_SETTLED, ReceivablePayableStatus.OVERDUE],
    )
    outstanding_receivables = sum((r.outstanding_balance for r in ar_open), ZERO)
    outstanding_payables = sum((p.outstanding_balance for p in ap_open), ZERO)

    pending_refunds = ZERO

    cash_balance = ZERO
    bank_balance = ZERO
    for acc in CashBankAccount.objects.filter(is_active=True):
        bal = compute_bank_account_balance(acc)
        if acc.account_kind == CashBankKind.CASH:
            cash_balance += bal
        else:
            bank_balance += bal

    income_by_category = dict(
        inc_qs.values("income_category")
        .annotate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))
        .values_list("income_category", "total")
    )
    expense_by_category = dict(
        exp_qs.values("expense_category")
        .annotate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))
        .values_list("expense_category", "total")
    )

    project_budgets_total = ZERO

    return {
        "total_company_income": total_income,
        "total_company_expenses": total_expenses,
        "net_profit_or_loss": total_income - total_expenses,
        "pending_expense_approvals_and_unpaid": pending_approvals,
        "outstanding_receivables": outstanding_receivables,
        "outstanding_payables": outstanding_payables,
        "pending_refunds": pending_refunds,
        "cash_balance": cash_balance,
        "bank_balance": bank_balance,
        "total_cash_and_bank": cash_balance + bank_balance,
        "income_by_category": income_by_category,
        "expense_by_category": expense_by_category,
        "consolidated_project_budgets_approved": project_budgets_total,
    }
