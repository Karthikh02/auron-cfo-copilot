
from accounts.models import OrganisationMembership
from rest_framework.permissions import BasePermission


def has_organisation_permission(user, organization, permission):
    """
    Check whether a user has a specific permission
    in an organisation.
    """

    # 1. Check whether the user is authenticated
    if not user or not user.is_authenticated:
        return False

    # 2. Allow platform-level Django Super Admin
    if user.is_superuser:
        return True

    # 3. Validate permission format
    try:
        app_label, codename = permission.split(".", 1)
    except (AttributeError, ValueError):
        return False

    # 4. Check active organisation membership and role permission
    return OrganisationMembership.objects.filter(
        user=user,
        organization=organization,
        status="active",
        role__permissions__codename=codename,
        role__permissions__content_type__app_label=app_label,
    ).exists()

class HasOrganisationPermission(BasePermission):

    message = "You do not have permission to access this organisation."

    def has_permission(self, request, view):

        if not request.user or not request.user.is_authenticated:
            return False

        if request.user.is_superuser:
            return True

        organization_id = view.kwargs.get("organization_id")

        if not organization_id:
            return False

        from organizations.models import Organization

        try:
            organization = Organization.objects.get(id=organization_id)
        except Organization.DoesNotExist:
            return False

        required_permission = getattr(
            view,
            "required_organisation_permission",
            None
        )

        if not required_permission:
            return False

        return has_organisation_permission(
            request.user,
            organization,
            required_permission
        )


    # Permission class for platform-level Super Admin access.
class IsPlatformSuperAdmin(BasePermission):

    # Message returned when access is denied.
    message = "Only the Platform Super Admin can perform this action."

    # Check whether the logged-in user is a Super Admin.
    def has_permission(self, request, view):

        # User must be authenticated and have Super Admin privileges.
        return (
            request.user
            and request.user.is_authenticated
            and request.user.is_superuser
        )