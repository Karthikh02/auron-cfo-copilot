
from django.utils import timezone

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from transactions.models import (
    Transaction,
    TransactionCategoryHistory,
)
from transactions.serializers import TransactionSerializer
from accounts.models import OrganisationMembership
from accounts.permissions import has_organisation_permission


class TransactionListCreateView(generics.ListCreateAPIView):

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        # Find organisations where the user has permission to view transactions.
        memberships = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization")

        allowed_organization_ids = []

        for membership in memberships:
            if has_organisation_permission(
                self.request.user,
                membership.organization,
                "transactions.view_transaction"
            ):
                allowed_organization_ids.append(
                    membership.organization_id
                )

        return Transaction.objects.filter(
            organization_id__in=allowed_organization_ids
        ).order_by("-transaction_date", "-created_at")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            raise PermissionDenied(
                "This organization is not approved."
            )

        if not has_organisation_permission(
            self.request.user,
            organization,
            "transactions.add_transaction"
        ):
            raise PermissionDenied(
                "You do not have permission to create transactions."
            )

        serializer.save(source="manual")


class TransactionDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):

        memberships = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization")

        allowed_organization_ids = []

        for membership in memberships:
            if has_organisation_permission(
                self.request.user,
                membership.organization,
                "transactions.view_transaction"
            ):
                allowed_organization_ids.append(
                    membership.organization_id
                )

        return Transaction.objects.filter(
            organization_id__in=allowed_organization_ids
        ).distinct()

    def perform_update(self, serializer):

        transaction = serializer.instance

        if not has_organisation_permission(
            self.request.user,
            transaction.organization,
            "transactions.change_transaction"
        ):
            raise PermissionDenied(
                "You do not have permission to update transactions."
            )

        old_category = transaction.category

        new_category = serializer.validated_data.get(
            "category",
            old_category
        )

        updated_transaction = serializer.save()

        if old_category != new_category:

            TransactionCategoryHistory.objects.create(
                organization=updated_transaction.organization,
                transaction=updated_transaction,
                old_category=old_category,
                new_category=new_category,
                old_category_name=(
                    old_category.name if old_category else ""
                ),
                new_category_name=(
                    new_category.name if new_category else ""
                ),
                changed_by=self.request.user,
                reason="Category updated"
            )


class TransactionMarkReviewedView(generics.GenericAPIView):

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):

        memberships = OrganisationMembership.objects.filter(
            user=self.request.user,
            status="active",
            organization__approval_status="approved"
        ).select_related("organization")

        allowed_organization_ids = []

        for membership in memberships:
            if has_organisation_permission(
                self.request.user,
                membership.organization,
                "transactions.view_transaction"
            ):
                allowed_organization_ids.append(
                    membership.organization_id
                )

        return Transaction.objects.filter(
            organization_id__in=allowed_organization_ids
        ).distinct()

    def post(self, request, *args, **kwargs):

        transaction = generics.get_object_or_404(
            self.get_queryset(),
            pk=kwargs["pk"]
        )

        if not has_organisation_permission(
        request.user,
        transaction.organization,
        "transactions.review_transaction"
    ):
         raise PermissionDenied(
            "You do not have permission to review transactions."
        )

        transaction.review_status = "reviewed"
        transaction.reviewed_by = request.user
        transaction.reviewed_at = timezone.now()

        transaction.save(
            update_fields=[
                "review_status",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

        return Response(
            {
                "message": "Transaction reviewed successfully.",
                "transaction_id": transaction.id,
                "review_status": transaction.review_status,
                "reviewed_by": request.user.email,
                "reviewed_at": transaction.reviewed_at,
            },
            status=status.HTTP_200_OK
        )
