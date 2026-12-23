"""
Domain service layer for authentication, JWT claims, account status audit trails,
permission synchronization, and token-based password reset workflows.
"""

from datetime import timedelta
import hashlib
import secrets

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

from apps.accounts.models import (
    AccountStatus,
    AccountStatusHistory,
    PasswordResetToken,
    User,
    UserDivisionPermission,
)


def build_jwt_tokens_for_user(user: User) -> dict:
    """Generates SimpleJWT refresh + access tokens with role & organization claims."""
    refresh = RefreshToken.for_user(user)
    refresh["email"] = user.email
    refresh["user_category"] = user.user_category
    refresh["organization_type"] = user.organization_type
    refresh["account_status"] = user.account_status
    return {
        "refresh": str(refresh),
        "access": str(refresh.access_token),
    }


def sync_user_assigned_divisions(user: User) -> None:
    """
    Recomputes `user.assigned_divisions` and `user.assigned_subsections` from active
    `UserDivisionPermission` rows so user profile payloads stay consistent with RBAC.
    """
    active_perms = UserDivisionPermission.objects.filter(user=user, is_active=True)
    divisions = sorted({p.division_code for p in active_perms})
    subsections = sorted({p.subsection_code for p in active_perms if p.subsection_code})
    user.assigned_divisions = divisions
    user.assigned_subsections = subsections
    user.save(update_fields=["assigned_divisions", "assigned_subsections", "updated_at"])


@transaction.atomic
def update_account_status(
    *,
    target_user: User,
    new_status: str,
    reason: str = "",
    changed_by: User | None = None,
) -> AccountStatusHistory:
    """Updates user's account_status and records an immutable audit trail entry."""
    previous_status = target_user.account_status
    target_user.account_status = new_status
    target_user.status_reason = reason
    if new_status == AccountStatus.DISABLED:
        target_user.is_active = False
    elif new_status == AccountStatus.ACTIVE:
        target_user.is_active = True
    target_user.save(update_fields=["account_status", "status_reason", "is_active", "updated_at"])

    return AccountStatusHistory.objects.create(
        user=target_user,
        previous_status=previous_status,
        new_status=new_status,
        reason=reason,
        changed_by=changed_by,
    )


def _hash_token(raw_token: str) -> str:
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


@transaction.atomic
def create_password_reset_request(user: User) -> str:
    """
    Invalidates prior unused reset tokens for `user`, generates a new cryptographic
    single-use token, stores only its SHA-256 hash, and dispatches a reset email.
    """
    now = timezone.now()
    PasswordResetToken.objects.filter(user=user, used_at__isnull=True).update(used_at=now)

    raw_token = secrets.token_urlsafe(32)
    expiry_minutes = getattr(settings, "PASSWORD_RESET_TOKEN_EXPIRY_MINUTES", 30)
    PasswordResetToken.objects.create(
        user=user,
        token_hash=_hash_token(raw_token),
        expires_at=now + timedelta(minutes=expiry_minutes),
    )

    send_mail(
        subject="Keystone Real Estate — Password Reset Request",
        message=(
            f"Hello {user.full_name or user.username},\n\n"
            f"Use the following secure reset token within {expiry_minutes} minutes "
            f"to reset your password:\n\n{raw_token}\n\n"
            "If you did not request this, you can safely ignore this email."
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
        fail_silently=True,
    )
    return raw_token


@transaction.atomic
def consume_password_reset_token(raw_token: str, new_password: str) -> User | None:
    """Validates and consumes a reset token, updating the user's password hash."""
    token_hash = _hash_token(raw_token)
    now = timezone.now()
    reset_obj = (
        PasswordResetToken.objects.select_related("user")
        .filter(token_hash=token_hash, used_at__isnull=True, expires_at__gt=now)
        .first()
    )
    if not reset_obj:
        return None

    user = reset_obj.user
    user.set_password(new_password)
    user.save(update_fields=["password", "updated_at"])

    reset_obj.used_at = now
    reset_obj.save(update_fields=["used_at"])
    return user
