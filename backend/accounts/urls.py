
from django.urls import path

from accounts.views import (
    LoginView,
    VerifyLoginOTPView,
    ResendLoginOTPView,
    EmployeeInvitationView,
    AcceptEmployeeInvitationView,
    LogoutView,
    CurrentUserProfileView,
    DemoAccountSetupView,
    EmployeeListView,
    EmployeeUpdateView,
    EmployeeStatusUpdateView,
    OnboardingProgressView,
    PasswordResetRequestOTPView,
    PasswordResetVerifyOTPView,
    PasswordResetCompleteView,
)
from accounts.superadmin_views import (
    SuperAdminModelCatalogView,
    SuperAdminModelRecordsView,
    SuperAdminModelRecordDetailView,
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
    path("password-reset/request-otp/", PasswordResetRequestOTPView.as_view(), name="password-reset-request-otp"),
    path("password-reset/verify-otp/", PasswordResetVerifyOTPView.as_view(), name="password-reset-verify-otp"),
    path("password-reset/complete/", PasswordResetCompleteView.as_view(), name="password-reset-complete"),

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
    path(
        "demo-setup/<str:token>/",
        DemoAccountSetupView.as_view(),
        name="demo-account-setup",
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

    # --------------------------------
    # Super Admin Console APIs
    # --------------------------------
    path(
        "superadmin/models/",
        SuperAdminModelCatalogView.as_view(),
        name="superadmin-model-catalog",
    ),
    path(
        "superadmin/models/<str:model_key>/records/",
        SuperAdminModelRecordsView.as_view(),
        name="superadmin-model-records",
    ),
    path(
        "superadmin/models/<str:model_key>/records/<str:pk>/",
        SuperAdminModelRecordDetailView.as_view(),
        name="superadmin-model-record-detail",
    ),

]
