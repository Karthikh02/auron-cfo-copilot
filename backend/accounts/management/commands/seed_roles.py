
from django.core.management.base import BaseCommand
from accounts.models import Role


class Command(BaseCommand):

    help = 'Create default system roles'

    def handle(self, *args, **kwargs):

        roles = [
            {
                'name': 'Business Owner',
                'code': 'business-owner',
                'description': 'Manages the organisation and its users.',
            },
            {
                'name': 'CFO / Finance Head',
                'code': 'cfo-finance-head',
                'description': 'Manages financial analysis and forecasting.',
            },
            {
                'name': 'Finance Manager',
                'code': 'finance-manager',
                'description': 'Manages financial records and reports.',
            },
            {
                'name': 'Accountant',
                'code': 'accountant',
                'description': 'Manages authorised accounting records.',
            },
            {
                'name': 'Department Manager',
                'code': 'department-manager',
                'description': 'Reviews department budgets and spending.',
            },
            {
                'name': 'Auditor / Viewer',
                'code': 'auditor-viewer',
                'description': 'Views authorised financial records and reports.',
            },
        ]

        for role_data in roles:

            role, created = Role.objects.get_or_create(
                code=role_data['code'],
                defaults={
                    **role_data,
                    'is_system_role': True,
                }
            )

            if created:
                self.stdout.write(
                    self.style.SUCCESS(
                        f"Created role: {role.name}"
                    )
                )
            else:
                self.stdout.write(
                    f"Role already exists: {role.name}"
                )

        self.stdout.write(
            self.style.SUCCESS('Default roles setup completed.')
        )
