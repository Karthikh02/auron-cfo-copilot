import logging
import os
import smtplib
from datetime import timedelta
from uuid import UUID
from uuid import uuid4

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.core.mail import send_mail

from rest_framework import generics, permissions, status, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import OrganisationMembership, Role
from accounts.permissions import IsPlatformSuperAdmin

from ai_assistant.models import SubscriptionPurchase
from ai_assistant.billing import get_or_create_quota, activate_paid_plan

from organizations.models import (
    Organization,
    Branch,
    TransactionCategory,
    FinancialAccount,
    OpeningBalance,
    Department,
    OrganizationFinancialSettings,
    DemoRequest,
    DemoAccountSetup,
    OrganizationSubscription,
)

from organizations.serializers import (
    OrganizationRegistrationSerializer,
    PendingOrganizationSerializer,
    OrganizationApprovalSerializer,
    TransactionCategorySerializer,
    FinancialAccountSerializer,
    OpeningBalanceSerializer,
    DepartmentSerializer,
    BranchSerializer,
    OrganizationFinancialSettingsSerializer,
    OrganizationLogoUploadSerializer,
    OrganizationUpdateSerializer,
    DemoRequestSerializer,
    DemoRequestApprovalSerializer,
)


logger = logging.getLogger(__name__)
User = get_user_model()


class DemoSetupEmailError(Exception):
    pass


def _send_demo_setup_email(demo, setup):
    if not settings.DEFAULT_FROM_EMAIL:
        raise DemoSetupEmailError("The sender email address is not configured.")

    setup_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}/demo-setup/{setup.token}"
    )
    if setup.requires_password_setup:
        account_instructions = (
            "Open the secure link to create your password, then sign in using "
            "your email address and complete the email verification step."
        )
    else:
        account_instructions = (
            "Your email already has an Auron account. Open the secure link to "
            "activate this workspace, then sign in with your existing password."
        )

    message = (
        f"Hello {demo.full_name},\n\n"
        f"Your demo request for {demo.company_name} has been approved, and "
        "your 30-day Auron CFO Copilot demo workspace is ready.\n\n"
        f"Workspace: {setup.organization.name}\n"
        f"Login email: {setup.user.email}\n\n"
        f"{account_instructions}\n\n"
        f"Complete setup using this one-time link:\n{setup_url}\n\n"
        "The link expires in 7 days and can only be used once. "
        "For your security, we never email passwords.\n\n"
        "Thank you,\nAlpha Auron Team"
    )

    try:
        sent_count = send_mail(
            "Your Auron CFO Copilot Demo Workspace Is Ready",
            message,
            settings.DEFAULT_FROM_EMAIL,
            [setup.user.email],
            fail_silently=False,
        )
    except (OSError, smtplib.SMTPException, ValueError) as exc:
        logger.exception("Failed to deliver demo account setup email.")
        raise DemoSetupEmailError(
            "The setup email could not be delivered. No changes were saved; "
            "check the email settings and retry."
        ) from exc

    if sent_count != 1:
        logger.error(
            "Demo setup email was not accepted by the configured email backend "
            "for demo request %s.",
            demo.pk,
        )
        raise DemoSetupEmailError(
            "The setup email could not be delivered. No changes were saved; "
            "check the email settings and retry."
        )


def _send_organization_approval_email(owner, organization):
    login_url = f"{settings.FRONTEND_URL.rstrip('/')}/login"
    owner_name = owner.get_full_name() or owner.username
    subject = "Your Organization Was Approved - Auron CFO Copilot"
    message = (
        f"Hello {owner_name},\n\n"
        f"Your organization, {organization.name}, has been approved "
        "successfully.\n\n"
        "You can now sign in to Auron CFO Copilot:\n"
        f"Login page: {login_url}\n"
        f"Login email: {owner.email}\n\n"
        "Use the password you created during registration. After signing in, "
        "enter the verification code sent to your email address.\n\n"
        "For your security, your password is not included in this email.\n\n"
        "Thank you for choosing Auron CFO Copilot.\n\n"
        "Best regards,\n"
        "Alpha Auron Team"
    )

    try:
        sent_count = send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            [owner.email],
            fail_silently=False,
        )
    except (OSError, smtplib.SMTPException, ValueError):
        logger.exception("Failed to send organization approval email.")
        return False

    if sent_count != 1:
        logger.error(
            "Organization approval email was not accepted for organization %s.",
            organization.pk,
        )
        return False

    return True


