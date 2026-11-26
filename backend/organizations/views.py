
import logging
import os
from uuid import UUID

from django.db import transaction
from django.utils import timezone
from django.core.mail import send_mail

from rest_framework import generics, permissions, status, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import OrganisationMembership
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
)


logger = logging.getLogger(__name__)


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

                        try:
                            owner_name = (
                                owner.get_full_name() or owner.username
                            )

                            subject = (
                                "Your Organization Registration Has Been Approved"
                            )

                            message = f"""
Hello {owner_name},

Good news!

Your organization, {organization.name}, has been approved
by the Alpha Auron Super Admin.

You can now log in to the Auron CFO Copilot application
using your registered email address and password.

Thank you for choosing Auron CFO Copilot.

Best regards,
Alpha Auron Team
"""

                            send_mail(
                                subject,
                                message,
                                None,
                                [owner.email],
                                fail_silently=False,
                            )

                        except Exception:
                            logger.exception(
                                "Failed to send organization approval email."
                            )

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

        membership = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization").first()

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
            user=request.user,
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
