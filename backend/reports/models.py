
from organizations.models import Department


class DepartmentReport(Department):

    class Meta:
        proxy = True
        default_permissions = ()
        permissions = [
            (
                "view_department_report",
                "Can view department reports"
            ),
        ]
