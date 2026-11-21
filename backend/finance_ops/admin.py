from django.contrib import admin
from .models import FinanceRecord

@admin.register(FinanceRecord)
class FinanceRecordAdmin(admin.ModelAdmin):
    list_display = ('record_type','name','reference','organization','amount','paid_amount','status','due_date')
    list_filter = ('record_type','status','organization','period')
    search_fields = ('name','reference','organization__name')
    readonly_fields = ('created_at','updated_at')
