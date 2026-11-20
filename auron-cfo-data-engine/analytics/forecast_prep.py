from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from typing import List, Dict, Any, Optional


def _to_dec(val: Any) -> Decimal:
    return Decimal(str(val or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def generate_cash_forecast(
    start_date: date,
    horizon_days: int,  # 7, 30, 60, or 90
    opening_cash: Any,
    receivables: List[Dict[str, Any]],
    payables: List[Dict[str, Any]],
    payroll_items: List[Dict[str, Any]],
    other_expenses: List[Dict[str, Any]],
    scenario_overrides: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Deterministic rules-based cash-flow forecast engine[cite: 5, 6].
    Calculates daily cash trajectory, lowest balance, cash-shortage dates,
    and preserves full input assumptions without mutating source records[cite: 3, 4, 7].

    Supported scenario_overrides (for What-If Simulator)[cite: 3]:
      - collection_multiplier: e.g., Decimal("0.50") for 50% collections, Decimal("0.80") for -20%[cite: 3, 7]
      - collection_delay_days: e.g., 7, 15, or 30[cite: 3]
      - payroll_multiplier: e.g., Decimal("1.10") for +10% payroll[cite: 3, 7]
      - additional_expense: e.g., Decimal("25000.00") one-time outflow[cite: 3]
      - additional_expense_date: optional date (defaults to start_date + 1 day)
    """
    overrides = scenario_overrides or {}
    col_mult = _to_dec(overrides.get("collection_multiplier", "1.00"))
    col_delay = int(overrides.get("collection_delay_days", 0))
    pay_mult = _to_dec(overrides.get("payroll_multiplier", "1.00"))
    add_exp = _to_dec(overrides.get("additional_expense", "0.00"))
    add_exp_dt = overrides.get("additional_expense_date") or (start_date + timedelta(days=1))

    end_date = start_date + timedelta(days=horizon_days)
    open_bal = _to_dec(opening_cash)

    # Map dated inflows & outflows within [start_date, end_date]
    daily_events: Dict[date, Dict[str, Decimal]] = {}
    for offset in range(horizon_days + 1):
        d = start_date + timedelta(days=offset)
        daily_events[d] = {
            "collections": Decimal("0.00"),
            "payroll": Decimal("0.00"),
            "suppliers": Decimal("0.00"),
            "other_expenses": Decimal("0.00"),
        }

    total_collections = Decimal("0.00")
    total_payroll = Decimal("0.00")
    total_suppliers = Decimal("0.00")
    total_other_expenses = Decimal("0.00")

    # 1. Expected Inflows (unsettled receivables only to avoid double-counting)[cite: 5]
    for inv in receivables:
        outstanding = _to_dec(inv.get("outstanding_amount"))
        if outstanding <= Decimal("0.00"):
            continue
        raw_dt = inv.get("expected_collection_date") or inv.get("due_date")
        exp_dt = date.fromisoformat(raw_dt) if isinstance(raw_dt, str) else raw_dt
        adj_dt = exp_dt + timedelta(days=col_delay)
        adj_amt = (outstanding * col_mult).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

        if start_date <= adj_dt <= end_date:
            daily_events[adj_dt]["collections"] += adj_amt
            total_collections += adj_amt

    # 2. Payroll Obligations[cite: 3, 5]
    for pay in payroll_items:
        amt = (_to_dec(pay.get("total_payroll_cost")) * pay_mult).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        raw_dt = pay.get("payment_date")
        pay_dt = date.fromisoformat(raw_dt) if isinstance(raw_dt, str) else raw_dt
        if start_date <= pay_dt <= end_date:
            daily_events[pay_dt]["payroll"] += amt
            total_payroll += amt

    # 3. Supplier Bills (unsettled payables only)[cite: 3, 5]
    for bill in payables:
        outstanding = _to_dec(bill.get("outstanding_amount"))
        if outstanding <= Decimal("0.00"):
            continue
        raw_dt = bill.get("expected_payment_date") or bill.get("due_date")
        bill_dt = date.fromisoformat(raw_dt) if isinstance(raw_dt, str) else raw_dt
        if start_date <= bill_dt <= end_date:
            daily_events[bill_dt]["suppliers"] += outstanding
            total_suppliers += outstanding

    # 4. Other Operating & Planned Expenses[cite: 3, 5]
    for exp in other_expenses:
        amt = _to_dec(exp.get("amount"))
        raw_dt = exp.get("expense_date")
        exp_dt = date.fromisoformat(raw_dt) if isinstance(raw_dt, str) else raw_dt
        if exp_dt is not None and start_date <= exp_dt <= end_date:
            daily_events[exp_dt]["other_expenses"] += amt
            total_other_expenses += amt

    if add_exp > Decimal("0.00") and start_date <= add_exp_dt <= end_date:
        daily_events[add_exp_dt]["other_expenses"] += add_exp
        total_other_expenses += add_exp

    # 5. Compute Day-by-Day Cash Trajectory & Lowest Balance[cite: 3]
    running_cash = open_bal
    lowest_balance = open_bal
    lowest_balance_date = start_date
    negative_cash_dates: List[str] = []
    daily_timeline: List[Dict[str, Any]] = []

    for d in sorted(daily_events.keys()):
        ev = daily_events[d]
        day_in = ev["collections"]
        day_out = ev["payroll"] + ev["suppliers"] + ev["other_expenses"]
        running_cash = running_cash + day_in - day_out

        if running_cash < lowest_balance:
            lowest_balance = running_cash
            lowest_balance_date = d

        if running_cash < Decimal("0.00"):
            negative_cash_dates.append(d.isoformat())

        daily_timeline.append({
            "date": d.isoformat(),
            "inflows": str(day_in),
            "outflows": str(day_out),
            "closing_balance": str(running_cash),
        })

    total_inflows = total_collections
    total_outflows = total_payroll + total_suppliers + total_other_expenses
    closing_cash = open_bal + total_inflows - total_outflows

    return {
        "data_label": "Scenario-based" if overrides else "Estimated/Forecasted",
        "forecast_window_days": horizon_days,
        "period_start": start_date.isoformat(),
        "period_end": end_date.isoformat(),
        "opening_cash": str(open_bal),
        "expected_inflows": str(total_inflows),
        "expected_outflows": str(total_outflows),
        "outflow_breakdown": {
            "payroll": str(total_payroll),
            "suppliers": str(total_suppliers),
            "other_expenses": str(total_other_expenses),
        },
        "projected_closing_cash": str(closing_cash),
        "lowest_projected_balance": str(lowest_balance),
        "lowest_balance_date": lowest_balance_date.isoformat(),
        "negative_cash_dates": negative_cash_dates,
        "assumptions": {
            "collection_multiplier": str(col_mult),
            "collection_delay_days": col_delay,
            "payroll_multiplier": str(pay_mult),
            "additional_expense": str(add_exp),
            "note": "Projected balance depends on expected collections arriving within the forecast window and is not guaranteed cash.",
        },
        "daily_timeline": daily_timeline,
    }