from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Dict, Any, Optional


def _to_dec(val: Any) -> Decimal:
    return Decimal(str(val or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def aggregate_cash_movement(
    transactions: List[Dict[str, Any]],
    period: str = "monthly",  # "daily", "weekly", or "monthly"
) -> List[Dict[str, Any]]:
    """
    Aggregates cash inflows, outflows, and net cash movement by day, week, or month.
    Separates operating vs. non-operating movements so revenue/expenses aren't distorted[cite: 2].
    """
    buckets: Dict[str, Dict[str, Decimal]] = defaultdict(
        lambda: {
            "total_inflow": Decimal("0.00"),
            "total_outflow": Decimal("0.00"),
            "operating_inflow": Decimal("0.00"),
            "operating_outflow": Decimal("0.00"),
            "non_operating_net": Decimal("0.00"),
            "net_cash_movement": Decimal("0.00"),
        }
    )

    for tx in transactions:
        dt = tx["transaction_date"]
        if isinstance(dt, str):
            dt = date.fromisoformat(dt)

        if period == "daily":
            key = dt.isoformat()
        elif period == "weekly":
            iso_year, iso_week, _ = dt.isocalendar()
            key = f"{iso_year}-W{iso_week:02d}"
        else:
            key = dt.strftime("%Y-%m")

        amt_in = _to_dec(tx.get("amount_in"))
        amt_out = _to_dec(tx.get("amount_out"))
        is_non_op = bool(tx.get("is_non_operating", False))

        buckets[key]["total_inflow"] += amt_in
        buckets[key]["total_outflow"] += amt_out
        buckets[key]["net_cash_movement"] += (amt_in - amt_out)

        if is_non_op:
            buckets[key]["non_operating_net"] += (amt_in - amt_out)
        else:
            buckets[key]["operating_inflow"] += amt_in
            buckets[key]["operating_outflow"] += amt_out

    return [
        {"period": k, **{m: str(v) for m, v in metrics.items()}}
        for k, metrics in sorted(buckets.items())
    ]


def compute_ageing_and_concentration(
    items: List[Dict[str, Any]],
    entity_key: str = "customer_name",  # Use "customer_name" for AR, "supplier_name" for AP[cite: 3, 5]
    as_of_date: Optional[date] = None,
) -> Dict[str, Any]:
    """
    Classifies open invoices/bills into exact ageing buckets[cite: 3, 5]:
    Not yet due, 1-30, 31-60, 61-90, Above 90 days overdue[cite: 3],
    and computes entity concentration percentages[cite: 3, 5].
    """
    ref_date = as_of_date or date.today()
    buckets = {
        "not_yet_due": Decimal("0.00"),
        "1_to_30_days": Decimal("0.00"),
        "31_to_60_days": Decimal("0.00"),
        "61_to_90_days": Decimal("0.00"),
        "above_90_days": Decimal("0.00"),
    }
    entity_totals: Dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    total_outstanding = Decimal("0.00")

    for item in items:
        outstanding = _to_dec(item.get("outstanding_amount"))
        if outstanding <= Decimal("0.00"):
            continue

        due_dt = item["due_date"]
        if isinstance(due_dt, str):
            due_dt = date.fromisoformat(due_dt)

        days_overdue = (ref_date - due_dt).days
        if days_overdue <= 0:
            buckets["not_yet_due"] += outstanding
        elif days_overdue <= 30:
            buckets["1_to_30_days"] += outstanding
        elif days_overdue <= 60:
            buckets["31_to_60_days"] += outstanding
        elif days_overdue <= 90:
            buckets["61_to_90_days"] += outstanding
        else:
            buckets["above_90_days"] += outstanding

        entity_name = str(item.get(entity_key, "Unknown")).strip()
        entity_totals[entity_name] += outstanding
        total_outstanding += outstanding

    concentration = []
    for name, amt in sorted(entity_totals.items(), key=lambda x: x[1], reverse=True):
        pct = (
            (amt / total_outstanding * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if total_outstanding > 0
            else Decimal("0.00")
        )
        concentration.append({
            "entity": name,
            "outstanding_amount": str(amt),
            "concentration_pct": str(pct),
        })

    return {
        "as_of_date": ref_date.isoformat(),
        "total_outstanding": str(total_outstanding),
        "ageing_buckets": {k: str(v) for k, v in buckets.items()},
        "concentration": concentration,
    }


def compute_budget_variance(
    budget_lines: List[Dict[str, Any]],
    actual_transactions: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Compares actuals against budget per category/department[cite: 3, 5].
    Variance = Actual - Budget[cite: 3]. Utilisation = (Actual / Budget) * 100[cite: 5].
    Labels favourable/unfavourable based on revenue vs. expense type[cite: 3].
    """
    actual_by_cat: Dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for tx in actual_transactions:
        if tx.get("is_non_operating"):
            continue
        cat = str(tx.get("category", "Uncategorised")).strip()
        amt_in = _to_dec(tx.get("amount_in"))
        amt_out = _to_dec(tx.get("amount_out"))
        actual_by_cat[cat] += (amt_in if amt_in > 0 else amt_out)

    results = []
    for line in budget_lines:
        cat = str(line.get("category", "")).strip()
        b_type = str(line.get("budget_type", "expense")).strip().lower()
        budgeted = _to_dec(line.get("budgeted_amount"))
        actual = actual_by_cat.get(cat, Decimal("0.00"))

        variance = actual - budgeted
        utilisation_pct = (
            (actual / budgeted * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
            if budgeted > 0
            else Decimal("0.00")
        )

        # For expenses: Actual > Budget is Unfavourable; for revenue: Actual >= Budget is Favourable[cite: 3]
        if b_type == "revenue":
            status = "Favourable" if variance >= 0 else "Unfavourable"
        else:
            status = "Unfavourable" if variance > 0 else "Favourable"

        results.append({
            "budget_period": line.get("budget_period"),
            "department": line.get("department"),
            "category": cat,
            "budget_type": b_type,
            "budgeted_amount": str(budgeted),
            "actual_amount": str(actual),
            "variance": str(variance),
            "utilisation_pct": str(utilisation_pct),
            "status": status,
        })

    return results


def compute_payroll_ratio(total_payroll: Any, total_revenue: Any) -> Dict[str, Any]:
    """Calculates Payroll-to-Revenue ratio safely without zero-division errors[cite: 3, 5]."""
    payroll = _to_dec(total_payroll)
    revenue = _to_dec(total_revenue)
    if revenue <= Decimal("0.00"):
        return {"payroll": str(payroll), "revenue": str(revenue), "payroll_ratio_pct": None, "note": "No revenue recorded"}
    ratio = (payroll / revenue * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return {"payroll": str(payroll), "revenue": str(revenue), "payroll_ratio_pct": str(ratio)}