
from django.urls import path

from accounts.views import (
    LoginView,
    VerifyLoginOTPView,
    ResendLoginOTPView,
    EmployeeInvitationView,
    AcceptEmployeeInvitationView,
    LogoutView,
    CurrentUserProfileView,
    EmployeeListView,
    EmployeeUpdateView,
    EmployeeStatusUpdateView,
    OnboardingProgressView,
)

urlpatterns = [

    # --------------------------------
    # Authentication APIs
    # --------------------------------

    path(
        "login/",
        LoginView.as_view(),
        name="login"
    ),

    path(
        "login/verify-otp/",
        VerifyLoginOTPView.as_view(),
        name="verify-login-otp"
    ),

    path(
        "logout/",
        LogoutView.as_view(),
        name="logout"
    ),

    path(
        "profile/",
        CurrentUserProfileView.as_view(),
        name="current-user-profile"
    ),

    # --------------------------------
    # Employee Invitation APIs
    # --------------------------------

    path(
        "organizations/<int:organization_id>/invitations/",
        EmployeeInvitationView.as_view(),
        name="employee-invitation"
    ),

    path(
        "invitations/accept/",
        AcceptEmployeeInvitationView.as_view(),
        name="accept-employee-invitation"
    ),

    # --------------------------------
    # Employee Management APIs
    # --------------------------------

    path(
        "organizations/<int:organization_id>/employees/",
        EmployeeListView.as_view(),
        name="employee-list"
    ),

    path(
        "organizations/<int:organization_id>/employees/<int:membership_id>/",
        EmployeeUpdateView.as_view(),
        name="employee-update"
    ),

    path(
        "organizations/<int:organization_id>/employees/<int:membership_id>/status/",
        EmployeeStatusUpdateView.as_view(),
        name="employee-status-update"
    ),

    # --------------------------------
    # Organization Onboarding API
    # --------------------------------

    path(
        "onboarding-progress/",
        OnboardingProgressView.as_view(),
        name="onboarding-progress"
    ),
    path(
    "login/resend-otp/",
    ResendLoginOTPView.as_view(),
    name="resend-login-otp"
),

]
