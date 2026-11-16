
from django.db import models
from django.conf import settings

from organizations.models import Organization


class FinancialImport(models.Model):

    FILE_TYPES = [
        ("csv", "CSV"),
        ("xlsx", "Excel"),
    ]

    STATUS_CHOICES = [
        ("uploaded", "Uploaded"),
        ("processing", "Processing"),
        ("completed", "Completed"),
        ("failed", "Failed"),
    ]

    # Organization that owns this uploaded file.
    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="financial_imports"
    )

    # User who uploaded the file.
    uploaded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        related_name="financial_imports"
    )

    # Uploaded CSV or Excel file.
    file = models.FileField(
        upload_to="financial_imports/"
    )

    file_type = models.CharField(
        max_length=10,
        choices=FILE_TYPES
    )

    # Current import processing status.
    status = models.CharField(
        max_length=20,
        choices=STATUS_CHOICES,
        default="uploaded"
    )

    # Import processing information.
    total_rows = models.PositiveIntegerField(default=0)
    successful_rows = models.PositiveIntegerField(default=0)
    failed_rows = models.PositiveIntegerField(default=0)
    error_message = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.organization.name} - {self.file.name}"
