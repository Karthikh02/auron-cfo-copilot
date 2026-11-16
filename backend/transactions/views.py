
from django.utils import timezone

from rest_framework import generics, permissions, status
from rest_framework.response import Response

from transactions.models import (
    Transaction,
    TransactionCategoryHistory,
)
from transactions.serializers import TransactionSerializer
from accounts.models import OrganisationMembership


class TransactionListCreateView(generics.ListCreateAPIView):

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Transaction.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct().order_by("-transaction_date", "-created_at")

    def perform_create(self, serializer):

        organization = serializer.validated_data["organization"]

        if organization.approval_status != "approved":
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                "This organization is not approved."
            )

        membership_exists = OrganisationMembership.objects.filter(
            user=self.request.user,
            organization=organization,
            status="active"
        ).exists()

        if not membership_exists:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(
                "You do not have access to this organization."
            )

        serializer.save(source="manual")


class TransactionDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = TransactionSerializer
    permission_classes = [permissions.IsAuthenticated]

    http_method_names = ["get", "put", "patch", "head", "options"]

    def get_queryset(self):
        return Transaction.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def perform_update(self, serializer):

        transaction = serializer.instance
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
        return Transaction.objects.filter(
            organization__memberships__user=self.request.user,
            organization__memberships__status="active",
            organization__approval_status="approved"
        ).distinct()

    def post(self, request, *args, **kwargs):

        transaction = generics.get_object_or_404(
            self.get_queryset(),
            pk=kwargs["pk"]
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
