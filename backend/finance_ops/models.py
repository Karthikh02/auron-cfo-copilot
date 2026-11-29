from django.conf import settings
from django.db import models
from organizations.models import Organization, Branch


class FinanceRecord(models.Model):
    TYPES = [('receivable', 'Receivable'), ('payable', 'Payable'), ('payroll', 'Payroll'), ('budget', 'Budget')]
    STATUSES = [('draft', 'Draft'), ('open', 'Open'), ('part_paid', 'Part paid'), ('paid', 'Paid'), ('overdue', 'Overdue'), ('received', 'Received'), ('active', 'Active'), ('closed', 'Closed')]
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='finance_records')
    branch = models.ForeignKey(Branch, on_delete=models.SET_NULL, null=True, blank=True)
    record_type = models.CharField(max_length=20, choices=TYPES, db_index=True)
    name = models.CharField(max_length=255)
    reference = models.CharField(max_length=100, blank=True)
    document_date = models.DateField(null=True, blank=True)
    due_date = models.DateField(null=True, blank=True)
    period = models.CharField(max_length=7, blank=True, help_text='YYYY-MM')
    department = models.CharField(max_length=120, blank=True)
    category = models.CharField(max_length=120, blank=True)
    amount = models.DecimalField(max_digits=15, decimal_places=2)
    paid_amount = models.DecimalField(max_digits=15, decimal_places=2, default=0)
    headcount = models.PositiveIntegerField(default=0)
    status = models.CharField(max_length=20, choices=STATUSES, default='open')
    notes = models.TextField(blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-document_date', '-created_at']
        indexes = [
            models.Index(fields=['organization', 'record_type', 'period'], name='finance_ops_org_type_period'),
            models.Index(fields=['organization', 'due_date'], name='finance_ops_org_due_date'),
        ]

    @property
    def outstanding(self):
        return max(self.amount - self.paid_amount, 0)

    def __str__(self):
        return f'{self.get_record_type_display()}: {self.name}'


class EnterpriseCustomModel(models.Model):
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='enterprise_models')
    name = models.CharField(max_length=160)
    formula = models.CharField(max_length=400)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']


class EnterpriseSsoConfig(models.Model):
    organization = models.OneToOneField(Organization, on_delete=models.CASCADE, related_name='enterprise_sso')
    enabled = models.BooleanField(default=False)
    provider = models.CharField(max_length=32, default='oidc')
    entity_id = models.CharField(max_length=255, blank=True)
    sso_url = models.CharField(max_length=500, blank=True)
    client_id = models.CharField(max_length=255, blank=True)
    allowed_domain = models.CharField(max_length=255, blank=True)
    updated_at = models.DateTimeField(auto_now=True)


class EnterpriseAuditLog(models.Model):
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='enterprise_audit_logs')
    timestamp = models.DateTimeField(auto_now_add=True, db_index=True)
    actor = models.CharField(max_length=255, default='system')
    action = models.CharField(max_length=120, db_index=True)
    resource_type = models.CharField(max_length=120, default='finance_record')
    resource_id = models.CharField(max_length=120, blank=True)
    ip_address = models.CharField(max_length=64, blank=True)

    class Meta:
        ordering = ['-timestamp', '-id']


class EnterpriseIntegrationWebhook(models.Model):
    organization = models.ForeignKey(Organization, on_delete=models.CASCADE, related_name='enterprise_webhooks')
    name = models.CharField(max_length=160)
    target_url = models.CharField(max_length=500)
    event = models.CharField(max_length=120, default='finance.report.ready')
    active = models.BooleanField(default=True)
    signing_secret = models.CharField(max_length=255, blank=True)
    signature_preview = models.CharField(max_length=64, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']


class EnterpriseRetentionPolicy(models.Model):
    organization = models.OneToOneField(Organization, on_delete=models.CASCADE, related_name='enterprise_retention')
    transactions_days = models.PositiveIntegerField(default=2555)
    audit_days = models.PositiveIntegerField(default=1825)
    reports_days = models.PositiveIntegerField(default=730)
    legal_hold = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)
