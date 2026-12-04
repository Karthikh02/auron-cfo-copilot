
from rest_framework import generics, permissions, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from imports.models import FinancialImport
from imports.serializers import FinancialImportSerializer
from imports.services import process_financial_import

from accounts.models import OrganisationMembership


class FinancialImportUploadView(generics.CreateAPIView):
    serializer_class = FinancialImportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        from organizations.subscriptions import check_resource_limit
        check_resource_limit(organization, "imports")

        # Save the uploaded file
        import_record = serializer.save(
            uploaded_by=request.user
        )

        # Process the uploaded CSV or Excel file
        import_record = process_financial_import(import_record)

        return Response(
            self.get_serializer(import_record).data,
            status=status.HTTP_201_CREATED
        )


class FinancialImportListView(generics.ListAPIView):
    serializer_class = FinancialImportSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return FinancialImport.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("-created_at")
