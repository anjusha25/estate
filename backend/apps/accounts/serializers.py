from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.db.models import Q
from rest_framework import serializers
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.constants import (
    COMPANY_PRIVATE_DIVISIONS,
    CUSTOMER_CLASSIFICATIONS,
    PLATFORM_ONLY_SUBSECTIONS,
    is_valid_division,
    is_valid_subsection,
)
from apps.accounts.models import (
    AccountStatus,
    AccountStatusHistory,
    AgentCategory,
    AgentOnboardingProfile,
    RecordScope,
    User,
    UserCategory,
    UserDivisionPermission,
)
from apps.accounts.services import sync_user_assigned_divisions


STATUS_BLOCK_MESSAGES = {
    AccountStatus.PENDING: "Your account is pending approval and cannot log in yet.",
    AccountStatus.REJECTED: "Your registration was rejected. Contact administration for details.",
    AccountStatus.SUSPENDED: "Your account is currently suspended.",
    AccountStatus.DISABLED: "Your account has been disabled.",
}


class UserDivisionPermissionSerializer(serializers.ModelSerializer):
    user_email = serializers.EmailField(source="user.email", read_only=True)
    granted_by_email = serializers.EmailField(source="granted_by.email", read_only=True)

    class Meta:
        model = UserDivisionPermission
        fields = [
            "id",
            "user",
            "user_email",
            "division_code",
            "subsection_code",
            "record_scope",
            "can_view",
            "can_create",
            "can_edit",
            "can_delete",
            "can_approve",
            "can_export",
            "is_active",
            "granted_by",
            "granted_by_email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "granted_by", "created_at", "updated_at"]

    def validate_division_code(self, value: str) -> str:
        if not is_valid_division(value):
            raise serializers.ValidationError(
                f"Invalid division_code '{value}'. Expected one of '01' through '11'."
            )
        return value

    def validate(self, attrs):
        request = self.context.get("request")
        actor: User | None = getattr(request, "user", None)
        target_user: User = attrs.get("user") or getattr(self.instance, "user", None)
        division_code = attrs.get(
            "division_code", getattr(self.instance, "division_code", "")
        )
        subsection_code = attrs.get(
            "subsection_code", getattr(self.instance, "subsection_code", "")
        )

        if not is_valid_subsection(division_code, subsection_code):
            raise serializers.ValidationError(
                {"subsection_code": f"Subsection '{subsection_code}' is not valid for division '{division_code}'."}
            )

        if actor and target_user and not actor.can_manage_employee(target_user):
            raise serializers.ValidationError(
                "You are not authorized to assign or modify permissions for this user category."
            )

        # Company Admin cannot grant Platform Administration (11.1)
        if actor and actor.user_category == UserCategory.COMPANY_ADMIN:
            if subsection_code in PLATFORM_ONLY_SUBSECTIONS:
                raise serializers.ValidationError(
                    {"subsection_code": "Company Admin cannot assign Platform Administration (11.1) permissions."}
                )

        # Platform Owner cannot grant private company operational division access to Platform Employees
        if (
            target_user
            and target_user.user_category == UserCategory.PLATFORM_EMPLOYEE
            and division_code in COMPANY_PRIVATE_DIVISIONS
        ):
            raise serializers.ValidationError(
                {"division_code": "Platform Employees cannot be granted access to private company business divisions."}
            )

        return attrs

    def create(self, validated_data):
        request = self.context.get("request")
        validated_data["granted_by"] = request.user if request else None
        perm = super().create(validated_data)
        sync_user_assigned_divisions(perm.user)
        return perm

    def update(self, instance, validated_data):
        # Prevent reassigning an existing permission row to a different user
        validated_data.pop("user", None)
        perm = super().update(instance, validated_data)
        sync_user_assigned_divisions(perm.user)
        return perm


class AgentOnboardingProfileSerializer(serializers.ModelSerializer):
    class Meta:
        model = AgentOnboardingProfile
        fields = [
            "agent_category",
            "years_experience",
            "service_locations",
            "license_or_id_type",
            "license_or_id_number",
            "bio",
            "document_references",
            "verification_notes",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["verification_notes", "created_at", "updated_at"]


class AccountStatusHistorySerializer(serializers.ModelSerializer):
    changed_by_email = serializers.EmailField(source="changed_by.email", read_only=True)

    class Meta:
        model = AccountStatusHistory
        fields = [
            "id",
            "previous_status",
            "new_status",
            "reason",
            "changed_by_email",
            "created_at",
        ]


class UserProfileSerializer(serializers.ModelSerializer):
    """
    Frontend-ready user payload returning identity, organization_type, role,
    account status, assigned divisions/subsections, and active permissions.
    Never exposes password hashes or internal Django auth fields.
    """

    name = serializers.CharField(source="full_name", read_only=True)
    role = serializers.CharField(source="role_name", read_only=True)
    department = serializers.CharField(source="department_name", read_only=True)
    permissions = serializers.SerializerMethodField()
    agent_profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "name",
            "email",
            "phone",
            "address",
            "avatar_url",
            "organization_type",
            "user_category",
            "role",
            "subcategory",
            "department",
            "designation",
            "employee_code",
            "account_status",
            "status_reason",
            "assigned_divisions",
            "assigned_subsections",
            "customer_classifications",
            "agent_profile",
            "permissions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields

    def get_permissions(self, obj: User) -> list[dict]:
        perms = obj.division_permissions.filter(is_active=True)
        return [
            {
                "id": p.id,
                "division_code": p.division_code,
                "subsection_code": p.subsection_code,
                "record_scope": p.record_scope,
                "can_view": p.can_view,
                "can_create": p.can_create,
                "can_edit": p.can_edit,
                "can_delete": p.can_delete,
                "can_approve": p.can_approve,
                "can_export": p.can_export,
            }
            for p in perms
        ]

    def get_agent_profile(self, obj: User):
        if obj.user_category != UserCategory.INDEPENDENT_AGENT:
            return None
        profile = getattr(obj, "agent_onboarding_profile", None)
        if not profile:
            return None
        return AgentOnboardingProfileSerializer(profile).data


class SelfProfileUpdateSerializer(serializers.ModelSerializer):
    """
    Allows authenticated users to update only safe personal profile fields.
    Explicitly prevents privilege escalation (role, category, status, permissions).
    """

    agent_profile = AgentOnboardingProfileSerializer(required=False)

    class Meta:
        model = User
        fields = [
            "first_name",
            "last_name",
            "phone",
            "address",
            "avatar_url",
            "customer_classifications",
            "agent_profile",
        ]

    def validate_customer_classifications(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError("customer_classifications must be a list.")
        invalid = [item for item in value if item not in CUSTOMER_CLASSIFICATIONS]
        if invalid:
            raise serializers.ValidationError(
                f"Invalid customer classifications: {', '.join(invalid)}."
            )
        return sorted(set(value))

    def update(self, instance: User, validated_data):
        agent_data = validated_data.pop("agent_profile", None)

        # Only Customer / Property Owner accounts may manage customer_classifications
        if instance.user_category != UserCategory.CUSTOMER_OWNER:
            validated_data.pop("customer_classifications", None)

        for attr, val in validated_data.items():
            setattr(instance, attr, val)
        instance.save()

        if agent_data and instance.user_category == UserCategory.INDEPENDENT_AGENT:
            profile, _ = AgentOnboardingProfile.objects.get_or_create(user=instance)
            for attr, val in agent_data.items():
                setattr(profile, attr, val)
            profile.save()

        return instance


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField(trim_whitespace=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        identifier = attrs["email"].strip()
        password = attrs["password"]

        # Support login by either email address or username
        user_candidate = User.all_objects.filter(
            Q(email__iexact=identifier) | Q(username__iexact=identifier),
            is_deleted=False,
        ).first()
        if not user_candidate or not user_candidate.check_password(password):
            raise serializers.ValidationError("Invalid email or password.")

        if not user_candidate.is_account_accessible:
            msg = STATUS_BLOCK_MESSAGES.get(
                user_candidate.account_status,
                "Your account is not active and cannot log in.",
            )
            raise serializers.ValidationError(
                {"account_status": msg, "status": user_candidate.account_status}
            )

        # Confirm via Django authenticate backend
        user = authenticate(
            request=self.context.get("request"),
            username=user_candidate.email,
            password=password,
        )
        if not user:
            raise serializers.ValidationError("Invalid email or password.")

        attrs["user"] = user
        return attrs


class TokenRefreshValidatedSerializer(TokenRefreshSerializer):
    """Refreshes JWT access token only if the user's account is still active."""

    def validate(self, attrs):
        token = self.token_class(attrs["refresh"])
        user_id = token.get("user_id")
        user = User.all_objects.filter(id=user_id).first()
        if not user or not user.is_account_accessible:
            raise serializers.ValidationError(
                "Account is no longer active. Please contact an administrator."
            )
        return super().validate(attrs)


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()

    def save(self, **kwargs):
        try:
            token = RefreshToken(self.validated_data["refresh"])
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError({"refresh": "Invalid or already blacklisted token."}) from exc


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, trim_whitespace=False)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        user: User = self.context["request"].user
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["new_password"], user=user)
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class ResetPasswordSerializer(serializers.Serializer):
    token = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["new_password"])
        return attrs


class BasePublicRegistrationSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    email = serializers.EmailField()
    username = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    confirm_password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.all_objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.all_objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
        validate_password(attrs["password"])
        return attrs


class CustomerRegistrationSerializer(BasePublicRegistrationSerializer):
    customer_classifications = serializers.ListField(
        child=serializers.ChoiceField(choices=CUSTOMER_CLASSIFICATIONS),
        min_length=1,
    )

    @transaction.atomic
    def create(self, validated_data):
        classifications = sorted(set(validated_data.pop("customer_classifications")))
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")

        user = User.objects.create_user(
            password=password,
            user_category=UserCategory.CUSTOMER_OWNER,
            role_name="Customer / Property Owner",
            account_status=AccountStatus.ACTIVE,
            customer_classifications=classifications,
            **validated_data,
        )
        AccountStatusHistory.objects.create(
            user=user,
            previous_status="",
            new_status=AccountStatus.ACTIVE,
            reason="Public customer registration.",
        )
        return user


class AgentRegistrationSerializer(BasePublicRegistrationSerializer):
    agent_category = serializers.ChoiceField(
        choices=AgentCategory.choices, default=AgentCategory.INDEPENDENT_AGENT
    )
    years_experience = serializers.IntegerField(min_value=0, max_value=70, default=0)
    service_locations = serializers.ListField(
        child=serializers.CharField(max_length=120), required=False, default=list
    )
    license_or_id_type = serializers.CharField(max_length=80, required=False, allow_blank=True, default="")
    license_or_id_number = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    bio = serializers.CharField(required=False, allow_blank=True, default="")
    document_references = serializers.ListField(
        child=serializers.CharField(max_length=255), required=False, default=list
    )

    @transaction.atomic
    def create(self, validated_data):
        profile_fields = {
            "agent_category": validated_data.pop("agent_category"),
            "years_experience": validated_data.pop("years_experience"),
            "service_locations": validated_data.pop("service_locations"),
            "license_or_id_type": validated_data.pop("license_or_id_type"),
            "license_or_id_number": validated_data.pop("license_or_id_number"),
            "bio": validated_data.pop("bio"),
            "document_references": validated_data.pop("document_references"),
        }
        validated_data.pop("confirm_password")
        password = validated_data.pop("password")

        # Newly registered agents MUST remain pending until approved
        user = User.objects.create_user(
            password=password,
            user_category=UserCategory.INDEPENDENT_AGENT,
            role_name="Independent Agent / Broker",
            subcategory=profile_fields["agent_category"],
            account_status=AccountStatus.PENDING,
            status_reason="Pending verification and approval by administration.",
            **validated_data,
        )
        AgentOnboardingProfile.objects.create(user=user, **profile_fields)
        AccountStatusHistory.objects.create(
            user=user,
            previous_status="",
            new_status=AccountStatus.PENDING,
            reason="Public independent agent registration submitted.",
        )
        return user


class CompanyAdminRegistrationSerializer(BasePublicRegistrationSerializer):
    designation = serializers.CharField(max_length=120, required=False, default="Company Administrator")
    allow_additional = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get("request")
        actor: User | None = getattr(request, "user", None)
        is_platform_owner = bool(
            actor
            and actor.is_authenticated
            and actor.is_account_accessible
            and actor.user_category == UserCategory.PLATFORM_OWNER
        )

        existing_admin = User.all_objects.filter(
            user_category=UserCategory.COMPANY_ADMIN, is_deleted=False
        ).exists()

        if existing_admin:
            if not (is_platform_owner and attrs.get("allow_additional")):
                raise serializers.ValidationError(
                    "A Company Admin account already exists for this real estate company. "
                    "Duplicate company administrators require explicit Platform Owner authorization."
                )
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        validated_data.pop("confirm_password")
        validated_data.pop("allow_additional", None)
        password = validated_data.pop("password")
        request = self.context.get("request")
        actor = request.user if (request and request.user.is_authenticated) else None

        # Initial self-registered Company Admin stays pending until Platform Owner approves;
        # Platform Owner-created Company Admin is active immediately.
        initial_status = (
            AccountStatus.ACTIVE
            if (actor and actor.user_category == UserCategory.PLATFORM_OWNER)
            else AccountStatus.PENDING
        )

        user = User.objects.create_user(
            password=password,
            user_category=UserCategory.COMPANY_ADMIN,
            role_name="Company Admin",
            account_status=initial_status,
            **validated_data,
        )
        AccountStatusHistory.objects.create(
            user=user,
            previous_status="",
            new_status=initial_status,
            reason="Company Admin account created.",
            changed_by=actor,
        )
        return user


class AdminCreateUserSerializer(serializers.Serializer):
    """
    Admin-only employee creation serializer.
    - Platform Owner may create `platform_employee` accounts.
    - Company Admin may create `company_employee` accounts.
    """

    first_name = serializers.CharField(max_length=100)
    last_name = serializers.CharField(max_length=100, required=False, allow_blank=True, default="")
    email = serializers.EmailField()
    username = serializers.CharField(max_length=150)
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    user_category = serializers.ChoiceField(
        choices=[
            UserCategory.PLATFORM_EMPLOYEE,
            UserCategory.COMPANY_EMPLOYEE,
        ]
    )
    role_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    subcategory = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    department_name = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    designation = serializers.CharField(max_length=120, required=False, allow_blank=True, default="")
    employee_code = serializers.CharField(max_length=40, required=False, allow_null=True, allow_blank=True)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.all_objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate_username(self, value: str) -> str:
        cleaned = value.strip()
        if User.all_objects.filter(username__iexact=cleaned).exists():
            raise serializers.ValidationError("This username is already taken.")
        return cleaned

    def validate_employee_code(self, value):
        if value in ("", None):
            return None
        if User.all_objects.filter(employee_code=value).exists():
            raise serializers.ValidationError("This employee_code is already assigned.")
        return value

    def validate(self, attrs):
        actor: User = self.context["request"].user
        target_category = attrs["user_category"]

        if actor.user_category == UserCategory.PLATFORM_OWNER and target_category != UserCategory.PLATFORM_EMPLOYEE:
            raise serializers.ValidationError(
                {"user_category": "Platform Owner creates Platform Employee accounts via this endpoint."}
            )
        if actor.user_category == UserCategory.COMPANY_ADMIN and target_category != UserCategory.COMPANY_EMPLOYEE:
            raise serializers.ValidationError(
                {"user_category": "Company Admin can only create Company Employee accounts."}
            )

        validate_password(attrs["password"])
        return attrs

    @transaction.atomic
    def create(self, validated_data):
        actor: User = self.context["request"].user
        password = validated_data.pop("password")
        user = User.objects.create_user(
            password=password,
            account_status=AccountStatus.ACTIVE,
            **validated_data,
        )
        AccountStatusHistory.objects.create(
            user=user,
            previous_status="",
            new_status=AccountStatus.ACTIVE,
            reason=f"Employee account created by {actor.get_user_category_display()}.",
            changed_by=actor,
        )
        return user


class AdminUpdateUserSerializer(serializers.ModelSerializer):
    """
    Allows authorized admins to update managed employees' profile/department/designation.
    Prevents modifying user_category, organization_type, or superuser flags.
    """

    class Meta:
        model = User
        fields = [
            "first_name",
            "last_name",
            "phone",
            "address",
            "role_name",
            "subcategory",
            "department_name",
            "designation",
            "employee_code",
        ]


class AccountStatusUpdateSerializer(serializers.Serializer):
    account_status = serializers.ChoiceField(choices=AccountStatus.choices)
    reason = serializers.CharField(required=False, allow_blank=True, default="")
