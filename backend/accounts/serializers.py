
# Import Django authentication tools.
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction

# Import Django timezone and timedelta.
from django.utils import timezone
from datetime import timedelta

# Import Django REST Framework serializers.
from rest_framework import serializers

# Import account models.
from accounts.models import (
    OrganisationMembership,
    OrganizationInvitation,
    Role,
)

# Import organization models.
from organizations.models import Department


# --------------------------------------------------
# User Login Serializer
# --------------------------------------------------

class LoginSerializer(serializers.Serializer):

    email = serializers.EmailField()

    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"}
    )

    def validate(self, attrs):

        email = attrs.get("email")
        password = attrs.get("password")

        User = get_user_model()

        user_obj = User.objects.filter(
            email__iexact=email
        ).first()

        if not user_obj:
            raise serializers.ValidationError(
                "Invalid email or password."
            )

        user = authenticate(
            request=self.context.get("request"),
            username=user_obj.get_username(),
            password=password
        )

        if not user:
            raise serializers.ValidationError(
                "Invalid email or password."
            )

        if not user.is_active:
            raise serializers.ValidationError(
                "This user account is inactive."
            )

        memberships = OrganisationMembership.objects.filter(
            user=user,
            status="active",
            organization__approval_status="approved"
        ).select_related(
            "organization",
            "role",
            "department"
        )

        if not memberships.exists():
            raise serializers.ValidationError(
                "Your organization is not approved or you do not have an active membership."
            )

        attrs["user"] = user
        attrs["memberships"] = memberships

        return attrs


# --------------------------------------------------
# Employee Invitation Serializer
# --------------------------------------------------

class EmployeeInvitationSerializer(serializers.Serializer):

    # Employee email address.
    email = serializers.EmailField()

    # Selected employee role.
    role_id = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(),
        source="role"
    )

    # Selected employee department.
    department_id = serializers.PrimaryKeyRelatedField(
        queryset=Department.objects.all(),
        source="department",
        required=False,
        allow_null=True
    )

    def validate(self, attrs):

        email = attrs["email"].lower()
        organization = self.context["organization"]
        role = attrs["role"]
        department = attrs.get("department")

        # Check whether role belongs to this organization
        # or is a global system role.
        if (
            role.organization_id is not None
            and role.organization_id != organization.id
        ):
            raise serializers.ValidationError(
                "You cannot assign a role from another organization."
            )

        # Prevent assigning Business Owner privileges.
        if role.code == "business-owner":
            raise serializers.ValidationError(
                "You cannot invite an employee with the Business Owner role."
            )

        # Validate selected department.
        if department and department.organization_id != organization.id:
            raise serializers.ValidationError(
                "You cannot assign a department from another organization."
            )

        User = get_user_model()

        # Check whether this email already belongs to a user.
        existing_user = User.objects.filter(
            email__iexact=email
        ).first()

        # Check whether the user is already a member.
        if existing_user:

            already_member = OrganisationMembership.objects.filter(
                user=existing_user,
                organization=organization
            ).exists()

            if already_member:
                raise serializers.ValidationError(
                    "This employee is already a member of your organization."
                )

        # Prevent duplicate pending invitations.
        pending_invitation = OrganizationInvitation.objects.filter(
            organization=organization,
            email__iexact=email,
            status="pending"
        ).exists()

        if pending_invitation:
            raise serializers.ValidationError(
                "A pending invitation already exists for this email."
            )

        attrs["email"] = email

        return attrs

    # Create and save the invitation.
    def create(self, validated_data):

        organization = self.context["organization"]
        invited_by = self.context["request"].user

        invitation = OrganizationInvitation.objects.create(
            organization=organization,
            email=validated_data["email"],
            role=validated_data["role"],
            department=validated_data.get("department"),
            invited_by=invited_by,
            expires_at=timezone.now() + timedelta(days=7)
        )

        return invitation


# --------------------------------------------------
# Accept Employee Invitation Serializer
# --------------------------------------------------

class AcceptEmployeeInvitationSerializer(serializers.Serializer):

    # Invitation token received through the invitation link.
    token = serializers.UUIDField()

    # Employee account password.
    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"}
    )

    first_name = serializers.CharField(
        required=False,
        allow_blank=True
    )

    last_name = serializers.CharField(
        required=False,
        allow_blank=True
    )

    def validate(self, attrs):

        token = attrs["token"]

        # Find the invitation.
        invitation = OrganizationInvitation.objects.filter(
            token=token
        ).select_related(
            "organization",
            "role",
            "department"
        ).first()

        if not invitation:
            raise serializers.ValidationError(
                "Invalid invitation link."
            )

        # Check invitation status.
        if invitation.status != "pending":
            raise serializers.ValidationError(
                "This invitation is no longer available."
            )

        # Check invitation expiry.
        if invitation.expires_at <= timezone.now():
            raise serializers.ValidationError(
                "This invitation has expired."
            )

        # Check organization approval.
        if invitation.organization.approval_status != "approved":
            raise serializers.ValidationError(
                "This organization is not approved."
            )

        User = get_user_model()

        # Find an existing account using the invited email.
        user = User.objects.filter(
            email__iexact=invitation.email
        ).first()

        if user:

            # Existing users must verify their password.
            authenticated_user = authenticate(
                username=user.get_username(),
                password=attrs["password"]
            )

            if not authenticated_user or not user.is_active:
                raise serializers.ValidationError(
                    "Invalid account password."
                )

            attrs["existing_user"] = user

        else:

            # Validate password for a new account.
            validate_password(attrs["password"])

            attrs["existing_user"] = None

        attrs["invitation"] = invitation

        return attrs

    # Create employee account and membership safely.
    @transaction.atomic
    def create(self, validated_data):

        User = get_user_model()

        # Lock the invitation while processing acceptance.
        invitation = OrganizationInvitation.objects.select_for_update().get(
            id=validated_data["invitation"].id
        )

        # Recheck invitation status inside the transaction.
        if invitation.status != "pending":
            raise serializers.ValidationError(
                "This invitation has already been used."
            )

        # Recheck invitation expiry.
        if invitation.expires_at <= timezone.now():
            raise serializers.ValidationError(
                "This invitation has expired."
            )

        # Recheck organization approval.
        if invitation.organization.approval_status != "approved":
            raise serializers.ValidationError(
                "This organization is not approved."
            )

        user = validated_data["existing_user"]

        # Create a new employee account if necessary.
        if not user:

            user = User.objects.create_user(
                username=invitation.email,
                email=invitation.email,
                password=validated_data["password"],
                first_name=validated_data.get("first_name", ""),
                last_name=validated_data.get("last_name", "")
            )

        # Create organization membership with department.
        membership = OrganisationMembership.objects.create(
            user=user,
            organization=invitation.organization,
            role=invitation.role,
            department=invitation.department,
            status="active"
        )

        # Mark invitation as accepted.
        invitation.status = "accepted"
        invitation.accepted_at = timezone.now()

        invitation.save(
            update_fields=["status", "accepted_at"]
        )

        return membership