def _provision_demo_workspace(demo, admin_user, organization_data):
    owner = User.objects.filter(email__iexact=demo.business_email).first()
    if owner and not owner.is_active:
        raise ValueError(
            "This email belongs to an inactive account. Reactivate it or use "
            "another email before approving the demo."
        )

    business_owner_role = Role.objects.filter(
        code="business-owner",
        organization__isnull=True,
        is_system_role=True,
    ).first()
    if not business_owner_role:
        raise ValueError(
            "The Business Owner role is not configured. Run the seed_roles "
            "management command before approving demo requests."
        )

    requires_password_setup = owner is None
    if owner is None:
        name_parts = demo.full_name.strip().split(maxsplit=1)
        owner = User.objects.create_user(
            username=f"demo-{uuid4().hex}",
            email=demo.business_email,
            first_name=name_parts[0] if name_parts else "",
            last_name=name_parts[1] if len(name_parts) > 1 else "",
            password=None,
            is_active=False,
        )

    now = timezone.now()
    organization = Organization.objects.create(
        name=demo.company_name,
        primary_administrator=owner,
        finance_contact=demo.business_email,
        approval_status="approved",
        approved_by=admin_user,
        approved_at=now,
        **organization_data,
    )
    OrganizationFinancialSettings.objects.create(organization=organization)
    OrganisationMembership.objects.create(
        user=owner,
        organization=organization,
        role=business_owner_role,
        status="active",
    )

    OrganizationSubscription.objects.create(
        organization=organization,
        plan="demo",
        status="active",
        expires_at=now + timedelta(days=30),
    )
    get_or_create_quota(owner, organization)

    setup = DemoAccountSetup.objects.create(
        demo_request=demo,
        user=owner,
        organization=organization,
        requires_password_setup=requires_password_setup,
        expires_at=now + timedelta(days=7),
    )
    return setup


# --------------------------------------------------
# 1. Organization Registration API
# --------------------------------------------------

