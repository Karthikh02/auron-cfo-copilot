
from django.urls import path
from django.conf import settings
from django.conf.urls.static import static

from organizations.views import (
    OrganizationRegistrationView,
    PendingOrganizationListView,
    OrganizationApprovalView,
    TransactionCategoryListCreateView,
    TransactionCategoryDetailView,
    CashAccountListCreateView,
    CashAccountDetailView,
    OpeningBalanceListCreateView,
    OpeningBalanceDetailView,
    BankAccountListCreateView,
    BankAccountDetailView,
    DepartmentListCreateView,
    DepartmentDetailView,
    OrganizationFinancialSettingsView,
    BranchListCreateView,
    BranchDetailView,
    OrganizationLogoUploadView,
)

urlpatterns = [

    # Organization Registration
    path(
        "register/",
        OrganizationRegistrationView.as_view(),
        name="organization-register"
    ),

    # Pending Organizations
    path(
        "pending/",
        PendingOrganizationListView.as_view(),
        name="pending-organizations"
    ),

    # Organization Approval
    path(
        "<int:organization_id>/approval/",
        OrganizationApprovalView.as_view(),
        name="organization-approval"
    ),

    # Transaction Category List and Create
    path(
        "categories/",
        TransactionCategoryListCreateView.as_view(),
        name="transaction-category-list-create"
    ),

    # Transaction Category Detail
    path(
        "categories/<int:pk>/",
        TransactionCategoryDetailView.as_view(),
        name="transaction-category-detail"
    ),

    # Cash Account List and Create
    path(
        "cash-accounts/",
        CashAccountListCreateView.as_view(),
        name="cash-account-list-create"
    ),

    # Cash Account Detail
    path(
        "cash-accounts/<int:pk>/",
        CashAccountDetailView.as_view(),
        name="cash-account-detail"
    ),

    # Opening Balance List and Create
    path(
        "opening-balances/",
        OpeningBalanceListCreateView.as_view(),
        name="opening-balance-list-create"
    ),

    # Opening Balance Detail
    path(
        "opening-balances/<int:pk>/",
        OpeningBalanceDetailView.as_view(),
        name="opening-balance-detail"
    ),

  # Organization Logo Upload
path(
    "upload-logo/",
    OrganizationLogoUploadView.as_view(),
    name="organization-logo-upload"
),

    path("bank-accounts/", 
        BankAccountListCreateView.as_view(), 
        name="bank-account-list-create"
    ),

    path("bank-accounts/<int:pk>/",
        BankAccountDetailView.as_view(),
        name="bank-account-detail"
    ),

        # Department List and Create
    path(
        "departments/",
        DepartmentListCreateView.as_view(),
        name="department-list-create"
    ),

    # Department Detail and Update
    path(
        "departments/<int:pk>/",
        DepartmentDetailView.as_view(),
        name="department-detail"
    ),
    # Organization Financial Settings
    path(
        "financial-settings/",
        OrganizationFinancialSettingsView.as_view(),
        name="organization-financial-settings"
    ),

        # Branch List and Create
    path(
        "branches/",
        BranchListCreateView.as_view(),
        name="branch-list-create"
    ),

    # Branch Detail and Update
    path(
        "branches/<int:pk>/",
        BranchDetailView.as_view(),
        name="branch-detail"
    ),

]
if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT
    )