
from django.urls import path

from .views import DepartmentReportView


urlpatterns = [
    path(
        "department/",
        DepartmentReportView.as_view(),
        name="department-report"
    ),
]
