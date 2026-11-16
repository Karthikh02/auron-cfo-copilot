
from django.contrib import admin
from .models import (
    Organization,
    Branch,
    OrganizationFinancialSettings,
    FinancialAccount,
    OpeningBalance,
    TransactionCategory

)

#----------------------------------------------------#
# Organization Admin
# Manages organization details in Django Admin.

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
    )

    list_filter = (
        'approval_status',
        'country',
        'created_at',
    )

    search_fields = ('name', 'industry')

    readonly_fields = (
        'created_at',
        'updated_at',
        'approved_at',
    )

#----------------------------------------------------#
# Branch Admin
# Manages branch details in Django Admin.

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

    list_filter = ('country', 'state', 'is_active')

    search_fields = (
        'branch_name',
        'city',
        'organization__name',
    )

#----------------------------------------------------#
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

    search_fields = ('organization__name',)

#----------------------------------------------------#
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


    #----------------------------------------------------#

# Opening Balance Admin
# Manages starting balances of financial accounts.

@admin.register(OpeningBalance)
class OpeningBalanceAdmin(admin.ModelAdmin):

    # Fields displayed in the list page.
    list_display = (
        'id',
        'financial_account',
        'opening_amount',
        'opening_date',
        'currency',
    )

    # Filters for opening balances.
    list_filter = (
        'currency',
        'opening_date',
    )

    # Search using financial account name.
    search_fields = (
        'financial_account__account_name',
    )

#----------------------------------------------------#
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
    )

    search_fields = (
        'name',
        'organization__name',
    )

    readonly_fields = (
        'created_at',
        'updated_at',
    )