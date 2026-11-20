import os
from datetime import date
from decimal import Decimal
import pandas as pd

from analytics.forecast_prep import generate_cash_forecast
from analytics.aggregations import compute_ageing_and_concentration


def _norm_records(df: pd.DataFrame):
    df.columns = [c.strip().lower() for c in df.columns]
    return df.to_dict(orient="records")


def test_mandatory_december_payroll_scenario_from_excel():
    demo_path = os.path.join("sample_data", "synthetic_demo", "mandatory_december_demo.xlsx")
    assert os.path.exists(demo_path), "Run generate_samples first to create mandatory_december_demo.xlsx"

    open_df = pd.read_excel(demo_path, sheet_name="Opening_Balances")
    opening_cash = Decimal(str(open_df.iloc[0]["Opening_Cash_Balance"]))

    receivables = _norm_records(pd.read_excel(demo_path, sheet_name="Receivables"))
    payroll = _norm_records(pd.read_excel(demo_path, sheet_name="Payroll_Summary"))
    payables = _norm_records(pd.read_excel(demo_path, sheet_name="Payables"))
    expenses = _norm_records(pd.read_excel(demo_path, sheet_name="Other_Expenses"))

    # 1. Baseline 30-day December forecast: 5,00,000 + 2,00,000 - 3,00,000 - 1,00,000 - 50,000 = 2,50,000[cite: 6, 7]
    baseline = generate_cash_forecast(
        start_date=date(2026, 12, 1),
        horizon_days=30,
        opening_cash=opening_cash,
        receivables=receivables,
        payables=payables,
        payroll_items=payroll,
        other_expenses=expenses,
    )
    assert baseline["opening_cash"] == "500000.00"
    assert baseline["expected_inflows"] == "200000.00"
    assert baseline["expected_outflows"] == "450000.00"
    assert baseline["projected_closing_cash"] == "250000.00"

    # 2. Collection delay test: 2,00,000 delayed 30 days beyond Dec 31 -> 5,00,000 - 4,50,000 = 50,000[cite: 7]
    delayed = generate_cash_forecast(
        start_date=date(2026, 12, 1),
        horizon_days=30,
        opening_cash=opening_cash,
        receivables=receivables,
        payables=payables,
        payroll_items=payroll,
        other_expenses=expenses,
        scenario_overrides={"collection_delay_days": 30},
    )
    assert delayed["projected_closing_cash"] == "50000.00"

    # 3. 50% collection test: 5,00,000 + 1,00,000 - 4,50,000 = 1,50,000[cite: 7]
    half_col = generate_cash_forecast(
        start_date=date(2026, 12, 1),
        horizon_days=30,
        opening_cash=opening_cash,
        receivables=receivables,
        payables=payables,
        payroll_items=payroll,
        other_expenses=expenses,
        scenario_overrides={"collection_multiplier": "0.50"},
    )
    assert half_col["projected_closing_cash"] == "150000.00"

    # 4. Payroll +10% test: Payroll becomes 3,30,000 -> Closing cash = 2,20,000[cite: 7]
    payroll_hike = generate_cash_forecast(
        start_date=date(2026, 12, 1),
        horizon_days=30,
        opening_cash=opening_cash,
        receivables=receivables,
        payables=payables,
        payroll_items=payroll,
        other_expenses=expenses,
        scenario_overrides={"payroll_multiplier": "1.10"},
    )
    assert payroll_hike["projected_closing_cash"] == "220000.00"


def test_ageing_reconciles_to_total_outstanding():
    items = [
        {"customer_name": "Cust A", "due_date": "2026-12-20", "outstanding_amount": "70000.00"},
        {"customer_name": "Cust B", "due_date": "2026-11-15", "outstanding_amount": "30000.00"},
    ]
    res = compute_ageing_and_concentration(items, as_of_date=date(2026, 12, 1))
    assert res["total_outstanding"] == "100000.00"
    assert res["ageing_buckets"]["not_yet_due"] == "70000.00"
    assert res["ageing_buckets"]["1_to_30_days"] == "30000.00"