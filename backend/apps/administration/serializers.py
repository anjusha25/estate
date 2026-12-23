from rest_framework import serializers

from apps.administration.models import (
    CompanyBranch,
    CompanyDepartment,
    CompanyDocument,
    CompanyProfile,
    EmployeeAttendance,
    EmployeeDocument,
    EmployeePerformanceReview,
    EmployeeProfile,
    LeaveRequest,
    LeaveType,
    PayrollRun,
    Payslip,
    PlatformAuditLog,
    PlatformSetting,
)


class PlatformSettingSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformSetting
        fields = ["id", "key", "value", "description", "updated_by", "created_at", "updated_at"]
        read_only_fields = ["id", "updated_by", "created_at", "updated_at"]


class PlatformAuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = PlatformAuditLog
        fields = ["id", "action", "description", "metadata", "performed_by", "created_at"]
        read_only_fields = fields


class CompanyProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyProfile
        fields = [
            "id",
            "company_name",
            "registration_number",
            "tax_number",
            "email",
            "phone",
            "address",
            "website",
            "settings",
            "updated_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_by", "created_at", "updated_at"]


class CompanyBranchSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyBranch
        fields = ["id", "code", "name", "address", "phone", "manager", "is_active", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class CompanyDepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDepartment
        fields = ["id", "code", "name", "head", "is_active", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class CompanyDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDocument
        fields = ["id", "title", "category", "file", "version", "is_verified", "uploaded_by", "created_at", "updated_at"]
        read_only_fields = ["id", "uploaded_by", "created_at", "updated_at"]


class EmployeeProfileSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)

    class Meta:
        model = EmployeeProfile
        fields = [
            "id",
            "employee_code",
            "user",
            "user_email",
            "organization_scope",
            "branch",
            "department",
            "designation",
            "employment_type",
            "joining_date",
            "base_salary",
            "allowances",
            "deductions",
            "employment_status",
            "phone",
            "address",
            "created_by",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "employee_code", "user_email", "created_by", "created_at", "updated_at"]


class EmployeeDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmployeeDocument
        fields = ["id", "employee", "document_type", "title", "file", "uploaded_by", "created_at", "updated_at"]
        read_only_fields = ["id", "uploaded_by", "created_at", "updated_at"]


class EmployeeAttendanceSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmployeeAttendance
        fields = [
            "id",
            "employee",
            "work_date",
            "check_in",
            "check_out",
            "working_hours",
            "status",
            "correction_approved_by",
            "notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "correction_approved_by", "created_at", "updated_at"]


class LeaveTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveType
        fields = ["id", "name", "annual_quota_days", "is_paid", "is_active", "created_at", "updated_at"]
        read_only_fields = ["id", "created_at", "updated_at"]


class LeaveRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = LeaveRequest
        fields = [
            "id",
            "employee",
            "leave_type",
            "start_date",
            "end_date",
            "days_count",
            "reason",
            "status",
            "reviewed_by",
            "reviewed_at",
            "review_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "status", "reviewed_by", "reviewed_at", "review_notes", "created_at", "updated_at"]


class LeaveReviewSerializer(serializers.Serializer):
    approve = serializers.BooleanField()
    review_notes = serializers.CharField(required=False, allow_blank=True, default="")


class PayslipSerializer(serializers.ModelSerializer):
    employee_code = serializers.CharField(source="employee.employee_code", read_only=True)

    class Meta:
        model = Payslip
        fields = [
            "id",
            "payslip_number",
            "payroll_run",
            "employee",
            "employee_code",
            "basic_salary",
            "allowances",
            "deductions",
            "net_salary",
            "payment_status",
            "paid_date",
            "payment_reference",
            "finance_sync_status",
            "finance_sync_key",
            "created_at",
        ]
        read_only_fields = fields


class PayrollRunSerializer(serializers.ModelSerializer):
    payslips = PayslipSerializer(many=True, read_only=True)

    class Meta:
        model = PayrollRun
        fields = [
            "id",
            "payroll_code",
            "payroll_period",
            "organization_scope",
            "status",
            "approved_by",
            "approved_at",
            "paid_date",
            "payment_reference",
            "processed_by",
            "payslips",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "payroll_code",
            "status",
            "approved_by",
            "approved_at",
            "paid_date",
            "payment_reference",
            "processed_by",
            "payslips",
            "created_at",
            "updated_at",
        ]


class PayrollPaySerializer(serializers.Serializer):
    paid_date = serializers.DateField()
    payment_reference = serializers.CharField(max_length=120)


class EmployeePerformanceReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmployeePerformanceReview
        fields = [
            "id",
            "employee",
            "review_period",
            "targets",
            "achievements",
            "rating",
            "manager_feedback",
            "reviewed_by",
            "created_at",
        ]
        read_only_fields = ["id", "reviewed_by", "created_at"]
