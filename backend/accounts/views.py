
# Import Django REST Framework tools.
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
# Import Django session login function.
from django.contrib.auth import login, logout

# Import Django object lookup tool.
from django.shortcuts import get_object_or_404

# Import account models.
from accounts.models import OrganisationMembership

# Import organization model.
from organizations.models import Organization

# Import serializers.
from accounts.serializers import (
    LoginSerializer,
    EmployeeInvitationSerializer,
    AcceptEmployeeInvitationSerializer,
)


# --------------------------------------------------
# User Login API
# --------------------------------------------------

class LoginView(APIView):

    permission_classes = [permissions.AllowAny]

    def post(self, request):

        # Validate login credentials.
        serializer = LoginSerializer(
            data=request.data,
            context={"request": request}
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]
        # Create a Django login session.
        login(request, user)

        
        memberships = serializer.validated_data["memberships"]

        # Prepare organization details.
        organizations = [
            {
                "organization_id": membership.organization.id,
                "organization_name": membership.organization.name,
                "role": membership.role.name,
            }
            for membership in memberships
        ]

        # Return login response.
        return Response(
            {
                "message": "Login successful.",
                "user_id": user.id,
                "email": user.email,
                "full_name": user.get_full_name(),
                "organizations": organizations,
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Employee Invitation API
# --------------------------------------------------

class EmployeeInvitationView(APIView):

    # Only authenticated users can send invitations.
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, organization_id):

        # Find the requested organization.
        organization = get_object_or_404(
            Organization,
            id=organization_id
        )

        # Only approved organizations can invite employees.
        if organization.approval_status != "approved":
            return Response(
                {
                    "message": "This organization is not approved."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Check whether the logged-in user is an active Business Owner.
        is_business_owner = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organization,
            role__code="business-owner",
            status="active"
        ).exists()

        # Reject users who are not Business Owners.
        if not is_business_owner:
            return Response(
                {
                    "message": "Only the Business Owner can invite employees."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Validate invitation details and create invitation.
        serializer = EmployeeInvitationSerializer(
            data=request.data,
            context={
                "request": request,
                "organization": organization,
            }
        )

        serializer.is_valid(raise_exception=True)

        invitation = serializer.save()

        # Return invitation creation response.
        return Response(
            {
                "message": "Employee invitation created successfully.",
                "invitation": {
                    "id": invitation.id,
                    "email": invitation.email,
                    "organization": organization.name,
                    "role": invitation.role.name,
                    "status": invitation.status,
                    "expires_at": invitation.expires_at,
                }
            },
            status=status.HTTP_201_CREATED
        )


    # --------------------------------------------------
# Accept Employee Invitation API
# --------------------------------------------------

class AcceptEmployeeInvitationView(APIView):

    # Anyone with a valid invitation can access this API.
    permission_classes = [permissions.AllowAny]

    def post(self, request):

        # Validate invitation and employee details.
        serializer = AcceptEmployeeInvitationSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        # Create employee account and organization membership.
        membership = serializer.save()

        return Response(
            {
                "message": "Invitation accepted successfully.",
                "employee": {
                    "user_id": membership.user.id,
                    "email": membership.user.email,
                    "organization": membership.organization.name,
                    "role": membership.role.name,
                    "membership_status": membership.status,
                }
            },
            status=status.HTTP_201_CREATED
        )

# --------------------------------------------------
# User Logout API
# --------------------------------------------------

class LogoutView(APIView):

    # Only authenticated users can log out.
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):

        # End the current Django session.
        logout(request)

        return Response(
            {
                "message": "Logout successful."
            },
            status=status.HTTP_200_OK
        )

    # --------------------------------------------------
# Current User Profile API
# --------------------------------------------------

class CurrentUserProfileView(APIView):

    # Only logged-in users can access their profile.
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):

        user = request.user

        # Get the user's active memberships.
        memberships = OrganisationMembership.objects.filter(
            user=user,
            status="active",
            organization__approval_status="approved"
        ).select_related(
            "organization",
            "role"
        )

        # Prepare organization details.
        organizations = [
            {
                "organization_id": membership.organization.id,
                "organization_name": membership.organization.name,
                "role": membership.role.name,
            }
            for membership in memberships
        ]

        return Response(
            {
                "user_id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "organizations": organizations,
            },
            status=status.HTTP_200_OK
        )


    