
# Django authentication tools
from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.hashers import check_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from datetime import timedelta

# Django REST Framework
from rest_framework import serializers

# Account models
from accounts.models import (
    OrganisationMembership,
    OrganizationInvitation,
    Role,
)

# Organization models
from organizations.models import Department, OrganizationSubscription


# --------------------------------------------------
# User Login Serializer
# --------------------------------------------------

class LoginSerializer(serializers.Serializer):

    email = serializers.CharField(trim_whitespace=True)

    password = serializers.CharField(
        write_only=True,
        style={"input_type": "password"}
    )

    def validate(self, attrs):

        identifier = attrs.get("email", "").strip()
        password = attrs.get("password")

        User = get_user_model()

        if "@" in identifier:
            user_obj = User.objects.filter(email__iexact=identifier).first()
            if not user_obj:
                user_obj = User.objects.filter(username__iexact=identifier).first()
        else:
            user_obj = User.objects.filter(username__iexact=identifier).first()
            if not user_obj:
                user_obj = User.objects.filter(email__iexact=identifier).first()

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

        if not memberships.exists() and not user.is_superuser:
            raise serializers.ValidationError(
                "Your organization is not approved or you do not have an active membership."
            )

        if not user.is_superuser:
            demo_subscriptions = OrganizationSubscription.objects.filter(
                organization_id__in=memberships.values("organization_id"),
                plan="demo",
            )
            now = timezone.now()
            for subscription in demo_subscriptions:
                demo_expiry = subscription.started_at + timedelta(days=7)
                if subscription.expires_at:
                    demo_expiry = min(demo_expiry, subscription.expires_at)
                if demo_expiry <= now:
                    raise serializers.ValidationError(
                        "Your 7-day demo has ended. Choose a plan to continue using Auron CFO Copilot. "
                        "Upgrade today to keep your workspace and financial tools available."
                    )

        attrs["user"] = user
        attrs["memberships"] = memberships

        return attrs


# --------------------------------------------------
# Employee Invitation Serializer
# --------------------------------------------------

class EmployeeInvitationSerializer(serializers.Serializer):

    email = serializers.EmailField()

    role_id = serializers.PrimaryKeyRelatedField(
        queryset=Role.objects.all(),
        source="role"
    )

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

        # Validate role organization.
        if (
            role.organization_id is not None
            and role.organization_id != organization.id
        ):
            raise serializers.ValidationError(
                "You cannot assign a role from another organization."
            )

        # Prevent Business Owner role assignment.
        if role.code == "business-owner":
            raise serializers.ValidationError(
                "You cannot invite an employee with the Business Owner role."
            )

        # Validate department.
        if department and department.organization_id != organization.id:
            raise serializers.ValidationError(
                "You cannot assign a department from another organization."
            )

        User = get_user_model()

        existing_user = User.objects.filter(
            email__iexact=email
        ).first()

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

    token = serializers.UUIDField()

    otp = serializers.RegexField(
        regex=r"^[0-9]{6}$",
        min_length=6,
        max_length=6,
        write_only=True,
        error_messages={
            "invalid": "Enter a valid six-digit OTP."
        }
    )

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

        # Find invitation.
        invitation = OrganizationInvitation.objects.filter(
            token=attrs["token"]
        ).select_related(
            "organization",
            "role",
            "department"
        ).first()

        if not invitation:
            raise serializers.ValidationError(
                "Invalid invitation."
            )

        if invitation.status != "pending":
            raise serializers.ValidationError(
                "Invitation is no longer available."
            )

        if invitation.expires_at <= timezone.now():
            raise serializers.ValidationError(
                "Invitation has expired."
            )

        if invitation.organization.approval_status != "approved":
            raise serializers.ValidationError(
                "Organization is not approved."
            )

        # Validate invitation OTP every time.
        if not invitation.otp_hash:
            raise serializers.ValidationError(
                "Invitation OTP is unavailable. Please request a new invitation."
            )

        if (
            not invitation.otp_expires_at
            or invitation.otp_expires_at <= timezone.now()
        ):
            raise serializers.ValidationError(
                "Invitation OTP has expired."
            )

        if invitation.otp_attempts >= 5:
            raise serializers.ValidationError(
                "Maximum OTP attempts exceeded."
            )

        if not check_password(
            attrs["otp"],
            invitation.otp_hash
        ):

            invitation.otp_attempts += 1

            invitation.save(
                update_fields=["otp_attempts"]
            )

            raise serializers.ValidationError(
                "Invalid invitation OTP."
            )

        User = get_user_model()

        user = User.objects.filter(
            email__iexact=invitation.email
        ).first()

        # Existing account validation.
        if user:

            authenticated_user = authenticate(
                username=user.get_username(),
                password=attrs["password"]
            )

            if not authenticated_user or not user.is_active:
                raise serializers.ValidationError(
                    "Invalid existing account password."
                )

        else:

            # Validate new account password.
            try:
                validate_password(attrs["password"])
            except DjangoValidationError as error:
                raise serializers.ValidationError({
                    "password": list(error.messages)
                })

        attrs["invitation"] = invitation
        attrs["existing_user"] = user

        return attrs

    # Create employee account and membership.
    @transaction.atomic
    def create(self, validated_data):

        User = get_user_model()

        # Lock invitation to prevent simultaneous acceptance.
        invitation = OrganizationInvitation.objects.select_for_update().get(
            id=validated_data["invitation"].id
        )

        if invitation.status != "pending":
            raise serializers.ValidationError(
                "Invitation has already been used."
            )

        if invitation.expires_at <= timezone.now():
            raise serializers.ValidationError(
                "Invitation has expired."
            )

        if (
            not invitation.otp_expires_at
            or invitation.otp_expires_at <= timezone.now()
        ):
            raise serializers.ValidationError(
                "Invitation OTP has expired."
            )

        if invitation.otp_attempts >= 5:
            raise serializers.ValidationError(
                "Maximum OTP attempts exceeded."
            )

        # Verify OTP again before accepting.
        if not check_password(
            validated_data["otp"],
            invitation.otp_hash
        ):
            raise serializers.ValidationError(
                "Invalid invitation OTP."
            )

        user = User.objects.filter(
            email__iexact=invitation.email
        ).first()

        if user:

            if not user.is_active:
                raise serializers.ValidationError(
                    "This user account is inactive."
                )

            authenticated_user = authenticate(
                username=user.get_username(),
                password=validated_data["password"]
            )

            if not authenticated_user:
                raise serializers.ValidationError(
                    "Invalid existing account password."
                )

        else:

            user = User.objects.create_user(
                username=invitation.email,
                email=invitation.email,
                password=validated_data["password"],
                first_name=validated_data.get("first_name", ""),
                last_name=validated_data.get("last_name", "")
            )

        # Create active organization membership.
        membership = OrganisationMembership.objects.create(
            user=user,
            organization=invitation.organization,
            role=invitation.role,
            department=invitation.department,
            invited_by=invitation.invited_by,
            status="active",
            joined_at=timezone.now()
        )

        # Mark invitation as accepted.
        invitation.status = "accepted"
        invitation.accepted_at = timezone.now()
        invitation.otp_hash = ""
        invitation.otp_verified_at = timezone.now()

        invitation.save(
            update_fields=[
                "status",
                "accepted_at",
                "otp_hash",
                "otp_verified_at"
            ]
        )

        return membership
