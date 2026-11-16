
from django.urls import path

from imports.views import (
    FinancialImportUploadView,
    FinancialImportListView,
)

urlpatterns = [
    # Upload CSV or Excel financial file.
    path(
        "upload/",
        FinancialImportUploadView.as_view(),
        name="financial-import-upload"
    ),

    # View uploaded financial files.
    path(
        "list/",
        FinancialImportListView.as_view(),
        name="financial-import-list"
    ),
]
