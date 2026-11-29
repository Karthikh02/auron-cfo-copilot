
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

from imports.phase2_views import IntegrationConnectionListCreateView, IntegrationSyncTriggerView, IntegrationWebhookView
urlpatterns+=[path('connections/',IntegrationConnectionListCreateView.as_view(),name='integration-connections'),path('connections/<uuid:connection_id>/sync/',IntegrationSyncTriggerView.as_view(),name='integration-connection-sync'),path('webhooks/<str:provider_name>/',IntegrationWebhookView.as_view(),name='integration-webhook')]
