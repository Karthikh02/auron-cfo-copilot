from django.conf import settings
from django.db import models
from organizations.models import Organization, Branch

class FinanceRecord(models.Model):
    TYPES = [('receivable','Receivable'),('payable','Payable'),('payroll','Payroll'),('budget','Budget')]
    STATUSES = [('draft','Draft'),('open','Open'),('part_paid','Part paid'),('paid','Paid'),('overdue','Overdue'),('received','Received'),('active','Active'),('closed','Closed')]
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
        indexes = [models.Index(fields=['organization','record_type','period'], name='finance_ops_org_type_period'), models.Index(fields=['organization','due_date'], name='finance_ops_org_due_date')]
    @property
    def outstanding(self):
        return max(self.amount - self.paid_amount, 0)
    def __str__(self):
        return f'{self.get_record_type_display()}: {self.name}'
