
from django.contrib import admin
from .models import (
    Organization,
    Branch,
    OrganizationFinancialSettings,
    FinancialAccount,
    OpeningBalance,
    TransactionCategory,
    OrganizationSubscription,
    DemoRequest,
)


# ----------------------------------------------------
# Organization Admin
# Manages organization details and approval status.

@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'name',
        'business_type',
        'industry',
        'country',
        'approval_status',
        'created_at',
        'approved_at',
    )

    list_filter = (
        'approval_status',
        'business_type',
        'industry',
        'country',
        'created_at',
    )

    search_fields = (
        'name',
        'industry',
        'country',
    )

    # Allows Super Admin to update status from the list.
    list_editable = ('approval_status',)

    ordering = ('-created_at',)

    list_per_page = 20

    readonly_fields = (
        'created_at',
        'updated_at',
        'approved_at',
    )


# ----------------------------------------------------
# Branch Admin
# Manages organization branch details.

@admin.register(Branch)
class BranchAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'branch_name',
        'organization',
        'city',
        'state',
        'country',
        'is_active',
    )

    list_filter = (
        'country',
        'state',
        'is_active',
    )

    search_fields = (
        'branch_name',
        'city',
        'organization__name',
    )

    ordering = ('organization', 'branch_name')

    list_per_page = 20


# ----------------------------------------------------
# Organization Financial Settings Admin
# Manages financial configuration for each organization.

@admin.register(OrganizationFinancialSettings)
class OrganizationFinancialSettingsAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'organization',
        'payroll_frequency',
        'customer_payment_terms',
        'supplier_payment_terms',
        'budget_period',
        'report_frequency',
        'report_format',
    )

    list_filter = (
        'payroll_frequency',
        'budget_period',
        'report_frequency',
        'report_format',
    )

    search_fields = (
        'organization__name',
    )

    list_per_page = 20


# ----------------------------------------------------
# Financial Account Admin
# Manages bank and cash accounts for each organization.

@admin.register(FinancialAccount)
class FinancialAccountAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'organization',
        'branch',
        'account_name',
        'account_type',
        'bank_name',
        'currency',
        'is_active',
    )

    list_filter = (
        'account_type',
        'currency',
        'is_active',
    )

    search_fields = (
        'account_name',
        'bank_name',
        'organization__name',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
    )

    list_per_page = 20


# ----------------------------------------------------
# Opening Balance Admin
# Manages starting balances of financial accounts.

@admin.register(OpeningBalance)
class OpeningBalanceAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'financial_account',
        'opening_amount',
        'opening_date',
        'currency',
    )

    list_filter = (
        'currency',
        'opening_date',
    )

    search_fields = (
        'financial_account__account_name',
    )

    ordering = ('-opening_date',)

    list_per_page = 20


# ----------------------------------------------------
# Transaction Category Admin
# Manages revenue and expense categories.

@admin.register(TransactionCategory)
class TransactionCategoryAdmin(admin.ModelAdmin):

    list_display = (
        'id',
        'organization',
        'name',
        'category_type',
        'is_active',
        'created_at',
    )

    list_filter = (
        'category_type',
        'is_active',
        'created_at',
    )

    search_fields = (
        'name',
        'organization__name',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
    )

    ordering = ('-created_at',)

    list_per_page = 20


@admin.register(OrganizationSubscription)
class OrganizationSubscriptionAdmin(admin.ModelAdmin):
    list_display = ('id', 'organization', 'plan', 'status', 'ai_questions_used', 'expires_at')
    list_filter = ('plan', 'status')
    search_fields = ('organization__name',)


@admin.register(DemoRequest)
class DemoRequestAdmin(admin.ModelAdmin):
    list_display = ('id', 'full_name', 'business_email', 'company_name', 'phone_number', 'status', 'created_at')
    list_filter = ('status', 'business_type', 'created_at')
    search_fields = ('full_name', 'business_email', 'company_name', 'phone_number')
    readonly_fields = ('created_at', 'updated_at', 'reviewed_at')
