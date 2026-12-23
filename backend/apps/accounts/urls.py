from django.urls import path

from apps.accounts.views import (
    AgentRegistrationView,
    ChangePasswordView,
    CompanyAdminRegistrationView,
    CurrentUserProfileView,
    CustomerRegistrationView,
    ForgotPasswordView,
    LoginView,
    LogoutView,
    ResetPasswordView,
    ValidatedTokenRefreshView,
)

urlpatterns = [
    path("login/", LoginView.as_view(), name="auth-login"),
    path("token/refresh/", ValidatedTokenRefreshView.as_view(), name="auth-token-refresh"),
    path("logout/", LogoutView.as_view(), name="auth-logout"),
    path("me/", CurrentUserProfileView.as_view(), name="auth-me"),
    path("change-password/", ChangePasswordView.as_view(), name="auth-change-password"),
    path("forgot-password/", ForgotPasswordView.as_view(), name="auth-forgot-password"),
    path("reset-password/", ResetPasswordView.as_view(), name="auth-reset-password"),
    path("register/customer/", CustomerRegistrationView.as_view(), name="auth-register-customer"),
    path("register/agent/", AgentRegistrationView.as_view(), name="auth-register-agent"),
    path(
        "register/company-admin/",
        CompanyAdminRegistrationView.as_view(),
        name="auth-register-company-admin",
    ),
]
