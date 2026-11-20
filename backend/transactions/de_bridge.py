import os
import sys
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Any, Dict, List, Optional

from django.db.models import Sum


def _resolve_de_engine_path() -> Optional[Path]:
    env_path = os.environ.get("AURON_DATA_ENGINE_PATH", "").strip()
    candidates = []
    if env_path:
        candidates.append(Path(env_path))

    here = Path(__file__).resolve()
    # backend/transactions/de_bridge.py -> parents[2] is auron-cfo-fullstack
    fullstack_root = here.parents[2]
    candidates.extend([
        fullstack_root / "auron-cfo-data-engine",
        fullstack_root / "auron_cfo_data_engine",
        fullstack_root.parent / "auron-cfo-data-engine",
        Path(r"C:\Users\dhana\OneDrive\Desktop\auron-cfo-data-engine"),
    ])

    for candidate in candidates:
        if candidate.exists() and (candidate / "pipelines" / "categorisation.py").exists():
            return candidate
    return None


DE_ENGINE_PATH = _resolve_de_engine_path()
if DE_ENGINE_PATH is not None and str(DE_ENGINE_PATH) not in sys.path:
    sys.path.insert(0, str(DE_ENGINE_PATH))

from pipelines.categorisation import categorise_transactions  # noqa: E402
from analytics.quality_metrics import compute_data_quality_summary  # noqa: E402
from analytics.aggregations import aggregate_cash_movement, compute_payroll_ratio  # noqa: E402
from analytics.forecast_prep import generate_cash_forecast  # noqa: E402


def suggest_category_for_row(
    description: str,
    transaction_type: str,
    amount: Decimal,
    existing_category_name: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Runs DE categorise_transactions on a single imported row and returns
    suggested category metadata without mutating Django's row validation.
    """
    amt_in = amount if transaction_type == "revenue" else Decimal("0.00")
    amt_out = amount if transaction_type == "expense" else Decimal("0.00")

    record = {
        "description": description,
        "amount_in": str(amt_in),
        "amount_out": str(amt_out),
    }
    if existing_category_name:
        record["category"] = existing_category_name

    categorised = categorise_transactions([record])[0]
    return {
        "suggested_category": categorised.get("category"),
        "needs_review": bool(categorised.get("needs_review", False)),
        "is_non_operating": bool(categorised.get("is_non_operating", False)),
        "is_recurring": bool(categorised.get("is_recurring", False)),
    }


def build_import_quality_report(
    organisation_id: str,
    valid_records: List[Dict[str, Any]],
    invalid_records: List[Dict[str, Any]],
    exact_duplicates: Optional[List[Dict[str, Any]]] = None,
    review_duplicates: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    """Computes DE data quality metrics for an import batch."""
    return compute_data_quality_summary(
        organisation_id=str(organisation_id),
        valid_records=valid_records,
        invalid_records=invalid_records,
        exact_duplicates=exact_duplicates or [],
        review_duplicates=review_duplicates or [],
    )


def transactions_queryset_to_de_records(queryset) -> List[Dict[str, Any]]:
    """
    Converts Django Transaction rows into the dict shape expected by
    aggregate_cash_movement.
    """
    de_rows: List[Dict[str, Any]] = []
    for tx in queryset:
        amt = tx.amount or Decimal("0.00")
        is_revenue = tx.transaction_type == "revenue"
        cat_name = tx.category.name if getattr(tx, "category", None) else "Uncategorised"
        is_non_op = cat_name in {
            "Internal Transfer",
            "Loan Proceeds",
            "Loan Repayment",
            "Tax Payment",
            "Refund",
        }
        de_rows.append({
            "transaction_date": tx.transaction_date,
            "amount_in": amt if is_revenue else Decimal("0.00"),
            "amount_out": Decimal("0.00") if is_revenue else amt,
            "category": cat_name,
            "is_non_operating": is_non_op,
        })
    return de_rows


def build_finance_analytics_payload(
    queryset,
    period: str = "monthly",
    horizon_days: int = 30,
    opening_cash: Optional[Decimal] = None,
) -> Dict[str, Any]:
    """
    Produces cash movement series, payroll ratio, and a baseline cash forecast
    from Django Transaction rows using DE analytics modules.
    """
    de_records = transactions_queryset_to_de_records(queryset)
    cash_movement = aggregate_cash_movement(de_records, period=period)

    total_revenue = (
        queryset.filter(transaction_type="revenue").aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )
    total_expense = (
        queryset.filter(transaction_type="expense").aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )
    payroll_expense = (
        queryset.filter(
            transaction_type="expense",
            category__name__icontains="salar",
        ).aggregate(total=Sum("amount"))["total"]
        or Decimal("0.00")
    )

    computed_opening = (
        opening_cash if opening_cash is not None else (total_revenue - total_expense)
    )
    payroll_ratio = compute_payroll_ratio(payroll_expense, total_revenue)

    forecast = generate_cash_forecast(
        start_date=date.today(),
        horizon_days=horizon_days,
        opening_cash=computed_opening,
        receivables=[],
        payables=[],
        payroll_items=[],
        other_expenses=[],
    )

    return {
        "period": period,
        "cash_movement": cash_movement,
        "payroll_ratio": payroll_ratio,
        "forecast": forecast,
    }


from accounts.models import OrganisationMembership  # noqa: E402
from accounts.permissions import has_organisation_permission  # noqa: E402
from organizations.models import TransactionCategory  # noqa: E402
from transactions.models import Transaction  # noqa: E402


def resolve_import_category(
    organization,
    description: str,
    transaction_type: str,
    amount: Decimal,
    existing_category=None,
):
    """
    Returns an active TransactionCategory if existing_category is already set,
    or if DE categorise_transactions suggests a matching active category name.
    """
    if existing_category is not None:
        return existing_category

    suggestion = suggest_category_for_row(
        description=description,
        transaction_type=transaction_type,
        amount=amount,
    )
    suggested_name = (suggestion.get("suggested_category") or "").strip()
    if not suggested_name:
        return None

    return TransactionCategory.objects.filter(
        organization=organization,
        category_type=transaction_type,
        is_active=True,
        name__iexact=suggested_name,
    ).first()


def get_user_transaction_analytics(
    user,
    organization_id=None,
    period: str = "monthly",
    horizon_days: int = 30,
) -> Dict[str, Any]:
    """
    Filters transactions for approved organizations where the user has view permission,
    then runs DE analytics and forecast helpers.
    """
    memberships = OrganisationMembership.objects.filter(
        user=user,
        status="active",
        organization__approval_status="approved",
    ).select_related("organization")

    allowed_org_ids = [
        m.organization_id
        for m in memberships
        if has_organisation_permission(
            user,
            m.organization,
            "transactions.view_transaction",
        )
    ]

    queryset = Transaction.objects.filter(
        organization_id__in=allowed_org_ids
    ).select_related("organization", "category")

    if organization_id is not None:
        queryset = queryset.filter(organization_id=organization_id)

    return build_finance_analytics_payload(
        queryset=queryset,
        period=period,
        horizon_days=horizon_days,
    )