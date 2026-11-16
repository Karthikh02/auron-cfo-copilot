
from rest_framework import serializers

from transactions.models import Transaction


class TransactionSerializer(serializers.ModelSerializer):

    class Meta:
        model = Transaction

        fields = [
            "id",
            "organization",
            "branch",
            "financial_account",
            "category",
            "transaction_type",
            "transaction_date",
            "description",
            "amount",
            "currency",
            "reference_number",
            "source",
            "review_status",
            "reviewed_by",
            "reviewed_at",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "source",
            "review_status",
            "reviewed_by",
            "reviewed_at",
            "created_at",
        ]

    def validate(self, attrs):

        # For PATCH, use existing values for fields not provided.
        instance = self.instance

        organization = attrs.get(
            "organization",
            instance.organization if instance else None
        )

        branch = attrs.get(
            "branch",
            instance.branch if instance else None
        )

        account = attrs.get(
            "financial_account",
            instance.financial_account if instance else None
        )

        category = attrs.get(
            "category",
            instance.category if instance else None
        )

        transaction_type = attrs.get(
            "transaction_type",
            instance.transaction_type if instance else None
        )

        amount = attrs.get(
            "amount",
            instance.amount if instance else None
        )

        currency = attrs.get(
            "currency",
            instance.currency if instance else None
        )

        # Prevent moving a transaction to another organization.
        if instance and organization.id != instance.organization_id:
            raise serializers.ValidationError(
                "Transaction organization cannot be changed."
            )

        if account and account.organization_id != organization.id:
            raise serializers.ValidationError(
                "Financial account does not belong to this organization."
            )

        if branch and branch.organization_id != organization.id:
            raise serializers.ValidationError(
                "Branch does not belong to this organization."
            )

        if category and category.organization_id != organization.id:
            raise serializers.ValidationError(
                "Category does not belong to this organization."
            )

        if category and category.category_type != transaction_type:
            raise serializers.ValidationError(
                "Category type must match transaction type."
            )

        if amount is not None and amount <= 0:
            raise serializers.ValidationError(
                "Transaction amount must be greater than zero."
            )

        if account and currency != account.currency:
            raise serializers.ValidationError(
                "Transaction currency must match financial account currency."
            )

        return attrs
