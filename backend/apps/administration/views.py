from django.http import FileResponse
from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import UserCategory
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
    OrgScope,
    PayrollRun,
    PlatformAuditLog,
    PlatformSetting,
)
from apps.administration.permissions import (
    HasCompanyAdminHRPermission,
    IsPlatformAdminPermission,
    SUBSECTION_COMPANY,
    SUBSECTION_HR,
)
from apps.administration.serializers import (
    CompanyBranchSerializer,
    CompanyDepartmentSerializer,
    CompanyDocumentSerializer,
    CompanyProfileSerializer,
    EmployeeAttendanceSerializer,
    EmployeeDocumentSerializer,
    EmployeePerformanceReviewSerializer,
    EmployeeProfileSerializer,
    LeaveRequestSerializer,
    LeaveReviewSerializer,
    LeaveTypeSerializer,
    PayrollPaySerializer,
    PayrollRunSerializer,
    PlatformAuditLogSerializer,
    PlatformSettingSerializer,
)
from apps.administration.services import (
    approve_payroll_run,
    generate_payroll_run,
    pay_payroll_run,
    review_leave_request,
)


# ---------------------------------------------------------------------------
# 11.1 Platform Administration (Platform Scope ONLY)
# ---------------------------------------------------------------------------


class PlatformSettingListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsPlatformAdminPermission]
    serializer_class = PlatformSettingSerializer
    queryset = PlatformSetting.objects.all()

    def perform_create(self, serializer):
        setting = serializer.save(updated_by=self.request.user)
        PlatformAuditLog.objects.create(
            action="platform_setting_created",
            description=f"Platform setting '{setting.key}' created.",
            performed_by=self.request.user,
        )


class PlatformEmployeeListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsPlatformAdminPermission]
    serializer_class = EmployeeProfileSerializer

    def get_queryset(self):
        return EmployeeProfile.objects.filter(organization_scope=OrgScope.PLATFORM).select_related("user")

    def perform_create(self, serializer):
        emp = serializer.save(organization_scope=OrgScope.PLATFORM, created_by=self.request.user)
        PlatformAuditLog.objects.create(
            action="platform_employee_created",
            description=f"Platform employee {emp.employee_code} added.",
            performed_by=self.request.user,
        )


class PlatformAuditLogListView(generics.ListAPIView):
    permission_classes = [IsPlatformAdminPermission]
    serializer_class = PlatformAuditLogSerializer
    queryset = PlatformAuditLog.objects.all()


# ---------------------------------------------------------------------------
# 11.2 Company Management (Company Scope ONLY)
# ---------------------------------------------------------------------------


class CompanyProfileView(APIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_COMPANY

    def get(self, request):
        profile, _ = CompanyProfile.objects.get_or_create(
            pk=1, defaults={"company_name": "Keystone Real Estate"}
        )
        return Response(CompanyProfileSerializer(profile).data)

    def patch(self, request):
        profile, _ = CompanyProfile.objects.get_or_create(
            pk=1, defaults={"company_name": "Keystone Real Estate"}
        )
        ser = CompanyProfileSerializer(profile, data=request.data, partial=True)
        ser.is_valid(raise_exception=True)
        ser.save(updated_by=request.user)
        return Response(ser.data)


class CompanyBranchListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_COMPANY
    serializer_class = CompanyBranchSerializer
    queryset = CompanyBranch.objects.all()


class CompanyDepartmentListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_COMPANY
    serializer_class = CompanyDepartmentSerializer
    queryset = CompanyDepartment.objects.all()


class CompanyDocumentListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_COMPANY
    serializer_class = CompanyDocumentSerializer
    queryset = CompanyDocument.objects.all()

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)


# ---------------------------------------------------------------------------
# 11.3 Employee & HR Management (Company Scope ONLY)
# ---------------------------------------------------------------------------


class CompanyEmployeeListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = EmployeeProfileSerializer

    def get_queryset(self):
        return EmployeeProfile.objects.filter(organization_scope=OrgScope.COMPANY).select_related(
            "user", "branch", "department"
        )

    def perform_create(self, serializer):
        user_obj = serializer.validated_data["user"]
        if user_obj.user_category in {UserCategory.PLATFORM_OWNER, UserCategory.PLATFORM_EMPLOYEE}:
            raise ValidationError({"user": "Company HR cannot manage platform-level employees."})
        serializer.save(organization_scope=OrgScope.COMPANY, created_by=self.request.user)


