
from django.db.models import Sum, Count, Q
from django.utils.dateparse import parse_date

from rest_framework.views import APIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied, ValidationError

from accounts.models import OrganisationMembership
from accounts.permissions import has_organisation_permission
from transactions.models import Transaction


class DepartmentReportView(APIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):

        # Find active memberships with an assigned department.
        memberships = OrganisationMembership.objects.filter(
            user=request.user,
            status="active",
            department__is_active=True,
            organization__approval_status="approved"
        ).select_related(
            "organization",
            "department",
            "role"
        )

        start_date = request.query_params.get("start_date")
        end_date = request.query_params.get("end_date")

        if start_date:
            start_date = parse_date(start_date)
            if not start_date:
                raise ValidationError({
                    "start_date": "Use YYYY-MM-DD format."
                })

        if end_date:
            end_date = parse_date(end_date)
            if not end_date:
                raise ValidationError({
                    "end_date": "Use YYYY-MM-DD format."
                })

        if start_date and end_date and start_date > end_date:
            raise ValidationError({
                "date": "Start date cannot be after end date."
            })

        reports = []

        for membership in memberships:

            organization = membership.organization
            department = membership.department

            # Check dedicated department report permission.
            if not has_organisation_permission(
                request.user,
                organization,
                "reports.view_department_report"
            ):
                continue

            transactions = Transaction.objects.filter(
                organization=organization,
                branch__department=department
            )

            if start_date:
                transactions = transactions.filter(
                    transaction_date__gte=start_date
                )

            if end_date:
                transactions = transactions.filter(
                    transaction_date__lte=end_date
                )

            # Keep different currencies separate.
            currency_reports = transactions.values(
                "currency"
            ).annotate(
                total_revenue=Sum(
                    "amount",
                    filter=Q(transaction_type="revenue")
                ),
                total_expenses=Sum(
                    "amount",
                    filter=Q(transaction_type="expense")
                ),
                transaction_count=Count("id")
            ).order_by("currency")

            currency_data = []

            for item in currency_reports:

                revenue = item["total_revenue"] or 0
                expenses = item["total_expenses"] or 0

                currency_data.append({
                    "currency": item["currency"],
                    "total_revenue": revenue,
                    "total_expenses": expenses,
                    "net_amount": revenue - expenses,
                    "transaction_count": item["transaction_count"],
                })

            reports.append({
                "organization_id": organization.id,
                "organization_name": organization.name,
                "department_id": department.id,
                "department_name": department.name,
                "financial_summary": currency_data,
            })

        if not reports:
            raise PermissionDenied(
                "You do not have access to any department reports."
            )

        return Response({
            "message": "Department reports retrieved successfully.",
            "reports": reports,
        })