class OrganizationRegistrationView(generics.CreateAPIView):

    serializer_class = OrganizationRegistrationSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):

        token = request.data.get("token")

        if not token:
            return Response(
                {"error": "A valid payment registration token is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        registration_data = request.data.copy()
        registration_data.pop("token", None)

        serializer = self.get_serializer(data=registration_data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():

            try:
                registration_token = UUID(str(token))
            except (ValueError, TypeError, AttributeError):
                return Response(
                    {"error": "Invalid registration link."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            try:
                purchase = SubscriptionPurchase.objects.select_for_update().get(
                    registration_token=registration_token
                )
            except SubscriptionPurchase.DoesNotExist:
                return Response(
                    {"error": "Invalid registration link."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if purchase.payment_status != "paid":
                return Response(
                    {"error": "Payment has not been verified."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if (
                not purchase.registration_token_expires_at
                or purchase.registration_token_expires_at <= timezone.now()
            ):
                return Response(
                    {"error": "Registration link has expired."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            if purchase.registration_completed:
                return Response(
                    {"error": "This registration link has already been used."},
                    status=status.HTTP_400_BAD_REQUEST
                )

            registration_email = serializer.validated_data["owner_email"]

            if (
                registration_email.strip().lower()
                != purchase.customer_email.strip().lower()
            ):
                return Response(
                    {
                        "error": (
                            "Please register using the email address "
                            "used for payment."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Create owner, organization and membership.
            organization = serializer.save()

            # Link the purchase with the registered organization.
            purchase.organisation = organization
            purchase.registration_completed = True
            purchase.payment_status = "registered"

            purchase.save(
                update_fields=[
                    "organisation",
                    "registration_completed",
                    "payment_status",
                    "updated_at",
                ]
            )

        return Response(
            {
                "message": (
                    "Registration submitted successfully. "
                    "Waiting for Super Admin approval."
                ),
                "organization_id": organization.id,
                "organization_name": organization.name,
                "approval_status": organization.approval_status,
            },
            status=status.HTTP_201_CREATED
        )


# --------------------------------------------------
# 2. Pending Organization List API
# --------------------------------------------------

class PendingOrganizationListView(generics.ListAPIView):

    serializer_class = PendingOrganizationSerializer

    permission_classes = [
        permissions.IsAuthenticated,
        IsPlatformSuperAdmin,
    ]

    def get_queryset(self):

        return Organization.objects.filter(
            approval_status="pending"
        ).order_by("-created_at")


# --------------------------------------------------
# 3. Organization Approval / Rejection API
# --------------------------------------------------

class OrganizationApprovalView(APIView):

    permission_classes = [
        permissions.IsAuthenticated,
        IsPlatformSuperAdmin,
    ]

    def post(self, request, organization_id):

        serializer = OrganizationApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data["action"]

        with transaction.atomic():

            # Lock organization to prevent duplicate processing.
            try:
                organization = Organization.objects.select_for_update().get(
                    id=organization_id
                )
            except Organization.DoesNotExist:
                return Response(
                    {"error": "Organization not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            if organization.approval_status != "pending":
                return Response(
                    {
                        "error": "This organization has already been processed.",
                        "approval_status": organization.approval_status,
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            if action == "approve":

                organization.approval_status = "approved"
                organization.approved_by = request.user
                organization.approved_at = timezone.now()
                organization.rejection_reason = ""

            else:

                organization.approval_status = "rejected"
                organization.approved_by = None
                organization.approved_at = None
                organization.rejection_reason = (
                    serializer.validated_data["rejection_reason"]
                )

            organization.save()

            if action == "approve":

                # Find the registered purchase connected to this organization.
                purchase = SubscriptionPurchase.objects.select_for_update().filter(
                    organisation=organization,
                    payment_status="registered"
                ).order_by("-created_at").first()

                owner = organization.primary_administrator

                # Activate the paid subscription after approval.
                if purchase:

                    if not owner:
                        raise ValueError(
                            "Organization owner not found. "
                            "Subscription cannot be activated."
                        )

                    quota = get_or_create_quota(owner, organization)

                    activate_paid_plan(
                        quota,
                        purchase.plan,
                        purchase.razorpay_payment_id
                    )

                    purchase.payment_status = "activated"

                    purchase.save(
                        update_fields=[
                            "payment_status",
                            "updated_at",
                        ]
                    )

                # Send approval email only after successful database commit.
                if owner and owner.email:

                    def send_approval_email():
                        _send_organization_approval_email(owner, organization)

                    transaction.on_commit(send_approval_email)

        return Response(
            {
                "message": (
                    "Organization approved and subscription activated successfully."
                    if action == "approve" and purchase
                    else (
                        "Organization approved successfully."
                        if action == "approve"
                        else "Organization rejected successfully."
                    )
                ),
                "organization_id": organization.id,
                "organization_name": organization.name,
                "approval_status": organization.approval_status,
                "rejection_reason": organization.rejection_reason,
            },
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# 4. Transaction Category List and Create API
# --------------------------------------------------

class TransactionCategoryListCreateView(generics.ListCreateAPIView):

    serializer_class = TransactionCategorySerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return TransactionCategory.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        from organizations.subscriptions import require_feature
        require_feature(
            organization,
            "custom_categories",
            "Custom transaction categories require the Business plan (₹9,999/month) or higher.",
        )

        serializer.save()


# --------------------------------------------------
# 5. Transaction Category Retrieve and Update API
# --------------------------------------------------

class TransactionCategoryDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = TransactionCategorySerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return TransactionCategory.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        if (
            serializer.validated_data.get("organization")
            and serializer.validated_data["organization"].id
            != self.get_object().organization_id
        ):
            raise serializers.ValidationError(
                "You cannot move a category to another organization."
            )

        serializer.save()


# --------------------------------------------------
# 6. Cash Account List and Create API
# --------------------------------------------------

class CashAccountListCreateView(generics.ListCreateAPIView):

    serializer_class = FinancialAccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return FinancialAccount.objects.filter(
            account_type="cash",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("account_name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if serializer.validated_data["account_type"] != "cash":
            raise serializers.ValidationError({
                "account_type": "Only cash accounts are allowed."
            })

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        serializer.save()


# --------------------------------------------------
# 7. Cash Account Retrieve and Update API
# --------------------------------------------------

class CashAccountDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = FinancialAccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return FinancialAccount.objects.filter(
            account_type="cash",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        account = self.get_object()

        if (
            serializer.validated_data.get("organization")
            and serializer.validated_data["organization"].id
            != account.organization_id
        ):
            raise serializers.ValidationError(
                "You cannot move an account to another organization."
            )

        if serializer.validated_data.get("account_type", "cash") != "cash":
            raise serializers.ValidationError({
                "account_type": "This API supports cash accounts only."
            })

        serializer.save()


# --------------------------------------------------
# 8. Bank Account List and Create API
# --------------------------------------------------

class BankAccountListCreateView(generics.ListCreateAPIView):

    serializer_class = FinancialAccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return FinancialAccount.objects.filter(
            account_type="bank",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("account_name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if serializer.validated_data["account_type"] != "bank":
            raise serializers.ValidationError({
                "account_type": "Only bank accounts are allowed."
            })

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        serializer.save()


# --------------------------------------------------
# 9. Bank Account Retrieve and Update API
# --------------------------------------------------

class BankAccountDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = FinancialAccountSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return FinancialAccount.objects.filter(
            account_type="bank",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        account = self.get_object()

        if (
            serializer.validated_data.get("organization")
            and serializer.validated_data["organization"].id
            != account.organization_id
        ):
            raise serializers.ValidationError(
                "You cannot move an account to another organization."
            )

        if serializer.validated_data.get("account_type", "bank") != "bank":
            raise serializers.ValidationError({
                "account_type": "This API supports bank accounts only."
            })

        serializer.save()


# --------------------------------------------------
# 10. Opening Balance List and Create API
# --------------------------------------------------

class OpeningBalanceListCreateView(generics.ListCreateAPIView):

    serializer_class = OpeningBalanceSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return OpeningBalance.objects.filter(
            financial_account__organization__memberships__user=self.request.user,
            financial_account__organization__memberships__status="active",
            financial_account__organization__approval_status="approved"
        ).distinct().order_by("-opening_date")

    def perform_create(self, serializer):

        financial_account = serializer.validated_data["financial_account"]
        organization = financial_account.organization

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        if not financial_account.is_active:
            raise serializers.ValidationError({
                "financial_account": "This financial account is inactive."
            })

        serializer.save()


# --------------------------------------------------
# 11. Opening Balance Retrieve and Update API
# --------------------------------------------------

class OpeningBalanceDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = OpeningBalanceSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return OpeningBalance.objects.filter(
            financial_account__organization__memberships__user=self.request.user,
            financial_account__organization__memberships__status="active",
            financial_account__organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        opening_balance = self.get_object()

        if (
            serializer.validated_data.get("financial_account")
            and serializer.validated_data["financial_account"].id
            != opening_balance.financial_account_id
        ):
            raise serializers.ValidationError(
                "You cannot move an opening balance to another account."
            )

        serializer.save()


# --------------------------------------------------
# 12. Department List and Create API
# --------------------------------------------------

class DepartmentListCreateView(generics.ListCreateAPIView):

    serializer_class = DepartmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return Department.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        from organizations.subscriptions import check_resource_limit
        check_resource_limit(organization, "departments")

        serializer.save()


# --------------------------------------------------
# 13. Department Retrieve and Update API
# --------------------------------------------------

class DepartmentDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = DepartmentSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return Department.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        department = self.get_object()

        organization = serializer.validated_data.get("organization")

        if organization and organization.id != department.organization_id:
            raise serializers.ValidationError(
                "You cannot move a department to another organization."
            )

        serializer.save()


# --------------------------------------------------
# 14. Organization Financial Settings API
# --------------------------------------------------

class OrganizationFinancialSettingsView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def get_organization(self):
        org_id = (
            self.request.headers.get("X-Organisation-ID")
            or self.request.query_params.get("organization_id")
        )
        qs = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization")

        if org_id:
            qs = qs.filter(organization_id=org_id)

        membership = qs.first()

        if not membership:
            raise PermissionDenied(
                "You do not have access to an approved organization."
            )

        return membership.organization

    def get(self, request):

        organization = self.get_organization()

        settings_obj = OrganizationFinancialSettings.objects.filter(
            organization=organization
        ).first()

        if not settings_obj:
            return Response(
                {"message": "Financial settings not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = OrganizationFinancialSettingsSerializer(settings_obj)

        return Response(serializer.data, status=status.HTTP_200_OK)

    def post(self, request):

        organization = self.get_organization()

        if OrganizationFinancialSettings.objects.filter(
            organization=organization
        ).exists():
            return Response(
                {"message": "Financial settings already exist."},
                status=status.HTTP_400_BAD_REQUEST
            )

        serializer = OrganizationFinancialSettingsSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        settings_obj = serializer.save(organization=organization)

        return Response(
            OrganizationFinancialSettingsSerializer(settings_obj).data,
            status=status.HTTP_201_CREATED
        )

    def patch(self, request):

        organization = self.get_organization()

        settings_obj = OrganizationFinancialSettings.objects.filter(
            organization=organization
        ).first()

        if not settings_obj:
            return Response(
                {"message": "Financial settings not found."},
                status=status.HTTP_404_NOT_FOUND
            )

        serializer = OrganizationFinancialSettingsSerializer(
            settings_obj,
            data=request.data,
            partial=True
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_200_OK
        )


# --------------------------------------------------
# 15. Branch List and Create API
# --------------------------------------------------

class BranchListCreateView(generics.ListCreateAPIView):

    serializer_class = BranchSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        return Branch.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("branch_name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        from organizations.subscriptions import check_resource_limit
        check_resource_limit(organization, "branches")

        serializer.save()


# --------------------------------------------------
# 16. Branch Retrieve and Update API
# --------------------------------------------------

class BranchDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = BranchSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        return Branch.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        branch = self.get_object()

        organization = serializer.validated_data.get("organization")

        if organization and organization.id != branch.organization_id:
            raise serializers.ValidationError(
                "You cannot move a branch to another organization."
            )

        serializer.save()


# --------------------------------------------------
# 17. Organization Logo Upload Serializer
# --------------------------------------------------

class OrganizationLogoUploadSerializer(serializers.Serializer):

    logo = serializers.ImageField()

    def validate_logo(self, value):

        allowed_extensions = [".png", ".jpg", ".jpeg"]

        extension = os.path.splitext(value.name)[1].lower()

        if extension not in allowed_extensions:
            raise serializers.ValidationError(
                "Only PNG and JPG images are allowed."
            )

        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "Image size must not exceed 5 MB."
            )

        return value


# --------------------------------------------------
# 18. Organization Logo Upload API
# --------------------------------------------------

class OrganizationLogoUploadView(APIView):

    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):

        organization_id = request.query_params.get("organization_id")

        if not organization_id:
            return Response(
                {"error": "Organization ID is required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        membership = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization_id=organization_id,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization").first()

        if not membership:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        organization = membership.organization

        serializer = OrganizationLogoUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        uploaded_logo = serializer.validated_data["logo"]

        organization.logo.save(
            uploaded_logo.name,
            uploaded_logo,
            save=True
        )

        logo_url = request.build_absolute_uri(organization.logo.url)

        return Response(
            {
                "message": "Organization logo uploaded successfully.",
                "organization_id": organization.id,
                "logo": logo_url,
            },
            status=status.HTTP_200_OK
        )



# --------------------------------------------------
# 19. Organization Owner Profile Update API
# --------------------------------------------------

class OrganizationProfileUpdateView(generics.RetrieveUpdateAPIView):

    serializer_class = OrganizationUpdateSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_object(self):

        membership = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved",
            organization__primary_administrator=self.request.user
        ).select_related("organization").first()

        if not membership:
            raise PermissionDenied(
                "Only the approved organization owner can update organization details."
            )

        return membership.organization


class OrganizationSubscriptionView(APIView):
    """Returns the active organization's subscription plan, limits, usage, and feature flags."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from organizations.subscriptions import get_subscription_summary

        org_id = (
            request.headers.get("X-Organisation-ID")
            or request.query_params.get("organization_id")
        )
        qs = OrganisationMembership.objects.filter(
            user=request.user,
            status="active",
            organization__approval_status="approved",
        ).select_related("organization")

        if org_id:
            qs = qs.filter(organization_id=org_id)

        membership = qs.first()
        if not membership:
            raise PermissionDenied("Active approved organisation membership not found.")

        return Response(
            get_subscription_summary(membership.organization),
            status=status.HTTP_200_OK,
        )


class DemoRequestCreateView(generics.CreateAPIView):
    """Public endpoint to submit a product demo request."""

    serializer_class = DemoRequestSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        demo = serializer.save(status="pending")
        return Response(
            {
                "message": "Your demo request is waiting for admin approval. If approved, you will receive a secure email link to set up your workspace.",
                "demo_request": DemoRequestSerializer(demo).data,
            },
            status=status.HTTP_201_CREATED,
        )


class DemoRequestListView(generics.ListAPIView):
    """Super Admin endpoint to list all demo requests."""

    serializer_class = DemoRequestSerializer
    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def get_queryset(self):
        qs = DemoRequest.objects.all().order_by("-created_at")
        req_status = self.request.query_params.get("status")
        if req_status in ("pending", "approved", "rejected"):
            qs = qs.filter(status=req_status)
        return qs


class DemoRequestApprovalView(APIView):
    """Provision demo access on approval and send a single-use setup link."""

    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def post(self, request, request_id):
        serializer = DemoRequestApprovalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        action = serializer.validated_data["action"]

        try:
            with transaction.atomic():
                demo = get_object_or_404(
                    DemoRequest.objects.select_for_update(),
                    id=request_id,
                )

                if action == "resend_setup":
                    if demo.status != "approved":
                        return Response(
                            {"error": "Only approved demo requests can resend setup links."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    try:
                        setup = DemoAccountSetup.objects.select_for_update().get(
                            demo_request=demo,
                        )
                    except DemoAccountSetup.DoesNotExist:
                        return Response(
                            {"error": "This demo request has no provisioned workspace."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    if setup.completed_at:
                        return Response(
                            {"error": "Workspace setup has already been completed."},
                            status=status.HTTP_400_BAD_REQUEST,
                        )

                    setup.token = uuid4()
                    setup.expires_at = timezone.now() + timedelta(days=7)
                    setup.save(update_fields=["token", "expires_at"])
                    _send_demo_setup_email(demo, setup)
                    response_data = {
                        "message": f"A new setup link was sent to {setup.user.email}.",
                        "demo_request": DemoRequestSerializer(demo).data,
                    }
                else:
                    if action == "provision":
                        if demo.status != "approved":
                            return Response(
                                {"error": "Only already-approved demo requests can be provisioned."},
                                status=status.HTTP_400_BAD_REQUEST,
                            )
                        if DemoAccountSetup.objects.filter(demo_request=demo).exists():
                            return Response(
                                {"error": "This demo request already has a provisioned workspace."},
                                status=status.HTTP_400_BAD_REQUEST,
                            )
                    elif demo.status != "pending":
                        return Response(
                            {
                                "error": (
                                    f"This demo request has already been {demo.status}."
                                )
                            },
                            status=status.HTTP_400_BAD_REQUEST,
                        )

                    now = timezone.now()
                    if action in ("approve", "provision"):
                        setup = _provision_demo_workspace(
                            demo,
                            request.user,
                            serializer.validated_data["organization"],
                        )
                        if action == "approve":
                            demo.status = "approved"
                            demo.reviewed_by = request.user
                            demo.reviewed_at = now
                            demo.rejection_reason = ""
                            demo.save(
                                update_fields=[
                                    "status",
                                    "reviewed_by",
                                    "reviewed_at",
                                    "rejection_reason",
                                    "updated_at",
                                ]
                            )
                        _send_demo_setup_email(demo, setup)
                        response_data = {
                            "message": (
                                f"Demo workspace is ready. A secure setup link was "
                                f"sent to {setup.user.email}."
                            ),
                            "demo_request": DemoRequestSerializer(demo).data,
                        }
                    else:
                        demo.status = "rejected"
                        demo.reviewed_by = request.user
                        demo.reviewed_at = now
                        demo.rejection_reason = serializer.validated_data[
                            "rejection_reason"
                        ].strip()
                        demo.save(
                            update_fields=[
                                "status",
                                "reviewed_by",
                                "reviewed_at",
                                "rejection_reason",
                                "updated_at",
                            ]
                        )
                        response_data = {
                            "message": f"Demo request for {demo.company_name} rejected.",
                            "demo_request": DemoRequestSerializer(demo).data,
                        }
        except DemoSetupEmailError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        except ValueError as exc:
            return Response(
                {"error": str(exc)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(response_data, status=status.HTTP_200_OK)
# ```[cite: 27]

# ---

# ### One Important Check on Existing Owners in Your Database
# If your owner account was already provisioned before this change and its `OrganisationMembership` row still has `status="invited"` (or `Organization.approval_status` is `"pending"`), you can update that membership row in Django Admin or shell to `status="active"` and set `Organization.approval_status="approved"`. Also make sure your login/OTP serializer in `accounts` includes `organizations` on the `user` object so `Sidebar.jsx` and `Header.jsx` see `organization.role` and `organization.organization_name`[cite: 17, 19, 20, 27].

# Which endpoint or serializer builds the `user` object returned on login/OTP verification in `accounts`?