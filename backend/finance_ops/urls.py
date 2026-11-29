from django.urls import path
from . import views as v
FinanceAlerts = getattr(v, "FinanceAlerts", None)
FinanceAnalytics = getattr(v, "FinanceAnalytics", None)
FinanceEnterpriseAuditView = getattr(v, "FinanceEnterpriseAuditView", None)
FinanceEnterpriseConsolidationView = getattr(v, "FinanceEnterpriseConsolidationView", None)
FinanceEnterpriseIntegrationsView = getattr(v, "FinanceEnterpriseIntegrationsView", None)
FinanceEnterpriseModelsView = getattr(v, "FinanceEnterpriseModelsView", None)
FinanceEnterpriseRetentionView = getattr(v, "FinanceEnterpriseRetentionView", None)
FinanceEnterpriseSsoView = getattr(v, "FinanceEnterpriseSsoView", None)
FinanceAdvancedIntelligenceView = getattr(v, "FinanceAdvancedIntelligenceView", None)
FinanceIntelligence = getattr(v, "FinanceIntelligence", None)
FinanceManagementIntelligence = getattr(v, "FinanceManagementIntelligence", None)
FinanceRecordDetail = getattr(v, "FinanceRecordDetail", None)
FinanceRecordListCreate = getattr(v, "FinanceRecordListCreate", None)
FinanceReport = getattr(v, "FinanceReport", None)
FinanceSimulator = getattr(v, "FinanceSimulator", None)
OrgFinanceView = getattr(v, "OrgFinanceView", None)

urlpatterns = [
    path('records/', FinanceRecordListCreate.as_view(), name='finance-records'),
    path('records/<int:pk>/', FinanceRecordDetail.as_view(), name='finance-record-detail'),
    path('analytics/', FinanceAnalytics.as_view(), name='finance-analytics'),
    path('intelligence/', FinanceIntelligence.as_view(), name='finance-intelligence'),
    path('simulator/', FinanceSimulator.as_view(), name='finance-simulator'),
    path('alerts/', FinanceAlerts.as_view(), name='finance-alerts'),
    path('reports/export/', FinanceReport.as_view(), name='finance-report-export'),
]
urlpatterns += [
    path("advanced-intelligence/", FinanceAdvancedIntelligenceView.as_view(), name="finance-advanced-intelligence"),
    path("management-intelligence/", FinanceManagementIntelligence.as_view() if hasattr(FinanceManagementIntelligence, "as_view") else FinanceManagementIntelligence, name="finance-management-intelligence"),
]
urlpatterns += [
    path("enterprise/consolidation/", FinanceEnterpriseConsolidationView.as_view(), name="finance-enterprise-consolidation"),
    path("enterprise/models/", FinanceEnterpriseModelsView.as_view(), name="finance-enterprise-models"),
    path("enterprise/sso/", FinanceEnterpriseSsoView.as_view(), name="finance-enterprise-sso"),
    path("enterprise/audit/", FinanceEnterpriseAuditView.as_view(), name="finance-enterprise-audit"),
    path("enterprise/integrations/", FinanceEnterpriseIntegrationsView.as_view(), name="finance-enterprise-integrations"),
    path("enterprise/retention/", FinanceEnterpriseRetentionView.as_view(), name="finance-enterprise-retention"),
]
