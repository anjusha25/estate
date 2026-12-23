"""
Business service layer for Division 11 — Administration & HR Management.
Handles leave balance enforcement and payroll generation/approval/payment integrated with Division 07.
"""

from datetime import date
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.administration.models import (
    EmployeeProfile,
    EmploymentStatus,
    LeaveRequest,
    LeaveRequestStatus,
    OrgScope,
    PayrollRun,
    PayrollRunStatus,
    Payslip,
)
from apps.assets.models import FinanceSyncStatus
from apps.finance.services import sync_payroll_event

ZERO = Decimal("0.00")


@transaction.atomic
def review_leave_request(leave_req: LeaveRequest, user, *, approve: bool = True, review_notes: str = "") -> LeaveRequest:
    leave_req = LeaveRequest.objects.select_for_update().get(pk=leave_req.pk)
    if leave_req.status != LeaveRequestStatus.PENDING:
        raise ValidationError({"status": "Only pending leave requests can be reviewed."})

    if approve:
        used_days = (
            LeaveRequest.objects.filter(
                employee=leave_req.employee,
                leave_type=leave_req.leave_type,
                status=LeaveRequestStatus.APPROVED,
                start_date__year=leave_req.start_date.year,
            ).aggregate(total=Coalesce(Sum("days_count"), Value(0)))["total"]
        )
        if used_days + leave_req.days_count > leave_req.leave_type.annual_quota_days:
            remaining = max(0, leave_req.leave_type.annual_quota_days - used_days)
            raise ValidationError(
                {"days_count": f"Leave exceeds annual quota (remaining: {remaining} day(s))."}
            )
        leave_req.status = LeaveRequestStatus.APPROVED
    else:
        leave_req.status = LeaveRequestStatus.REJECTED

    leave_req.reviewed_by = user
    leave_req.reviewed_at = timezone.now()
    leave_req.review_notes = review_notes
    leave_req.save()
    return leave_req


@transaction.atomic
def generate_payroll_run(payroll_period: str, organization_scope: str, user) -> PayrollRun:
    if PayrollRun.objects.filter(payroll_period=payroll_period, organization_scope=organization_scope).exists():
        raise ValidationError(
            {"payroll_period": f"A payroll run already exists for {payroll_period} ({organization_scope})."}
        )

    employees = list(
        EmployeeProfile.objects.select_related("user").filter(
            organization_scope=organization_scope,
            employment_status__in=[EmploymentStatus.ACTIVE, EmploymentStatus.ON_LEAVE],
        )
    )
    if not employees:
        raise ValidationError({"employees": "No active employees found for this payroll scope."})

    run = PayrollRun.objects.create(
        payroll_period=payroll_period,
        organization_scope=organization_scope,
        status=PayrollRunStatus.DRAFT,
        processed_by=user,
    )
    for emp in employees:
        net = max(ZERO, (emp.base_salary or ZERO) + (emp.allowances or ZERO) - (emp.deductions or ZERO))
        Payslip.objects.create(
            payroll_run=run,
            employee=emp,
            basic_salary=emp.base_salary,
            allowances=emp.allowances,
            deductions=emp.deductions,
            net_salary=net,
            payment_status="pending",
        )
    return run


@transaction.atomic
def approve_payroll_run(run: PayrollRun, user) -> PayrollRun:
    run = PayrollRun.objects.select_for_update().get(pk=run.pk)
    if run.status != PayrollRunStatus.DRAFT:
        raise ValidationError({"status": "Only draft payroll runs can be approved."})

    run.status = PayrollRunStatus.APPROVED
    run.approved_by = user
    run.approved_at = timezone.now()
    run.save()

    # For company payroll, record unpaid salary payable liabilities in Division 07 (NOT paid expenses!)
    if run.organization_scope == OrgScope.COMPANY:
        for slip in run.payslips.select_related("employee__user").all():
            if slip.net_salary > ZERO:
                sync_payroll_event(
                    payroll_reference=f"{slip.payslip_number}-AP",
                    employee_name=slip.employee.user.full_name or slip.employee.user.email,
                    payroll_period=run.payroll_period,
                    net_salary=slip.net_salary,
                    allowances=slip.allowances,
                    deductions=slip.deductions,
                    payment_date=timezone.localdate(),
                    is_paid=False,
                    user=user,
                )
    return run


@transaction.atomic
def pay_payroll_run(run: PayrollRun, user, *, paid_date: date, payment_reference: str) -> PayrollRun:
    run = PayrollRun.objects.select_for_update().get(pk=run.pk)
    if run.status != PayrollRunStatus.APPROVED:
        raise ValidationError({"status": f"Only approved payroll runs can be paid (current: '{run.status}')."})
    if not payment_reference or not payment_reference.strip():
        raise ValidationError({"payment_reference": "Payment reference is required."})

    run.status = PayrollRunStatus.PAID
    run.paid_date = paid_date
    run.payment_reference = payment_reference.strip()
    run.save()

    for slip in run.payslips.select_related("employee__user").all():
        slip.payment_status = "paid"
        slip.paid_date = paid_date
        slip.payment_reference = run.payment_reference
        slip.finance_sync_key = slip.finance_sync_key or f"D11-PSL-{slip.payslip_number}"

        if run.organization_scope == OrgScope.COMPANY and slip.net_salary > ZERO:
            sync_payroll_event(
                payroll_reference=slip.payslip_number,
                employee_name=slip.employee.user.full_name or slip.employee.user.email,
                payroll_period=run.payroll_period,
                net_salary=slip.net_salary,
                allowances=slip.allowances,
                deductions=slip.deductions,
                payment_date=paid_date,
                is_paid=True,
                payment_reference=run.payment_reference,
                user=user,
            )
            slip.finance_sync_status = FinanceSyncStatus.SYNCED
        slip.save()
    return run
