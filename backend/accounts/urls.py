
from django.urls import path

from accounts.views import (
    LoginView,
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

    # User Login
    path(
        "login/",
        LoginView.as_view(),
        name="login"
    ),

    # Create Employee Invitation
    path(
        "organizations/<int:organization_id>/invitations/",
        EmployeeInvitationView.as_view(),
        name="employee-invitation"
    ),

    # Accept Employee Invitation
    path(
        "invitations/accept/",
        AcceptEmployeeInvitationView.as_view(),
        name="accept-employee-invitation"
    ),

    # User Logout
    path(
        "logout/",
        LogoutView.as_view(),
        name="logout"
    ),

    # Current User Profile
    path(
        "profile/",
        CurrentUserProfileView.as_view(),
        name="current-user-profile"
    ),

    # Employee List
    path(
        "organizations/<int:organization_id>/employees/",
        EmployeeListView.as_view(),
        name="employee-list"
    ),

    # Update Employee
    path(
        "organizations/<int:organization_id>/employees/<int:membership_id>/",
        EmployeeUpdateView.as_view(),
        name="employee-update"
    ),

    # Update Employee Status
    path(
        "organizations/<int:organization_id>/employees/<int:membership_id>/status/",
        EmployeeStatusUpdateView.as_view(),
        name="employee-status-update"
    ),

    path(
    "onboarding-progress/",
    OnboardingProgressView.as_view(),
    name="onboarding-progress"
),

]
