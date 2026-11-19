
# Import Django REST Framework tools.
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions

# Import Django session login functions.
from django.contrib.auth import login, logout

# Import Django object lookup tool.
from django.shortcuts import get_object_or_404

# Import account models.
from accounts.models import OrganisationMembership, Role

# Import organization models.
from organizations.models import Organization, Department

# Import serializers.
from accounts.serializers import (
    LoginSerializer,
    EmployeeInvitationSerializer,
    AcceptEmployeeInvitationSerializer,
)


# --------------------------------------------------
# Organization Membership Details Helper
# --------------------------------------------------

def get_membership_details(membership):

    # Get all permissions assigned to this role.
    permissions_list = [
        f"{app_label}.{codename}"
        for app_label, codename in (
            membership.role.permissions
            .select_related("content_type")
            .values_list(
                "content_type__app_label",
                "codename"
            )
        )
    ]

    # Return membership information.
    return {
        "membership_id": membership.id,
        "organization_id": membership.organization.id,
        "organization_name": membership.organization.name,
        "role": membership.role.name,
        "role_code": membership.role.code,
        "department_id": (
            membership.department.id
            if membership.department else None
        ),
        "department": (
            membership.department.name
            if membership.department else None
        ),
        "permissions": permissions_list,
    }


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
            get_membership_details(membership)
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

        # Validate invitation details.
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
                    "department": (
                        invitation.department.name
                        if invitation.department else None
                    ),
                }
            },
            status=status.HTTP_201_CREATED
        )


# --------------------------------------------------
# Accept Employee Invitation API
# --------------------------------------------------

class AcceptEmployeeInvitationView(APIView):

    permission_classes = [permissions.AllowAny]

    def post(self, request):

        # Validate invitation and employee details.
        serializer = AcceptEmployeeInvitationSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        # Create employee account and membership.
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
                    "department": (
                        membership.department.name
                        if membership.department else None
                    ),
                }
            },
            status=status.HTTP_201_CREATED
        )


# --------------------------------------------------
# User Logout API
# --------------------------------------------------

class LogoutView(APIView):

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
            "role",
            "department"
        )

        # Prepare organization details.
        organizations = [
            get_membership_details(membership)
            for membership in memberships
        ]

        return Response(
            {
                "user_id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "full_name": user.get_full_name(),
                "organizations": organizations,
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Employee List API
# --------------------------------------------------

class EmployeeListView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, organization_id):

        # Find the requested organization.
        organization = get_object_or_404(
            Organization,
            id=organization_id
        )

        # Check organization approval.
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

        # Only Business Owners can view employees.
        if not is_business_owner:
            return Response(
                {
                    "message": "Only the Business Owner can view employees."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        # Get employees belonging to this organization.
        memberships = OrganisationMembership.objects.filter(
            organization=organization
        ).exclude(
            role__code="business-owner"
        ).select_related(
            "user",
            "role",
            "department"
        ).order_by("user__first_name")

        # Prepare employee data.
        employees = []

        for membership in memberships:

            employees.append({
                "membership_id": membership.id,
                "user_id": membership.user.id,
                "first_name": membership.user.first_name,
                "last_name": membership.user.last_name,
                "full_name": membership.user.get_full_name(),
                "email": membership.user.email,
                "role": membership.role.name,
                "role_code": membership.role.code,
                "department": (
                    membership.department.name
                    if membership.department
                    else None
                ),
                "status": membership.status,
                "joined_at": membership.joined_at,
            })

        return Response(
            {
                "organization": organization.name,
                "total_employees": len(employees),
                "employees": employees,
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Employee Update API
# --------------------------------------------------

class EmployeeUpdateView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, organization_id, membership_id):

        # Get organization.
        organization = get_object_or_404(
            Organization,
            id=organization_id
        )

        # Check organization approval.
        if organization.approval_status != "approved":
            return Response(
                {"message": "This organization is not approved."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Check Business Owner permission.
        is_business_owner = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organization,
            role__code="business-owner",
            status="active"
        ).exists()

        if not is_business_owner:
            return Response(
                {"message": "Only the Business Owner can edit employees."},
                status=status.HTTP_403_FORBIDDEN
            )

        # Get employee membership.
        membership = get_object_or_404(
            OrganisationMembership.objects.select_related(
                "user", "role", "department"
            ),
            id=membership_id,
            organization=organization
        )

        # Prevent editing Business Owner membership.
        if membership.role.code == "business-owner":
            return Response(
                {
                    "message": "Business Owner details cannot be edited here."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        # Update employee role.
        if "role_id" in request.data:

            role_id = request.data.get("role_id")

            role = get_object_or_404(
                Role,
                id=role_id
            )

            # Role must be global or belong to this organization.
            if role.organization_id not in (None, organization.id):
                return Response(
                    {"message": "Invalid role for this organization."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Employees cannot be assigned Business Owner role.
            if role.code == "business-owner":
                return Response(
                    {
                        "message": "Business Owner role cannot be assigned here."
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            membership.role = role

        # Update employee department.
        if "department_id" in request.data:

            department_id = request.data.get("department_id")

            if department_id is None:
                membership.department = None

            else:
                department = get_object_or_404(
                    Department,
                    id=department_id,
                    organization=organization
                )

                if not department.is_active:
                    return Response(
                        {
                            "message": "Selected department is inactive."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                membership.department = department

        # Save updated membership.
        membership.save()

        return Response(
            {
                "message": "Employee updated successfully.",
                "employee": {
                    "membership_id": membership.id,
                    "user_id": membership.user.id,
                    "full_name": membership.user.get_full_name(),
                    "email": membership.user.email,
                    "role": membership.role.name,
                    "role_code": membership.role.code,
                    "department": (
                        membership.department.name
                        if membership.department else None
                    ),
                    "status": membership.status
                }
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Employee Status Update API
# --------------------------------------------------

class EmployeeStatusUpdateView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, organization_id, membership_id):

        organization = get_object_or_404(
            Organization,
            id=organization_id
        )

        if organization.approval_status != "approved":
            return Response(
                {"message": "This organization is not approved."},
                status=status.HTTP_403_FORBIDDEN
            )

        is_business_owner = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organization,
            role__code="business-owner",
            status="active"
        ).exists()

        if not is_business_owner:
            return Response(
                {
                    "message": "Only the Business Owner can update employee status."
                },
                status=status.HTTP_403_FORBIDDEN
            )

        membership = get_object_or_404(
            OrganisationMembership.objects.select_related(
                "user", "role", "department"
            ),
            id=membership_id,
            organization=organization
        )

        if membership.role.code == "business-owner":
            return Response(
                {
                    "message": "Business Owner status cannot be changed here."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        new_status = request.data.get("status")

        if new_status not in ["active", "suspended"]:
            return Response(
                {
                    "message": "Status must be active or suspended."
                },
                status=status.HTTP_400_BAD_REQUEST
            )

        membership.status = new_status
        membership.save(
            update_fields=["status", "updated_at"]
        )

        return Response(
            {
                "message": "Employee status updated successfully.",
                "employee": {
                    "membership_id": membership.id,
                    "full_name": membership.user.get_full_name(),
                    "email": membership.user.email,
                    "role": membership.role.name,
                    "department": (
                        membership.department.name
                        if membership.department else None
                    ),
                    "status": membership.status
                }
            },
            status=status.HTTP_200_OK
        )
