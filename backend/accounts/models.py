
from django.db import models
from django.conf import settings
from django.contrib.auth.models import Permission
from organizations.models import Organization


class Role(models.Model):

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name='roles'
    )

    name = models.CharField(max_length=100)
    code = models.SlugField(max_length=100)
    description = models.TextField(blank=True)

    permissions = models.ManyToManyField(
        Permission,
        blank=True,
        related_name='auron_roles'
    )

    is_system_role = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['name'],
                condition=models.Q(organization__isnull=True),
                name='unique_global_role_name'
            ),
            models.UniqueConstraint(
                fields=['code'],
                condition=models.Q(organization__isnull=True),
                name='unique_global_role_code'
            ),
            models.UniqueConstraint(
                fields=['organization', 'name'],
                condition=models.Q(organization__isnull=False),
                name='unique_org_role_name'
            ),
            models.UniqueConstraint(
                fields=['organization', 'code'],
                condition=models.Q(organization__isnull=False),
                name='unique_org_role_code'
            ),
        ]

    def __str__(self):
        return self.name


class OrganisationMembership(models.Model):

    MEMBERSHIP_STATUS = [
        ('invited', 'Invited'),
        ('active', 'Active'),
        ('suspended', 'Suspended'),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='organisation_memberships'
    )

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name='memberships'
    )

    role = models.ForeignKey(
        Role,
        on_delete=models.PROTECT,
        related_name='memberships'
    )
    # Assign employee to a department
    department = models.ForeignKey(
        "organizations.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="memberships"
    )

    status = models.CharField(
        max_length=20,
        choices=MEMBERSHIP_STATUS,
        default='invited'
    )

    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='sent_organisation_invitations'
    )

    joined_at = models.DateTimeField(null=True, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=['user', 'organization'],
                name='unique_user_organisation_membership'
            )
        ]

    def __str__(self):
        return f"{self.user} - {self.organization.name}"



# Import UUID for generating unique invitation tokens.
import uuid

# Import Django timezone utilities.
from django.utils import timezone

# Model for employee invitations.
class OrganizationInvitation(models.Model):

    # Invitation status choices.
    INVITATION_STATUS = [
        ("pending", "Pending"),
        ("accepted", "Accepted"),
        ("expired", "Expired"),
        ("cancelled", "Cancelled"),
    ]

    # Organization to which the employee is invited.
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="invitations"
    )

    # Email address of the invited employee.
    email = models.EmailField()

    # Role assigned to the employee.
    role = models.ForeignKey(
        Role,
        on_delete=models.PROTECT,
        related_name="invitations"
    )
    department = models.ForeignKey(
        "organizations.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invitations"
    )

    # Unique token used to accept the invitation.
    token = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    # User who sent the invitation.
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sent_organization_invitations"
    )

    # Current invitation status.
    status = models.CharField(
        max_length=20,
        choices=INVITATION_STATUS,
        default="pending"
    )

    # Invitation expiry date and time.
    expires_at = models.DateTimeField()

    # Date and time when invitation was accepted.
    accepted_at = models.DateTimeField(
        null=True,
        blank=True
    )

    # Record creation date and time.
    created_at = models.DateTimeField(auto_now_add=True)

    # Record last update date and time.
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.email} - {self.organization.name}"
