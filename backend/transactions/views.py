
from django.utils import timezone
from django.db.models import Q

from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.generics import get_object_or_404
from django.utils.dateparse import parse_date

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

        queryset = Transaction.objects.filter(
            organization_id__in=allowed_organization_ids
        ).select_related(
            "organization",
            "branch",
            "financial_account",
            "category",
            "reviewed_by",
        ).order_by("-transaction_date", "-created_at")

        # Filter by organization.
        organization_id = self.request.query_params.get(
            "organization_id"
        )

        if organization_id:
            queryset = queryset.filter(
                organization_id=organization_id
            )

        # Search by description or reference number.
        search = self.request.query_params.get("search")

        if search:
            queryset = queryset.filter(
                Q(description__icontains=search)
                | Q(reference_number__icontains=search)
            )

        # Filter by transaction type.
        transaction_type = self.request.query_params.get(
            "transaction_type"
        )

        if transaction_type:
            if transaction_type not in ["revenue", "expense"]:
                raise ValidationError(
                    "Invalid transaction type."
                )

            queryset = queryset.filter(
                transaction_type=transaction_type
            )

        # Filter by category.
        category_id = self.request.query_params.get(
            "category_id"
        )

        if category_id:
            if not category_id.isdigit():
                raise ValidationError("Invalid category ID.")

            queryset = queryset.filter(
                category_id=category_id
            )

        # Filter by financial account.
        account_id = self.request.query_params.get(
            "financial_account_id"
        )

        if account_id:
            if not account_id.isdigit():
                raise ValidationError(
                    "Invalid financial account ID."
                )

            queryset = queryset.filter(
                financial_account_id=account_id
            )

        # Filter by start date.
        date_from = self.request.query_params.get("date_from")

        if date_from:
            parsed_date = parse_date(date_from)

            if not parsed_date:
                raise ValidationError(
                    "Invalid date_from. Use YYYY-MM-DD."
                )

            queryset = queryset.filter(
                transaction_date__gte=parsed_date
            )

        # Filter by end date.
        date_to = self.request.query_params.get("date_to")

        if date_to:
            parsed_date = parse_date(date_to)

            if not parsed_date:
                raise ValidationError(
                    "Invalid date_to. Use YYYY-MM-DD."
                )

            queryset = queryset.filter(
                transaction_date__lte=parsed_date
            )

        # Filter by review status.
        review_status = self.request.query_params.get(
            "review_status"
        )

        if review_status:
            if review_status not in ["pending", "reviewed"]:
                raise ValidationError(
                    "Invalid review status."
                )

            queryset = queryset.filter(
                review_status=review_status
            )

        return queryset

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


class TransactionDetailView(generics.RetrieveUpdateDestroyAPIView):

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
        ).select_related(
            "organization",
            "branch",
            "financial_account",
            "category",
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

        # Save category change history.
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

    def perform_destroy(self, instance):

        if not has_organisation_permission(
            self.request.user,
            instance.organization,
            "transactions.delete_transaction"
        ):
            raise PermissionDenied(
                "You do not have permission to delete transactions."
            )

        instance.delete()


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

        transaction = get_object_or_404(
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
from transactions.de_bridge import get_user_transaction_analytics


class TransactionAnalyticsView(generics.GenericAPIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, *args, **kwargs):
        organization_id_raw = request.query_params.get("organization_id")
        organization_id = None
        if organization_id_raw:
            if not organization_id_raw.isdigit():
                raise ValidationError("Invalid organization ID.")
            organization_id = int(organization_id_raw)

        period = request.query_params.get("period", "monthly")
        if period not in ["daily", "weekly", "monthly"]:
            raise ValidationError("Invalid period. Use daily, weekly, or monthly.")

        horizon_raw = request.query_params.get("horizon_days", "30")
        if not horizon_raw.isdigit():
            raise ValidationError("Invalid horizon_days.")
        horizon_days = int(horizon_raw)
        if horizon_days < 1 or horizon_days > 365:
            raise ValidationError("horizon_days must be between 1 and 365.")

        if horizon_days > 30:
            from accounts.models import OrganisationMembership
            from organizations.models import Organization
            from organizations.subscriptions import (
                get_or_create_org_subscription,
                get_plan_config,
                SubscriptionLimitError,
            )

            org = None
            if organization_id:
                org = Organization.objects.filter(id=organization_id, approval_status="approved").first()
            else:
                mem = OrganisationMembership.objects.filter(
                    user=request.user, status="active", organization__approval_status="approved"
                ).select_related("organization").first()
                org = mem.organization if mem else None
            if org:
                sub = get_or_create_org_subscription(org)
                cfg = get_plan_config(sub.plan)
                if horizon_days > cfg["max_forecast_days"]:
                    raise SubscriptionLimitError(
                        f"{horizon_days}-day cash-flow forecasts require the Growth plan (₹3,999/month) or higher.",
                        current_plan=sub.plan,
                        required_plan="growth",
                        feature="forecast_60_90",
                    )

        payload = get_user_transaction_analytics(
            user=request.user,
            organization_id=organization_id,
            period=period,
            horizon_days=horizon_days,
        )
        return Response(payload, status=status.HTTP_200_OK)
