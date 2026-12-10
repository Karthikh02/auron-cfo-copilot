
# Import Django REST Framework tools.
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from imports.models import FinancialImport

# Import Django session login functions.
from django.contrib.auth import login, logout

# Import Django object lookup tool.
from django.shortcuts import get_object_or_404

# Import account models.

# Python imports
import secrets
from datetime import timedelta
from uuid import UUID

# Django configuration and utilities
from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.auth import login, logout
from django.contrib.auth.hashers import make_password, check_password
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

# Django REST Framework
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated

# Account models
from accounts.models import (
    OrganisationMembership,
    Role,
    OrganizationInvitation,
    LoginOTPChallenge,
    PasswordResetOTPChallenge,
)

# Organization models
from organizations.models import (
    Organization,
    Department,
    OrganizationFinancialSettings,
    Branch,
    FinancialAccount,
    OpeningBalance,
    TransactionCategory,
    DemoAccountSetup,
)

# Import models
from imports.models import FinancialImport

# Account serializers
from accounts.serializers import (
    LoginSerializer,
    EmployeeInvitationSerializer,
    AcceptEmployeeInvitationSerializer,
)

# --------------------------------------------------
# Organization Membership Details Helper
# --------------------------------------------------

def get_membership_details(membership, request):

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

    organization = membership.organization

    # Get the absolute organization logo URL.
    logo_url = (
        request.build_absolute_uri(organization.logo.url)
        if organization.logo
        else None
    )

    is_owner = (
        membership.role.code == "business-owner"
        or organization.primary_administrator_id == membership.user_id
    )

    # Return membership information.
    return {
        "membership_id": membership.id,
        "organization_id": organization.id,
        "organization_name": organization.name,
        "logo_url": logo_url,
        "approval_status": organization.approval_status,
        "role": membership.role.name,
        "role_code": membership.role.code,
        "is_owner": is_owner,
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

class DemoAccountSetupView(APIView):
    permission_classes = [permissions.AllowAny]

    def get_setup(self, token):
        try:
            parsed_token = UUID(str(token))
        except (ValueError, TypeError, AttributeError):
            return None, Response(
                {"error": "Invalid setup link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            setup = DemoAccountSetup.objects.select_related(
                "user",
                "organization",
            ).get(token=parsed_token)
        except DemoAccountSetup.DoesNotExist:
            return None, Response(
                {"error": "This setup link is invalid or has been replaced."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if setup.completed_at:
            return None, Response(
                {"error": "Workspace setup has already been completed."},
                status=status.HTTP_409_CONFLICT,
            )
        if setup.expires_at <= timezone.now():
            return None, Response(
                {"error": "This setup link has expired. Ask the administrator to resend it."},
                status=status.HTTP_410_GONE,
            )
        return setup, None

    def get(self, request, token):
        setup, error_response = self.get_setup(token)
        if error_response:
            return error_response
        return Response(
            {
                "email": setup.user.email,
                "organization_name": setup.organization.name,
                "requires_password_setup": setup.requires_password_setup,
                "expires_at": setup.expires_at,
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request, token):
        try:
            parsed_token = UUID(str(token))
        except (ValueError, TypeError, AttributeError):
            return Response(
                {"error": "Invalid setup link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            try:
                setup = DemoAccountSetup.objects.select_for_update().select_related(
                    "user",
                    "organization",
                ).get(token=parsed_token)
            except DemoAccountSetup.DoesNotExist:
                return Response(
                    {"error": "This setup link is invalid or has been replaced."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if setup.completed_at:
                return Response(
                    {"error": "Workspace setup has already been completed."},
                    status=status.HTTP_409_CONFLICT,
                )
            if setup.expires_at <= timezone.now():
                return Response(
                    {"error": "This setup link has expired. Ask the administrator to resend it."},
                    status=status.HTTP_410_GONE,
                )

            membership = OrganisationMembership.objects.select_for_update().filter(
                user=setup.user,
                organization=setup.organization,
            ).first()
            if not membership:
                return Response(
                    {"error": "The workspace membership is missing. Contact support."},
                    status=status.HTTP_409_CONFLICT,
                )

            if setup.requires_password_setup:
                password = request.data.get("password")
                if not isinstance(password, str) or not password:
                    return Response(
                        {"password": ["A password is required."]},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                try:
                    validate_password(password, user=setup.user)
                except DjangoValidationError as exc:
                    return Response(
                        {"password": exc.messages},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                setup.user.set_password(password)
                setup.user.is_active = True
                setup.user.save(update_fields=["password", "is_active"])

            membership.status = "active"
            membership.joined_at = timezone.now()
            membership.save(update_fields=["status", "joined_at", "updated_at"])
            setup.completed_at = timezone.now()
            setup.save(update_fields=["completed_at"])

        return Response(
            {
                "message": "Workspace setup is complete. Sign in with your email and password.",
                "email": setup.user.email,
            },
            status=status.HTTP_200_OK,
        )


class LoginView(APIView):

    permission_classes = [permissions.AllowAny]

    def post(self, request):

        serializer = LoginSerializer(
            data=request.data,
            context={"request": request}
        )

        serializer.is_valid(raise_exception=True)

        user = serializer.validated_data["user"]

        # Invalidate previous unused login challenges.
        LoginOTPChallenge.objects.filter(
            user=user,
            is_verified=False
        ).delete()

        # Generate login OTP.
        otp = f"{secrets.randbelow(1000000):06d}"

        current_time = timezone.now()

        challenge = LoginOTPChallenge.objects.create(
            user=user,
            otp_hash=make_password(otp),
            expires_at=current_time + timedelta(minutes=5),
            last_sent_at=current_time
        )

        try:

            send_mail(
                "Auron CFO Copilot Login Verification",
                f"""
Hello {user.get_full_name() or user.email},

Your login verification code is:

{otp}

This code is valid for 5 minutes.

If you did not request this login, please ignore this email.

Auron CFO Copilot Team
""",
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False
            )

        except Exception:

            challenge.delete()

            return Response(
                {"message": "Unable to send login verification email."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response(
            {
                "message": "Password verified. OTP sent to your email.",
                "otp_required": True,
                "challenge_id": str(challenge.id),
                "email": user.email
            },
            status=status.HTTP_200_OK
        )


class PasswordResetRequestOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get("email", "")
        if not isinstance(email, str) or not email.strip():
            return Response({"message": "Enter a valid email address."}, status=status.HTTP_400_BAD_REQUEST)

        from django.contrib.auth import get_user_model
        User = get_user_model()
        user = User.objects.filter(email__iexact=email.strip()).first()
        # Keep the response identical for unknown and inactive accounts.
        if not user or not user.is_active:
            return Response({"message": "If an active account exists for that email, a verification code has been sent."})

        PasswordResetOTPChallenge.objects.filter(user=user, is_verified=False).delete()
        otp = f"{secrets.randbelow(1000000):06d}"
        challenge = PasswordResetOTPChallenge.objects.create(
            user=user,
            otp_hash=make_password(otp),
            expires_at=timezone.now() + timedelta(minutes=10),
        )
        try:
            send_mail(
                "Auron CFO Copilot Password Reset",
                f"Your password reset code is {otp}. It is valid for 10 minutes. If you did not request this, ignore this email.",
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False,
            )
        except Exception:
            challenge.delete()
            return Response({"message": "Unable to send the verification email. Please try again later."}, status=status.HTTP_503_SERVICE_UNAVAILABLE)

        return Response({"message": "A verification code has been sent if the account exists.", "challenge_id": str(challenge.id)})


class PasswordResetVerifyOTPView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        challenge_id = request.data.get("challenge_id")
        otp = str(request.data.get("otp", ""))
        if not challenge_id or not otp.isdigit() or len(otp) != 6:
            return Response({"message": "Enter the six-digit verification code."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            challenge = PasswordResetOTPChallenge.objects.select_for_update().filter(id=challenge_id).first()
            if not challenge or challenge.is_verified or challenge.expires_at <= timezone.now():
                return Response({"message": "This verification code is invalid or expired. Request a new one."}, status=status.HTTP_400_BAD_REQUEST)
            if challenge.attempts >= 5:
                return Response({"message": "Too many attempts. Request a new code."}, status=status.HTTP_429_TOO_MANY_REQUESTS)
            if not check_password(otp, challenge.otp_hash):
                challenge.attempts += 1
                challenge.save(update_fields=["attempts"])
                return Response({"message": "Incorrect verification code."}, status=status.HTTP_400_BAD_REQUEST)
            challenge.is_verified = True
            challenge.save(update_fields=["is_verified"])
        return Response({"message": "Code verified. You can now choose a new password."})


class PasswordResetCompleteView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        challenge_id = request.data.get("challenge_id")
        password = request.data.get("password")
        confirm_password = request.data.get("confirm_password")
        if not isinstance(password, str) or not password or password != confirm_password:
            return Response({"message": "Passwords are required and must match."}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            challenge = PasswordResetOTPChallenge.objects.select_for_update().select_related("user").filter(id=challenge_id, is_verified=True).first()
            if not challenge or challenge.expires_at <= timezone.now():
                return Response({"message": "Verification expired. Request a new code."}, status=status.HTTP_400_BAD_REQUEST)
            try:
                validate_password(password, user=challenge.user)
            except DjangoValidationError as exc:
                return Response({"message": " ".join(exc.messages)}, status=status.HTTP_400_BAD_REQUEST)
            challenge.user.set_password(password)
            challenge.user.save(update_fields=["password"])
            challenge.delete()
            PasswordResetOTPChallenge.objects.filter(user=challenge.user).delete()
        return Response({"message": "Your password has been changed. Please sign in with your new password."})
# --------------------------------------------------
# Employee Invitation API
# --------------------------------------------------
class EmployeeInvitationView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, organization_id):

        organization = get_object_or_404(
            Organization,
            id=organization_id
        )

        if organization.approval_status != "approved":
            return Response(
                {"message": "Organization is not approved."},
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
                {"message": "Only Business Owner can invite employees."},
                status=status.HTTP_403_FORBIDDEN
            )

        from organizations.subscriptions import check_resource_limit
        check_resource_limit(organization, "users")

        serializer = EmployeeInvitationSerializer(
            data=request.data,
            context={
                "request": request,
                "organization": organization,
            }
        )

        serializer.is_valid(raise_exception=True)

        invitation = serializer.save()

# Generate a six-digit OTP.
        otp = f"{secrets.randbelow(1000000):06d}"

# Invitation and OTP expire together after 48 hours.
        invitation_expiry = timezone.now() + timedelta(hours=48)

        invitation.expires_at = invitation_expiry
        invitation.otp_hash = make_password(otp)
        invitation.otp_expires_at = invitation_expiry

        invitation.save(
            update_fields=[
            "expires_at",
            "otp_hash",
            "otp_expires_at"
            ]
        )

        frontend_url = settings.FRONTEND_URL.rstrip("/")

        invitation_link = (
            f"{frontend_url}/accept-invitation/{invitation.token}"
        )

        subject = "You're invited to Auron CFO Copilot"

        message = f"""
Hello,

You have been invited to join {organization.name}
on Auron CFO Copilot.

Your assigned role: {invitation.role.name}

Your invitation verification code is:

{otp}

Your invitation link:

{invitation_link}

Your invitation verification code is valid for 48 hours.

Your invitation link expires in 48 hours.

Please do not share this code with anyone.

Regards,
Auron CFO Copilot Team
"""

        try:

            send_mail(
                subject,
                message,
                settings.DEFAULT_FROM_EMAIL,
                [invitation.email],
                fail_silently=False
            )

        except Exception:
            invitation.status = "cancelled"
            invitation.save(update_fields=["status"])

            return Response(
                {
                    "message": "Invitation created, but email delivery failed. Please check email configuration."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response(
            {
                "message": "Invitation created and email sent successfully.",
                "invitation_id": invitation.id,
                "email": invitation.email,
                "status": invitation.status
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
        get_membership_details(membership, request)
        for membership in memberships
        ]

        return Response(
            {
                "user_id": user.id,
                "email": user.email,
                "first_name": user.first_name,
                "last_name": user.last_name,
                "full_name": user.get_full_name(),
                "is_superuser": user.is_superuser,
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



class OnboardingProgressView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # Get organization ID from the query parameters.
        organization_id = request.query_params.get("organization_id")

        if not organization_id:
            return Response(
                {"message": "organization_id is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Validate organization ID.
        try:
            organization_id = int(organization_id)
        except (ValueError, TypeError):
            return Response(
                {"message": "Invalid organization_id."},
                status=status.HTTP_400_BAD_REQUEST
            )

        # Verify that the logged-in user belongs to this organization.
        membership = OrganisationMembership.objects.filter(
            user=request.user,
            organization_id=organization_id,
            status="active",
            organization__approval_status="approved"
        ).select_related(
            "organization"
        ).first()

        if not membership:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        organization = membership.organization

        # Check organization financial settings.
        settings_record = OrganizationFinancialSettings.objects.filter(
            organization=organization
        ).first()

        # Check active employees.
        has_employees = OrganisationMembership.objects.filter(
            organization=organization,
            status="active"
        ).exclude(
            role__code="business-owner"
        ).exists()

        # Check active branches.
        has_branches = Branch.objects.filter(
            organization=organization,
            is_active=True
        ).exists()

        # Check active departments.
        has_departments = Department.objects.filter(
            organization=organization,
            is_active=True
        ).exists()

        # Check active financial accounts.
        has_accounts = FinancialAccount.objects.filter(
            organization=organization,
            is_active=True
        ).exists()

        # Check opening balances.
        has_opening_balance = OpeningBalance.objects.filter(
            financial_account__organization=organization
        ).exists()

        # Check active revenue categories.
        has_revenue_category = TransactionCategory.objects.filter(
            organization=organization,
            category_type="revenue",
            is_active=True
        ).exists()

        # Check active expense categories.
        has_expense_category = TransactionCategory.objects.filter(
            organization=organization,
            category_type="expense",
            is_active=True
        ).exists()

        # Check for a successful financial import.
        has_successful_import = FinancialImport.objects.filter(
            organization=organization,
            status="completed",
            successful_rows__gt=0
        ).exists()

        # Build onboarding checklist.
        checklist = [

            {
                "key": "organization_details",
                "title": "Organisation name and business type",
                "completed": bool(
                    organization.name and organization.business_type
                )
            },

            {
                "key": "industry_country",
                "title": "Industry and country",
                "completed": bool(
                    organization.industry and organization.country
                )
            },

            {
                "key": "currency_financial_year",
                "title": "Base currency and financial year",
                "completed": bool(
                    organization.base_currency
                    and organization.financial_year_start
                )
            },

            {
                "key": "timezone_reporting",
                "title": "Time zone and reporting preferences",
                "completed": bool(
                    organization.timezone
                    and settings_record
                    and settings_record.report_frequency
                    and settings_record.report_format
                )
            },

            {
                "key": "employees",
                "title": "Employees",
                "completed": has_employees
            },

            {
                "key": "branches_departments",
                "title": "Branches and departments",
                "completed": has_branches and has_departments
            },

            {
                "key": "organization_logo",
                "title": "Organisation logo",
                "completed": bool(organization.logo)
            },

            {
                "key": "admin_finance_contact",
                "title": "Primary administrator and finance contact",
                "completed": bool(
                    organization.primary_administrator_id
                    and organization.finance_contact
                )
            },

            {
                "key": "financial_accounts",
                "title": "Bank and cash accounts",
                "completed": has_accounts
            },

            {
                "key": "opening_balances",
                "title": "Opening balances",
                "completed": has_opening_balance
            },

            {
                "key": "transaction_categories",
                "title": "Revenue and expense categories",
                "completed": (
                    has_revenue_category
                    and has_expense_category
                )
            },

            {
                "key": "payroll_payment_settings",
                "title": "Payroll frequency and payment terms",
                "completed": bool(
                    settings_record
                    and settings_record.payroll_frequency
                    and settings_record.customer_payment_terms
                    and settings_record.supplier_payment_terms
                )
            },

            {
                "key": "financial_import",
                "title": "First successful financial import",
                "completed": has_successful_import
            }

        ]

        # Calculate onboarding progress.
        total_items = len(checklist)

        completed_items = sum(
            1 for item in checklist
            if item["completed"]
        )

        percentage = round(
            (completed_items / total_items) * 100
        ) if total_items else 0

        # Return onboarding progress.
        return Response(
            {
                "organization_id": organization.id,
                "organization_name": organization.name,
                "completed_items": completed_items,
                "total_items": total_items,
                "progress_percentage": percentage,
                "checklist": checklist
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# Resend Login OTP API
# --------------------------------------------------

class ResendLoginOTPView(APIView):

    permission_classes = [permissions.AllowAny]

    def post(self, request):

        challenge_id = request.data.get("challenge_id")

        if not challenge_id:
            return Response(
                {"message": "Challenge ID is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        current_time = timezone.now()

        # Lock the challenge to avoid simultaneous resend requests.
        with transaction.atomic():

            challenge = (
                LoginOTPChallenge.objects
                .select_for_update()
                .select_related("user")
                .filter(id=challenge_id)
                .first()
            )

            if not challenge:
                return Response(
                    {"message": "Invalid login challenge."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if challenge.is_verified:
                return Response(
                    {"message": "Login is already verified."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            # The resend window is 15 minutes from the original login request.
            resend_deadline = challenge.created_at + timedelta(minutes=15)

            if current_time >= resend_deadline:
                return Response(
                    {
                        "message": (
                            "Login session expired. Please log in again."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Allow a maximum of three resends.
            if challenge.resend_count >= 3:
                return Response(
                    {"message": "Maximum OTP resend limit reached."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )

            # Require 60 seconds between OTP sends.
            if (
                challenge.last_sent_at
                and current_time < (
                    challenge.last_sent_at + timedelta(seconds=60)
                )
            ):
                return Response(
                    {
                        "message": (
                            "Please wait 60 seconds before requesting "
                            "another OTP."
                        )
                    },
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )

            # Replace the hash so the previous OTP becomes invalid.
            otp = f"{secrets.randbelow(1000000):06d}"
            challenge.otp_hash = make_password(otp)
            challenge.expires_at = current_time + timedelta(minutes=5)
            challenge.attempts = 0
            challenge.resend_count += 1
            challenge.last_sent_at = current_time

            challenge.save(
                update_fields=[
                    "otp_hash",
                    "expires_at",
                    "attempts",
                    "resend_count",
                    "last_sent_at"
                ]
            )

            user = challenge.user

        # Send the replacement OTP after saving the new hash.
        try:
            send_mail(
                "Auron CFO Copilot - New Login OTP",
                f"""
Hello {user.get_full_name() or user.email},

Your new login verification code is:

{otp}

This code is valid for 5 minutes.
Your previous login verification code is no longer valid.

Auron CFO Copilot Team
""",
                settings.DEFAULT_FROM_EMAIL,
                [user.email],
                fail_silently=False
            )

        except Exception:
            # Do not leave an OTP active if email delivery failed.
            challenge.expires_at = timezone.now()
            challenge.save(update_fields=["expires_at"])

            return Response(
                {"message": "Unable to send OTP. Please try again later."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE
            )

        return Response(
            {
                "message": "A new OTP has been sent to your email.",
                "challenge_id": str(challenge.id),
                "email": user.email
            },
            status=status.HTTP_200_OK
        )


class VerifyLoginOTPView(APIView):

    permission_classes = [permissions.AllowAny]

    def post(self, request):

        challenge_id = request.data.get("challenge_id")
        otp = request.data.get("otp")

        if not challenge_id or not otp:
            return Response(
                {"message": "Challenge ID and OTP are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if not str(otp).isdigit() or len(str(otp)) != 6:
            return Response(
                {"message": "Enter a valid six-digit OTP."},
                status=status.HTTP_400_BAD_REQUEST
            )

        with transaction.atomic():

            challenge = LoginOTPChallenge.objects.select_for_update().filter(
                id=challenge_id
            ).select_related("user").first()

            if not challenge:
                return Response(
                    {"message": "Invalid login challenge."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if challenge.is_verified:
                return Response(
                    {"message": "This OTP has already been used."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if challenge.expires_at <= timezone.now():
                return Response(
                    {"message": "Login OTP has expired."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if challenge.attempts >= 5:
                return Response(
                    {"message": "Maximum OTP attempts exceeded."},
                    status=status.HTTP_429_TOO_MANY_REQUESTS
                )

            if not check_password(otp, challenge.otp_hash):

                challenge.attempts += 1

                challenge.save(update_fields=["attempts"])

                return Response(
                    {"message": "Incorrect OTP."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            user = challenge.user

            if not user.is_active:
                return Response(
                    {"message": "Account is inactive."},
                    status=status.HTTP_403_FORBIDDEN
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
                return Response(
                    {"message": "No active approved organization membership."},
                    status=status.HTTP_403_FORBIDDEN
                )

            challenge.is_verified = True
            challenge.save(update_fields=["is_verified"])

            login(request, user)

            organizations = [
                get_membership_details(membership, request)
                for membership in memberships
            ]

            return Response(
                {
                    "message": "Login successful.",
                    "user_id": user.id,
                    "email": user.email,
                    "full_name": user.get_full_name(),
                    "is_superuser": user.is_superuser,
                    "organizations": organizations
                },
                status=status.HTTP_200_OK
            )
