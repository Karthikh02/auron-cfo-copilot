
from django.db import models

from organizations.models import (
    Organization,
    Branch,
    FinancialAccount,
    TransactionCategory,
)


class Transaction(models.Model):

    TRANSACTION_TYPES = [
        ("revenue", "Revenue"),
        ("expense", "Expense"),
    ]

    REVIEW_STATUS_CHOICES = [
        ("pending", "Pending"),
        ("reviewed", "Reviewed"),
    ]

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="transactions"
    )

    branch = models.ForeignKey(
        Branch,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="transactions"
    )

    financial_account = models.ForeignKey(
        FinancialAccount,
        on_delete=models.PROTECT,
        related_name="transactions"
    )

    category = models.ForeignKey(
        TransactionCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="transactions"
    )

    transaction_type = models.CharField(
        max_length=20,
        choices=TRANSACTION_TYPES
    )

    transaction_date = models.DateField()

    description = models.CharField(max_length=255)

    amount = models.DecimalField(
        max_digits=15,
        decimal_places=2
    )

    currency = models.CharField(max_length=10)

    reference_number = models.CharField(
        max_length=100,
        blank=True
    )

    source = models.CharField(
        max_length=30,
        default="manual"
    )

    # Transaction categorisation review fields

    review_status = models.CharField(
        max_length=20,
        choices=REVIEW_STATUS_CHOICES,
        default="pending"
    )

    reviewed_by = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_transactions"
    )

    reviewed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        permissions = [
            (
                "review_transaction",
                "Can review transactions"
            ),
        ]

    def __str__(self):
        return (
            f"{self.transaction_type} - "
            f"{self.description} - {self.amount}"
        )


class TransactionCategoryHistory(models.Model):

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="category_history"
    )

    transaction = models.ForeignKey(
        Transaction,
        on_delete=models.CASCADE,
        related_name="category_history"
    )

    old_category = models.ForeignKey(
        TransactionCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="old_category_history"
    )

    new_category = models.ForeignKey(
        TransactionCategory,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="new_category_history"
    )

    old_category_name = models.CharField(
        max_length=100,
        blank=True
    )

    new_category_name = models.CharField(
        max_length=100,
        blank=True
    )

    changed_by = models.ForeignKey(
        "auth.User",
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    changed_at = models.DateTimeField(auto_now_add=True)

    reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-changed_at"]

    def __str__(self):
        return f"Category history - Transaction {self.transaction_id}"