class CompanyEmployeeDetailView(generics.RetrieveUpdateDestroyAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = EmployeeProfileSerializer

    def get_queryset(self):
        return EmployeeProfile.objects.filter(organization_scope=OrgScope.COMPANY)

    def perform_destroy(self, instance):
        instance.soft_delete()


class EmployeeDocumentListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = EmployeeDocumentSerializer

    def get_queryset(self):
        return EmployeeDocument.objects.filter(employee__organization_scope=OrgScope.COMPANY)

    def perform_create(self, serializer):
        emp = serializer.validated_data["employee"]
        if emp.organization_scope != OrgScope.COMPANY:
            raise PermissionDenied("Cannot upload documents for platform employees.")
        serializer.save(uploaded_by=self.request.user)


class EmployeeDocumentSecureDownloadView(APIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    required_action = "view"

    def get(self, request, pk):
        doc = get_object_or_404(EmployeeDocument.objects.select_related("employee"), pk=pk)
        if doc.employee.organization_scope != OrgScope.COMPANY:
            raise PermissionDenied("Access denied.")
        return FileResponse(doc.file.open("rb"), as_attachment=True, filename=doc.file.name.split("/")[-1])


class EmployeeAttendanceListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = EmployeeAttendanceSerializer

    def get_queryset(self):
        return EmployeeAttendance.objects.filter(employee__organization_scope=OrgScope.COMPANY)


class LeaveTypeListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = LeaveTypeSerializer
    queryset = LeaveType.objects.all()


class LeaveRequestListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = LeaveRequestSerializer

    def get_queryset(self):
        return LeaveRequest.objects.filter(employee__organization_scope=OrgScope.COMPANY)


class LeaveRequestReviewView(APIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    required_action = "approve"

    def post(self, request, pk):
        req = get_object_or_404(LeaveRequest, pk=pk, employee__organization_scope=OrgScope.COMPANY)
        ser = LeaveReviewSerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        updated = review_leave_request(
            req,
            request.user,
            approve=ser.validated_data["approve"],
            review_notes=ser.validated_data.get("review_notes", ""),
        )
        return Response(LeaveRequestSerializer(updated).data)


class PayrollRunListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = PayrollRunSerializer

    def get_queryset(self):
        return PayrollRun.objects.filter(organization_scope=OrgScope.COMPANY).prefetch_related("payslips__employee")

    def create(self, request, *args, **kwargs):
        period = request.data.get("payroll_period")
        if not period:
            raise ValidationError({"payroll_period": "payroll_period (YYYY-MM) is required."})
        run = generate_payroll_run(period, OrgScope.COMPANY, request.user)
        return Response(PayrollRunSerializer(run).data, status=status.HTTP_201_CREATED)


class PayrollRunApproveView(APIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    required_action = "approve"

    def post(self, request, pk):
        run = get_object_or_404(PayrollRun, pk=pk, organization_scope=OrgScope.COMPANY)
        updated = approve_payroll_run(run, request.user)
        return Response(PayrollRunSerializer(updated).data)


class PayrollRunPayView(APIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    required_action = "approve"

    def post(self, request, pk):
        run = get_object_or_404(PayrollRun, pk=pk, organization_scope=OrgScope.COMPANY)
        ser = PayrollPaySerializer(data=request.data)
        ser.is_valid(raise_exception=True)
        d = ser.validated_data
        updated = pay_payroll_run(run, request.user, paid_date=d["paid_date"], payment_reference=d["payment_reference"])
        return Response(PayrollRunSerializer(updated).data)


class EmployeePerformanceReviewListCreateView(generics.ListCreateAPIView):
    permission_classes = [HasCompanyAdminHRPermission]
    required_subsection = SUBSECTION_HR
    serializer_class = EmployeePerformanceReviewSerializer

    def get_queryset(self):
        return EmployeePerformanceReview.objects.filter(employee__organization_scope=OrgScope.COMPANY)

    def perform_create(self, serializer):
        serializer.save(reviewed_by=self.request.user)
