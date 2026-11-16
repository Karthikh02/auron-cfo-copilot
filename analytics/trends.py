from collections import defaultdict
from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional


def _to_dec(val: Any) -> Decimal:
    if val is None or val == "":
        return Decimal("0.00")
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def compute_mom_growth(current_value: Decimal, previous_value: Decimal) -> Optional[Decimal]:
    """Section 7.3: Growth = (Current - Previous) / Previous * 100 (handles zero safely)."""
    curr = _to_dec(current_value)
    prev = _to_dec(previous_value)
    if prev == Decimal("0.00"):
        return None
    return (((curr - prev) / prev) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def aggregate_by_category(records: List[Dict[str, Any]], amount_field: str = "amount") -> List[Dict[str, Any]]:
    """Section 6.2: Revenue / Expense breakdown by category."""
    totals: Dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for r in records:
        cat = str(r.get("category") or r.get("revenue_category") or "Uncategorised").strip()
        amt = _to_dec(r.get(amount_field) or r.get("amount_in") or r.get("amount_out"))
        totals[cat] += amt
    return [
        {"category": k, "total_amount": v.quantize(Decimal("0.01"))}
        for k, v in sorted(totals.items(), key=lambda x: x[1], reverse=True)
    ]


def aggregate_by_department(records: List[Dict[str, Any]], amount_field: str = "amount") -> List[Dict[str, Any]]:
    """Section 6.2: Department-level spending rollup."""
    totals: Dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
    for r in records:
        dept = str(r.get("department") or "General").strip()
        amt = _to_dec(r.get(amount_field) or r.get("amount_out"))
        totals[dept] += amt
    return [
        {"department": k, "total_amount": v.quantize(Decimal("0.01"))}
        for k, v in sorted(totals.items(), key=lambda x: x[1], reverse=True)
    ]


def compute_budget_vs_actual(
    budgets: List[Dict[str, Any]],
    actual_expenses: List[Dict[str, Any]],
    period: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """Module 9 & Section 7.3: Variance = Actual - Budget; Utilisation = Actual / Budget * 100."""
    budget_map: Dict[tuple, Decimal] = defaultdict(lambda: Decimal("0.00"))
    actual_map: Dict[tuple, Decimal] = defaultdict(lambda: Decimal("0.00"))

    for b in budgets:
        if period and str(b.get("budget_period", "")) != period:
            continue
        key = (str(b.get("department") or "General"), str(b.get("category") or "General"))
        budget_map[key] += _to_dec(b.get("budgeted_amount"))

    for e in actual_expenses:
        exp_date = str(e.get("expense_date") or e.get("transaction_date") or "")
        if period and not exp_date.startswith(period):
            continue
        key = (str(e.get("department") or "General"), str(e.get("category") or "General"))
        actual_map[key] += _to_dec(e.get("amount") or e.get("amount_out"))

    results = []
    for key in sorted(set(budget_map.keys()) | set(actual_map.keys())):
        b_amt = budget_map[key]
        a_amt = actual_map[key]
        variance = (a_amt - b_amt).quantize(Decimal("0.01"))
        util = ((a_amt / b_amt) * Decimal("100")).quantize(Decimal("0.01")) if b_amt > Decimal("0.00") else None
        results.append({
            "department": key[0],
            "category": key[1],
            "budgeted_amount": b_amt,
            "actual_amount": a_amt,
            "variance": variance,
            "status": "unfavourable" if variance > Decimal("0.00") else "favourable",
            "utilisation_pct": util,
        })
    return results


def compute_payroll_to_revenue_ratio(total_payroll: Decimal, total_revenue: Decimal) -> Optional[Decimal]:
    """Module 8 & Section 7.3: Payroll Ratio = Payroll / Revenue * 100."""
    rev = _to_dec(total_revenue)
    if rev == Decimal("0.00"):
        return None
    return ((_to_dec(total_payroll) / rev) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def evaluate_mandatory_december_scenarios(
    opening_cash: Decimal = Decimal("500000.00"),
    expected_collections: Decimal = Decimal("200000.00"),
    monthly_payroll: Decimal = Decimal("300000.00"),
    other_expenses: Decimal = Decimal("50000.00"),
    supplier_bills: Decimal = Decimal("100000.00"),
) -> Dict[str, Any]:
    """Section 10: Mandatory December Payroll Affordability & What-If Scenarios."""
    oc = _to_dec(opening_cash)
    col = _to_dec(expected_collections)
    pay = _to_dec(monthly_payroll)
    oth = _to_dec(other_expenses)
    sup = _to_dec(supplier_bills)

    baseline_closing = oc + col - pay - oth - sup
    delayed_collections_closing = oc - pay - oth - sup
    half_collections_closing = oc + (col * Decimal("0.50")) - pay - oth - sup
    payroll_plus_10_closing = oc + col - (pay * Decimal("1.10")) - oth - sup
    revenue_minus_20_closing = oc + (col * Decimal("0.80")) - pay - oth - sup

    return {
        "inputs": {
            "opening_cash": oc,
            "expected_collections": col,
            "monthly_payroll": pay,
            "other_expenses": oth,
            "supplier_bills": sup,
        },
        "baseline_projected_closing": baseline_closing.quantize(Decimal("0.01")),
        "if_collections_delayed_beyond_period": delayed_collections_closing.quantize(Decimal("0.01")),
        "if_collections_only_50_pct": half_collections_closing.quantize(Decimal("0.01")),
        "if_payroll_increases_10_pct": payroll_plus_10_closing.quantize(Decimal("0.01")),
        "if_revenue_falls_20_pct": revenue_minus_20_closing.quantize(Decimal("0.01")),
        "payroll_affordable_without_collections": (oc - pay) >= Decimal("0.00"),
    }