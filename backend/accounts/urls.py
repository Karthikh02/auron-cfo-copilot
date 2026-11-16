from django.urls import path

from accounts.views import (
    LoginView,
    EmployeeInvitationView,
    AcceptEmployeeInvitationView,
    LogoutView,
    CurrentUserProfileView,
)
urlpatterns = [
    path("login/", LoginView.as_view(), name="user-login"),

    path(
        "organizations/<int:organization_id>/invite/",
        EmployeeInvitationView.as_view(),
        name="employee-invitation"
    ),

    path(
        "accept-invitation/",
        AcceptEmployeeInvitationView.as_view(),
        name="accept-employee-invitation"
    ),
    path("logout/", LogoutView.as_view(), name="user-logout"),
    path("me/", CurrentUserProfileView.as_view(), name="current-user-profile"),

    
]

