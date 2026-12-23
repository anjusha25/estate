from django.shortcuts import get_object_or_404
from rest_framework import generics, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.constants import DIVISIONS_CATALOG
from apps.accounts.models import (
    AccountStatus,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.accounts.permissions import (
    IsActiveAccount,
    IsPlatformOwnerOrCompanyAdmin,
    get_effective_division_permission,
)
from apps.accounts.serializers import (
    AccountStatusHistorySerializer,
    AccountStatusUpdateSerializer,
    AdminCreateUserSerializer,
    AdminUpdateUserSerializer,
    AgentRegistrationSerializer,
    ChangePasswordSerializer,
    CompanyAdminRegistrationSerializer,
    CustomerRegistrationSerializer,
    ForgotPasswordSerializer,
    LoginSerializer,
    LogoutSerializer,
    ResetPasswordSerializer,
    SelfProfileUpdateSerializer,
    TokenRefreshValidatedSerializer,
    UserDivisionPermissionSerializer,
    UserProfileSerializer,
)
from apps.accounts.services import (
    build_jwt_tokens_for_user,
    consume_password_reset_token,
    create_password_reset_request,
    sync_user_assigned_divisions,
    update_account_status,
)


# ---------------------------------------------------------------------------
# Authentication Endpoints (/api/v1/auth/)
# ---------------------------------------------------------------------------


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        if not serializer.is_valid():
            errors = serializer.errors
            if "account_status" in errors:
                msg = errors["account_status"]
                if isinstance(msg, list):
                    msg = msg[0]
                acct_status = errors.get("status", "")
                if isinstance(acct_status, list):
                    acct_status = acct_status[0]
                return Response(
                    {
                        "status": status.HTTP_403_FORBIDDEN,
                        "code": "ACCOUNT_NOT_ACTIVE",
                        "message": str(msg),
                        "account_status": str(acct_status),
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            return Response(
                {
                    "status": status.HTTP_401_UNAUTHORIZED,
                    "code": "INVALID_CREDENTIALS",
                    "message": "Invalid email or password.",
                },
                status=status.HTTP_401_UNAUTHORIZED,
            )

        user: User = serializer.validated_data["user"]
        tokens = build_jwt_tokens_for_user(user)
        return Response(
            {
                "access": tokens["access"],
                "refresh": tokens["refresh"],
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_200_OK,
        )


class ValidatedTokenRefreshView(TokenRefreshView):
    permission_classes = [AllowAny]
    serializer_class = TokenRefreshValidatedSerializer


class LogoutView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(
            {"message": "Logged out successfully."},
            status=status.HTTP_200_OK,
        )


class CurrentUserProfileView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        return Response(UserProfileSerializer(request.user).data, status=status.HTTP_200_OK)

    def patch(self, request):
        serializer = SelfProfileUpdateSerializer(
            request.user, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserProfileSerializer(request.user).data, status=status.HTTP_200_OK)


class ChangePasswordView(APIView):
    permission_classes = [IsActiveAccount]

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user: User = request.user
        user.set_password(serializer.validated_data["new_password"])
        user.save(update_fields=["password", "updated_at"])
        return Response(
            {"message": "Password changed successfully."},
            status=status.HTTP_200_OK,
        )


class ForgotPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()
        user = User.objects.filter(email__iexact=email).first()
        if user and user.is_account_accessible:
            create_password_reset_request(user)

        # Always return generic response to prevent account enumeration
        return Response(
            {
                "message": "If an active account exists for this email, a password reset link/token has been sent."
            },
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = consume_password_reset_token(
            serializer.validated_data["token"],
            serializer.validated_data["new_password"],
        )
        if not user:
            return Response(
                {
                    "status": status.HTTP_400_BAD_REQUEST,
                    "code": "INVALID_RESET_TOKEN",
                    "message": "The password reset token is invalid or has expired.",
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            {"message": "Password has been reset successfully."},
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Registration Endpoints (/api/v1/auth/register/*)
# ---------------------------------------------------------------------------


class CustomerRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "message": "Customer account registered successfully.",
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AgentRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = AgentRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "message": "Agent registration submitted and is pending verification.",
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


class CompanyAdminRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = CompanyAdminRegistrationSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            {
                "message": "Company Admin account created.",
                "user": UserProfileSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


# ---------------------------------------------------------------------------
# User Management Endpoints (/api/v1/users/)
# ---------------------------------------------------------------------------


def _scoped_users_queryset_for_admin(actor: User):
    """
    Returns the queryset of users visible to an authorized administrator:
    - Platform Owner: Platform Employees, Company Admin, Independent Agents, Customers.
    - Company Admin: Company Employees, Independent Agents, Customers (NEVER Platform staff).
    """
    qs = User.objects.all()
    if actor.user_category == UserCategory.PLATFORM_OWNER:
        return qs.exclude(user_category=UserCategory.COMPANY_EMPLOYEE)
    if actor.user_category == UserCategory.COMPANY_ADMIN:
        return qs.filter(
            user_category__in=[
                UserCategory.COMPANY_EMPLOYEE,
                UserCategory.INDEPENDENT_AGENT,
                UserCategory.CUSTOMER_OWNER,
            ]
        )
    return User.objects.none()


def _can_admin_change_status(actor: User, target: User) -> bool:
    if actor.id == target.id:
        return False
    if actor.user_category == UserCategory.PLATFORM_OWNER:
        return target.user_category in (
            UserCategory.PLATFORM_EMPLOYEE,
            UserCategory.COMPANY_ADMIN,
            UserCategory.INDEPENDENT_AGENT,
            UserCategory.CUSTOMER_OWNER,
        )
    if actor.user_category == UserCategory.COMPANY_ADMIN:
        return target.user_category in (
            UserCategory.COMPANY_EMPLOYEE,
            UserCategory.INDEPENDENT_AGENT,
        )
    return False


class UserListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsPlatformOwnerOrCompanyAdmin]

    def get_queryset(self):
        qs = _scoped_users_queryset_for_admin(self.request.user)
        category = self.request.query_params.get("user_category")
        acct_status = self.request.query_params.get("account_status")
        if category:
            qs = qs.filter(user_category=category)
        if acct_status:
            qs = qs.filter(account_status=acct_status)
        return qs

    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminCreateUserSerializer
        return UserProfileSerializer

    def create(self, request, *args, **kwargs):
        serializer = AdminCreateUserSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            UserProfileSerializer(user).data,
            status=status.HTTP_201_CREATED,
        )


class UserDetailUpdateView(APIView):
    permission_classes = [IsPlatformOwnerOrCompanyAdmin]

    def _get_target_or_403(self, actor: User, pk: int) -> User | None:
        target = get_object_or_404(User.objects.all(), pk=pk)
        if not _scoped_users_queryset_for_admin(actor).filter(pk=target.pk).exists():
            return None
        return target

    def get(self, request, pk: int):
        target = self._get_target_or_403(request.user, pk)
        if not target:
            return Response(
                {
                    "status": status.HTTP_403_FORBIDDEN,
                    "code": "HTTP_403",
                    "message": "You are not authorized to view this user.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        data = UserProfileSerializer(target).data
        data["status_history"] = AccountStatusHistorySerializer(
            target.status_history.all()[:10], many=True
        ).data
        return Response(data, status=status.HTTP_200_OK)

    def patch(self, request, pk: int):
        target = get_object_or_403 = get_object_or_404(User.objects.all(), pk=pk)
        if not request.user.can_manage_employee(target):
            return Response(
                {
                    "status": status.HTTP_403_FORBIDDEN,
                    "code": "HTTP_403",
                    "message": "You are not authorized to modify this user account.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = AdminUpdateUserSerializer(target, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(UserProfileSerializer(target).data, status=status.HTTP_200_OK)


class UserStatusUpdateView(APIView):
    permission_classes = [IsPlatformOwnerOrCompanyAdmin]

    def patch(self, request, pk: int):
        target = get_object_or_404(User.objects.all(), pk=pk)
        if not _can_admin_change_status(request.user, target):
            return Response(
                {
                    "status": status.HTTP_403_FORBIDDEN,
                    "code": "HTTP_403",
                    "message": "You are not authorized to change the status of this user.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = AccountStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        history_entry = update_account_status(
            target_user=target,
            new_status=serializer.validated_data["account_status"],
            reason=serializer.validated_data.get("reason", ""),
            changed_by=request.user,
        )
        return Response(
            {
                "user": UserProfileSerializer(target).data,
                "status_change": AccountStatusHistorySerializer(history_entry).data,
            },
            status=status.HTTP_200_OK,
        )


# ---------------------------------------------------------------------------
# Role & Permission Management Endpoints (/api/v1/permissions/)
# ---------------------------------------------------------------------------


def _scoped_permissions_queryset(actor: User):
    if actor.user_category == UserCategory.PLATFORM_OWNER:
        return UserDivisionPermission.objects.select_related("user", "granted_by").filter(
            user__user_category=UserCategory.PLATFORM_EMPLOYEE
        )
    if actor.user_category == UserCategory.COMPANY_ADMIN:
        return UserDivisionPermission.objects.select_related("user", "granted_by").filter(
            user__user_category=UserCategory.COMPANY_EMPLOYEE
        )
    return UserDivisionPermission.objects.none()


class PermissionCatalogView(APIView):
    permission_classes = [IsActiveAccount]

    def get(self, request):
        return Response({"divisions": DIVISIONS_CATALOG}, status=status.HTTP_200_OK)


class PermissionCheckView(APIView):
    """
    Allows authenticated active users (and backend tests) to verify effective
    division/subsection permissions evaluated server-side.
    """

    permission_classes = [IsActiveAccount]

    def get(self, request):
        division_code = request.query_params.get("division_code", "")
        subsection_code = request.query_params.get("subsection_code", "")
        action = request.query_params.get("action", "view")

        allowed, scope = get_effective_division_permission(
            request.user, division_code, action, subsection_code
        )
        if not allowed:
            return Response(
                {
                    "allowed": False,
                    "division_code": division_code,
                    "subsection_code": subsection_code,
                    "action": action,
                    "record_scope": None,
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {
                "allowed": True,
                "division_code": division_code,
                "subsection_code": subsection_code,
                "action": action,
                "record_scope": scope,
            },
            status=status.HTTP_200_OK,
        )


class PermissionListCreateView(generics.ListCreateAPIView):
    permission_classes = [IsPlatformOwnerOrCompanyAdmin]
    serializer_class = UserDivisionPermissionSerializer

    def get_queryset(self):
        qs = _scoped_permissions_queryset(self.request.user)
        user_id = self.request.query_params.get("user_id")
        division_code = self.request.query_params.get("division_code")
        if user_id:
            qs = qs.filter(user_id=user_id)
        if division_code:
            qs = qs.filter(division_code=division_code)
        return qs.order_by("user_id", "division_code", "subsection_code")


class PermissionDetailView(APIView):
    permission_classes = [IsPlatformOwnerOrCompanyAdmin]

    def _get_perm_or_403(self, actor: User, pk: int) -> UserDivisionPermission | None:
        perm = get_object_or_404(
            UserDivisionPermission.objects.select_related("user"), pk=pk
        )
        if not actor.can_manage_employee(perm.user):
            return None
        return perm

    def patch(self, request, pk: int):
        perm = self._get_perm_or_403(request.user, pk)
        if not perm:
            return Response(
                {
                    "status": status.HTTP_403_FORBIDDEN,
                    "code": "HTTP_403",
                    "message": "You are not authorized to modify this permission.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = UserDivisionPermissionSerializer(
            perm, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)

    def delete(self, request, pk: int):
        perm = self._get_perm_or_403(request.user, pk)
        if not perm:
            return Response(
                {
                    "status": status.HTTP_403_FORBIDDEN,
                    "code": "HTTP_403",
                    "message": "You are not authorized to delete this permission.",
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        target_user = perm.user
        perm.delete()
        sync_user_assigned_divisions(target_user)
        return Response(status=status.HTTP_204_NO_CONTENT)
