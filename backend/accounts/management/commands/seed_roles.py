
from django.core.management.base import BaseCommand
from django.contrib.auth.models import Permission
from django.contrib.contenttypes.models import ContentType

from accounts.models import Role


class Command(BaseCommand):

    help = "Create default system roles and assign permissions"

    ROLE_PERMISSIONS = {

        
"business-owner": [
    "organizations.view_organization",
    "organizations.view_department",
    "organizations.view_branch",
    "organizations.view_financialaccount",
    "organizations.view_openingbalance",
    "organizations.view_organizationfinancialsettings",
    "organizations.view_transactioncategory",

    "transactions.view_transaction",
    "transactions.add_transaction",
    "transactions.change_transaction",
    "transactions.review_transaction",
    "transactions.view_transactioncategoryhistory",

    "imports.view_financialimport",
    "accounts.view_organisationmembership",
    "accounts.view_organizationinvitation",
],


        "cfo-finance-head": [
            "organizations.view_organization",
            "organizations.view_department",
            "organizations.view_branch",
            "organizations.view_financialaccount",
            "organizations.view_openingbalance",
            "organizations.view_organizationfinancialsettings",
            "organizations.view_transactioncategory",
            "transactions.view_transaction",
            "transactions.view_transactioncategoryhistory",
            "imports.view_financialimport",
        ],

        "finance-manager": [
            "organizations.view_financialaccount",
            "organizations.view_openingbalance",
            "organizations.view_transactioncategory",
            "organizations.add_transactioncategory",
            "organizations.change_transactioncategory",
            "transactions.view_transaction",
            "transactions.add_transaction",
            "transactions.change_transaction",
            "imports.view_financialimport",
            "imports.add_financialimport",
            "imports.change_financialimport",
            "transactions.review_transaction",
        ],

        "accountant": [
            "organizations.view_financialaccount",
            "organizations.view_openingbalance",
            "organizations.view_transactioncategory",
            "transactions.view_transaction",
            "imports.view_financialimport",
            "transactions.review_transaction",
        ],

        "department-manager": [
            "organizations.view_department",
            "reports.view_department_report",
        ],

        "auditor-viewer": [
            "organizations.view_organization",
            "organizations.view_department",
            "organizations.view_branch",
            "organizations.view_financialaccount",
            "organizations.view_openingbalance",
            "organizations.view_transactioncategory",
            "transactions.view_transaction",
            "transactions.view_transactioncategoryhistory",
            "imports.view_financialimport",
        ],
    }

    def handle(self, *args, **kwargs):

        roles = [
            {
                "name": "Business Owner",
                "code": "business-owner",
                "description": "Views the complete organisation financial position.",
            },
            {
                "name": "CFO / Finance Head",
                "code": "cfo-finance-head",
                "description": "Analyses financial data, forecasts and reports.",
            },
            {
                "name": "Finance Manager",
                "code": "finance-manager",
                "description": "Manages imports, categorisation and financial records.",
            },
            {
                "name": "Accountant",
                "code": "accountant",
                "description": "Reviews transactions and financial summaries.",
            },
            {
                "name": "Department Manager",
                "code": "department-manager",
                "description": "Views authorised reports for their assigned department only.",
            },
            {
                "name": "Auditor / Viewer",
                "code": "auditor-viewer",
                "description": "Has read-only access to permitted financial records and reports.",
            },
        ]

        content_types = ContentType.objects.filter(
            app_label__in=[
                "transactions",
                "organizations",
                "imports",
                "accounts",
            ]
        )

        available_permissions = Permission.objects.filter(
            content_type__in=content_types
        ).select_related("content_type")

        permission_map = {
            f"{permission.content_type.app_label}.{permission.codename}": permission
            for permission in available_permissions
        }

        for role_data in roles:

            role, created = Role.objects.get_or_create(
                code=role_data["code"],
                defaults={
                    **role_data,
                    "is_system_role": True,
                }
            )

            if not created:
                role.name = role_data["name"]
                role.description = role_data["description"]
                role.is_system_role = True
                role.save()

            permission_codes = self.ROLE_PERMISSIONS.get(
                role.code, []
            )

            role_permissions = []

            for code in permission_codes:

                permission = permission_map.get(code)

                if permission:
                    role_permissions.append(permission)
                else:
                    self.stdout.write(
                        self.style.WARNING(
                            f"Permission not found: {code}"
                        )
                    )

            role.permissions.set(role_permissions)

            self.stdout.write(
                self.style.SUCCESS(
                    f"Configured role: {role.name} "
                    f"({len(role_permissions)} permissions)"
                )
            )

        self.stdout.write(
            self.style.SUCCESS(
                "Default roles and permissions setup completed."
            )
        )
