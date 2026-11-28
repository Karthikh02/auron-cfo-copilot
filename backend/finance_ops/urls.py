from django.urls import path
from .views import FinanceRecordListCreate, FinanceRecordDetail, FinanceAnalytics, FinanceSimulator, FinanceAlerts, FinanceReport, FinanceIntelligence

urlpatterns = [
    path('records/', FinanceRecordListCreate.as_view(), name='finance-records'),
    path('records/<int:pk>/', FinanceRecordDetail.as_view(), name='finance-record-detail'),
    path('analytics/', FinanceAnalytics.as_view(), name='finance-analytics'),
    path('intelligence/', FinanceIntelligence.as_view(), name='finance-intelligence'),
    path('simulator/', FinanceSimulator.as_view(), name='finance-simulator'),
    path('alerts/', FinanceAlerts.as_view(), name='finance-alerts'),
    path('reports/export/', FinanceReport.as_view(), name='finance-report-export'),
]
