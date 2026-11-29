import uuid
from django.conf import settings
from django.db import models
from organizations.models import Organization

class IntegrationConnection(models.Model):
    PROVIDER_TYPES = [("bank_feed", "Direct Bank Data"), ("accounting", "Accounting System"), ("crm", "CRM System"), ("invoice", "Invoice System")]
    APPROVAL_STATUS = [("pending_approval", "Pending Provider Approval"), ("approved", "Approved"), ("suspended", "Suspended")]
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name="integration_connections")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="created_integrations")
    provider_type = models.CharField(max_length=24, choices=PROVIDER_TYPES)
    provider_name = models.CharField(max_length=80)
    display_label = models.CharField(max_length=120)
    approval_status = models.CharField(max_length=24, choices=APPROVAL_STATUS, default="pending_approval")
    auto_sync_enabled = models.BooleanField(default=False)
    sync_interval_minutes = models.PositiveIntegerField(default=60)
    credential_ref = models.CharField(max_length=255, blank=True)
    webhook_secret_ref = models.CharField(max_length=255, blank=True)
    last_synced_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ("organization", "provider_type", "provider_name")
        ordering = ["-created_at"]

class IntegrationSyncLog(models.Model):
    STATUS_CHOICES = [("queued", "Queued"), ("succeeded", "Succeeded"), ("rejected", "Rejected"), ("failed", "Failed")]
    connection = models.ForeignKey(IntegrationConnection, on_delete=models.CASCADE, related_name="sync_logs")
    trigger_source = models.CharField(max_length=24, default="manual")
    external_event_id = models.CharField(max_length=128, blank=True, db_index=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="queued")
    records_ingested = models.PositiveIntegerField(default=0)
    message = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
