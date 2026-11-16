
# Import Django transaction tools.
from django.db import transaction
from django.utils import timezone

# Import Django REST Framework tools.
from rest_framework import generics, permissions, status, serializers
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

# Import organization models.
from organizations.models import (
    Organization,
    TransactionCategory,
    FinancialAccount,
    OpeningBalance,
    Department
)

# Import organization serializers.
from organizations.serializers import (
    OrganizationRegistrationSerializer,
    PendingOrganizationSerializer,
    OrganizationApprovalSerializer,
    TransactionCategorySerializer,
    FinancialAccountSerializer,
    OpeningBalanceSerializer,
    DepartmentSerializer
)

# Import account models.
from accounts.models import OrganisationMembership

# Import Super Admin permission.
from accounts.permissions import IsPlatformSuperAdmin


# --------------------------------------------------
# 1. Organization Registration API
# --------------------------------------------------

class OrganizationRegistrationView(generics.CreateAPIView):

    serializer_class = OrganizationRegistrationSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Create owner, organization and membership.
        organization = serializer.save()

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

        # Validate the approval or rejection request.
        serializer = OrganizationApprovalSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        action = serializer.validated_data["action"]

        # Process the decision inside a database transaction.
        with transaction.atomic():

            # Lock the organization row.
            try:
                organization = Organization.objects.select_for_update().get(
                    id=organization_id
                )

            except Organization.DoesNotExist:
                return Response(
                    {"error": "Organization not found."},
                    status=status.HTTP_404_NOT_FOUND
                )

            # Only pending organizations can be processed.
            if organization.approval_status != "pending":
                return Response(
                    {
                        "error": (
                            "This organization has already been "
                            "processed."
                        ),
                        "approval_status": organization.approval_status,
                    },
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Approve the organization.
            if action == "approve":

                organization.approval_status = "approved"
                organization.approved_by = request.user
                organization.approved_at = timezone.now()
                organization.rejection_reason = ""

            # Reject the organization.
            else:

                organization.approval_status = "rejected"
                organization.approved_by = None
                organization.approved_at = None

                organization.rejection_reason = (
                    serializer.validated_data["rejection_reason"]
                )

            organization.save()

        return Response(
            {
                "message": (
                    "Organization approved successfully."
                    if action == "approve"
                    else "Organization rejected successfully."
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

        # Check organization approval.
        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        # Check active organization membership.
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

class TransactionCategoryDetailView(
    generics.RetrieveUpdateAPIView
):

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

        # A category cannot be moved to another organization.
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

        # Show only cash accounts belonging to the
        # authenticated user's approved organizations.
        return FinancialAccount.objects.filter(
            account_type="cash",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("account_name")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        # Only cash accounts can be created through this API.
        if serializer.validated_data["account_type"] != "cash":
            raise serializers.ValidationError({
                "account_type": "Only cash accounts are allowed."
            })

        # Check organization approval.
        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        # Check active organization membership.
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

        # Users can access only their organization's
        # approved cash accounts.
        return FinancialAccount.objects.filter(
            account_type="cash",
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        account = self.get_object()

        # An account cannot be moved to another organization.
        if (
            serializer.validated_data.get("organization")
            and serializer.validated_data["organization"].id
            != account.organization_id
        ):
            raise serializers.ValidationError(
                "You cannot move an account to another organization."
            )

        # Prevent changing a cash account into a bank account.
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

        # Only bank accounts can be created.
        if serializer.validated_data["account_type"] != "bank":
            raise serializers.ValidationError({
                "account_type": "Only bank accounts are allowed."
            })

        # Check organization approval.
        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        # Check active membership.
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

        # An account cannot be moved to another organization.
        if (
            serializer.validated_data.get("organization")
            and serializer.validated_data["organization"].id
            != account.organization_id
        ):
            raise serializers.ValidationError(
                "You cannot move an account to another organization."
            )

        # Prevent changing a bank account into a cash account.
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

        # Show opening balances belonging to the
        # authenticated user's approved organizations.
        return OpeningBalance.objects.filter(
            financial_account__organization__memberships__user=self.request.user,
            financial_account__organization__memberships__status="active",
            financial_account__organization__approval_status="approved"
        ).distinct().order_by("-opening_date")

    def perform_create(self, serializer):

        financial_account = serializer.validated_data["financial_account"]
        organization = financial_account.organization

        # Check organization approval.
        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        # Check active organization membership.
        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        # Do not create opening balances for inactive accounts.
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

        # Users can access only opening balances
        # belonging to their approved organizations.
        return OpeningBalance.objects.filter(
            financial_account__organization__memberships__user=self.request.user,
            financial_account__organization__memberships__status="active",
            financial_account__organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        opening_balance = self.get_object()

        # An opening balance cannot be moved to another account.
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
