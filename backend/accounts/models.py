
from django.db import models
from django.conf import settings
from django.contrib.auth.models import Permission
import uuid

from organizations.models import Organization


# --------------------------------------------------
# Role Model
# --------------------------------------------------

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


# --------------------------------------------------
# Organization Membership Model
# --------------------------------------------------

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


# --------------------------------------------------
# Organization Invitation Model
# --------------------------------------------------

class OrganizationInvitation(models.Model):

    INVITATION_STATUS = [
        ("pending", "Pending"),
        ("accepted", "Accepted"),
        ("expired", "Expired"),
        ("cancelled", "Cancelled"),
    ]

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="invitations"
    )

    email = models.EmailField()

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

    # Unique invitation token.
    token = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    # Hashed invitation OTP.
    otp_hash = models.CharField(
        max_length=256,
        blank=True
    )

    # Invitation OTP expiry.
    otp_expires_at = models.DateTimeField(
        null=True,
        blank=True
    )

    # Maximum OTP attempts tracking.
    otp_attempts = models.PositiveSmallIntegerField(
        default=0
    )

    # OTP verification timestamp.
    otp_verified_at = models.DateTimeField(
        null=True,
        blank=True
    )

    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="sent_organization_invitations"
    )

    status = models.CharField(
        max_length=20,
        choices=INVITATION_STATUS,
        default="pending"
    )

    expires_at = models.DateTimeField()

    accepted_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.email} - {self.organization.name}"


# --------------------------------------------------
# Login OTP Challenge Model
# --------------------------------------------------

class LoginOTPChallenge(models.Model):

    id = models.UUIDField(
        primary_key=True,
        default=uuid.uuid4,
        editable=False
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="login_otp_challenges"
    )

    # Hashed login OTP.
    otp_hash = models.CharField(max_length=256)

    # Login OTP expiry.
    expires_at = models.DateTimeField()

    # Failed verification attempts.
    attempts = models.PositiveSmallIntegerField(default=0)

    # Number of times login OTP has been resent.
    resend_count = models.PositiveSmallIntegerField(default=0)

# Time when the OTP was last sent or resent.
    last_sent_at = models.DateTimeField(
        null=True,
        blank=True
    )

    # Whether OTP has already been used.
    is_verified = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)


    def __str__(self):
        return f"Login OTP - {self.user.email}"


class PasswordResetOTPChallenge(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="password_reset_otp_challenges",
    )
    otp_hash = models.CharField(max_length=256)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    is_verified = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Password reset OTP - {self.user.email}"
