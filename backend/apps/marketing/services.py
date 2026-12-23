"""
Business service layer for Division 09 — Marketing, Advertising & Service Marketplace.
"""

from datetime import date
from decimal import Decimal

from django.db import transaction
from django.db.models import Count, DecimalField, Q, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.assets.models import FinanceSyncStatus
from apps.crm.models import CustomerProfile, Lead, LeadCategory, LeadSource, LeadStatus
from apps.finance.models import (
    CompanyExpense,
    ExpenseCategory,
    FinanceExpenseStatus,
    FinancialSyncLog,
    PaymentMethod,
    SyncLogStatus,
)
from apps.finance.services import create_journal_entry, ensure_default_chart_of_accounts
from apps.marketing.models import (
    CampaignLead,
    CampaignStatus,
    MarketingCampaign,
    MarketingExpense,
    MarketingExpenseStatus,
)

ZERO = Decimal("0.00")
MONEY_FIELD = DecimalField(max_digits=15, decimal_places=2)


@transaction.atomic
def capture_campaign_lead(
    *,
    campaign: MarketingCampaign,
    contact_name: str,
    contact_email: str,
    contact_phone: str,
    user,
    listing=None,
    source_channel: str = "",
    notes: str = "",
) -> CampaignLead:
    email_norm = contact_email.strip().lower()
    if CampaignLead.objects.filter(campaign=campaign, contact_email__iexact=email_norm).exists():
        raise ValidationError({"contact_email": "A lead with this email has already been captured for this campaign."})

    # Reuse existing CRM CustomerProfile by email (zero duplicate customer records!)
    customer = CustomerProfile.objects.filter(email__iexact=email_norm).first()
    if customer is None:
        customer = CustomerProfile.objects.create(
            full_name=contact_name,
            email=email_norm,
            phone=contact_phone,
            classifications=["buyer"],
            notes=f"Created via Marketing Campaign {campaign.campaign_code}.",
        )

    crm_lead = Lead.objects.create(
        customer=customer,
        lead_source=LeadSource.MARKETING_CAMPAIGN,
        lead_category=LeadCategory.BUY,
        related_listing=listing or campaign.linked_listing,
        assigned_employee=user,
        notes=f"Attributed to campaign {campaign.campaign_code} ({campaign.name}). {notes}".strip(),
    )

    return CampaignLead.objects.create(
        campaign=campaign,
        crm_lead=crm_lead,
        customer=customer,
        listing=listing or campaign.linked_listing,
        contact_name=contact_name,
        contact_email=email_norm,
        contact_phone=contact_phone,
        source_channel=source_channel or campaign.channel,
        notes=notes,
        created_by=user,
    )


@transaction.atomic
def approve_marketing_expense(expense: MarketingExpense, user) -> MarketingExpense:
    if expense.status != MarketingExpenseStatus.PROPOSED:
        raise ValidationError({"status": "Only proposed marketing expenses can be approved."})
    expense.status = MarketingExpenseStatus.APPROVED
    expense.approved_by = user
    expense.approved_at = timezone.now()
    expense.save()
    return expense


@transaction.atomic
def pay_marketing_expense(
    expense: MarketingExpense,
    user,
    *,
    paid_date: date,
    payment_reference: str,
) -> MarketingExpense:
    expense = MarketingExpense.objects.select_for_update().get(pk=expense.pk)
    if expense.status not in {MarketingExpenseStatus.APPROVED, MarketingExpenseStatus.UNPAID}:
        raise ValidationError(
            {"status": f"Only approved or unpaid marketing expenses can be marked paid (current: '{expense.status}')."}
        )
    if not payment_reference or not payment_reference.strip():
        raise ValidationError({"payment_reference": "Payment reference is required."})

    key = expense.finance_sync_key or f"SYNC-D09-MKE-{expense.expense_code}"
    expense.status = MarketingExpenseStatus.PAID
    expense.paid_date = paid_date
    expense.payment_reference = payment_reference.strip()
    expense.finance_sync_key = key

    # Idempotent integration into Division 07 Finance
    if not FinancialSyncLog.objects.filter(idempotency_key=key, status=SyncLogStatus.SYNCED).exists():
        accounts = ensure_default_chart_of_accounts()
        journal = create_journal_entry(
            entry_date=paid_date,
            description=f"Div 09 Marketing Expense {expense.expense_code}: {expense.description}",
            lines_data=[
                {"account": accounts["5300"], "debit": expense.amount, "credit": ZERO},
                {"account": accounts["1010"], "debit": ZERO, "credit": expense.amount},
            ],
            user=user,
            source_division="09",
            source_record_type="MarketingExpense",
            source_record_id=str(expense.id),
            idempotency_key=key,
            auto_post=True,
        )
        comp_exp = CompanyExpense.objects.create(
            idempotency_key=key,
            expense_category=ExpenseCategory.MARKETING_ADVERTISING,
            source_division="09",
            source_record_id=str(expense.id),
            vendor_or_payee_name=expense.vendor_name,
            description=f"Campaign {expense.campaign.campaign_code} — {expense.description}",
            amount=expense.amount,
            expense_date=expense.expense_date,
            paid_date=paid_date,
            payment_status=FinanceExpenseStatus.PAID,
            payment_reference=expense.payment_reference,
            payment_method=PaymentMethod.BANK_TRANSFER,
            journal_entry=journal,
            submitted_by=user,
            approved_by=expense.approved_by or user,
            paid_by=user,
        )
        FinancialSyncLog.objects.create(
            source_division="09",
            source_record_type="MarketingExpense",
            source_record_id=str(expense.id),
            idempotency_key=key,
            status=SyncLogStatus.SYNCED,
            journal_entry=journal,
            expense_record=comp_exp,
            message="Synced paid marketing expense.",
            synced_by=user,
        )

    expense.finance_sync_status = FinanceSyncStatus.SYNCED
    expense.save()
    return expense


def build_marketing_dashboard() -> dict:
    camp_counts = dict(
        MarketingCampaign.objects.values("status").annotate(c=Count("id")).values_list("status", "c")
    )
    total_planned = MarketingCampaign.objects.aggregate(
        total=Coalesce(Sum("planned_budget"), Value(ZERO), output_field=MONEY_FIELD)
    )["total"]
    actual_paid_spend = MarketingExpense.objects.filter(status=MarketingExpenseStatus.PAID).aggregate(
        total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD)
    )["total"]
    pending_spend = MarketingExpense.objects.filter(
        status__in=[MarketingExpenseStatus.PROPOSED, MarketingExpenseStatus.APPROVED, MarketingExpenseStatus.UNPAID]
    ).aggregate(total=Coalesce(Sum("amount"), Value(ZERO), output_field=MONEY_FIELD))["total"]

    total_leads = CampaignLead.objects.count()
    converted_leads = CampaignLead.objects.filter(crm_lead__status=LeadStatus.CONVERTED).count()

    return {
        "campaigns": {
            "total": sum(camp_counts.values()),
            "active": camp_counts.get(CampaignStatus.ACTIVE, 0),
            "completed": camp_counts.get(CampaignStatus.COMPLETED, 0),
            "by_status": camp_counts,
        },
        "leads": {
            "total_generated": total_leads,
            "converted": converted_leads,
        },
        "expenditure": {
            "total_planned_budget": total_planned,
            "actual_paid_expenditure": actual_paid_spend,
            "pending_or_unpaid_expenses": pending_spend,
        },
    }
