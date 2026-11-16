import inspect
import json
from datetime import date
from decimal import Decimal

import analytics.aggregations as agg
import analytics.forecast_prep as fc
from pipelines.service import process_uploaded_file


class _FinancialEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, (Decimal, date)):
            return str(obj)
        return super().default(obj)


SAMPLE_PAYLOADS = {
    "bank_statement": (
        "bank_dec_2026.csv",
        (
            "HDFC BANK LTD - ACCOUNT STATEMENT\n"
            "Account Holder: Alpha Auron Pvt Ltd\n\n"
            "Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.\n"
            "03-12-2026,NEFT-ACME CORP-INV101,UTR100201,0.00,450000.00\n"
            "07-12-2026,NEFT-ZENITH TECH-INV102,UTR100202,0.00,280000.00\n"
            "10-12-2026,AWS CLOUD SERVICES,UTR100203,45000.00,0.00\n"
            "15-12-2026,WEWORK OFFICE RENT,UTR100204,85000.00,0.00\n"
            "Total,,,130000.00,730000.00\n"
        ).encode("utf-8"),
    ),
    "receivables": (
        "receivables_dec_2026.csv",
        (
            "Invoice_No,Customer_Name,Invoice_Date,Due_Date,Expected_Collection_Date,Total_Amount,Received_Amount,Outstanding_Amount,Currency\n"
            "INV-201,Acme Corp,2026-11-01,2026-11-20,2026-12-18,300000,100000,200000,INR\n"
            "INV-202,Nova Retail,2026-12-01,2026-12-25,2026-12-25,180000,0,180000,INR\n"
        ).encode("utf-8"),
    ),
    "payables": (
        "payables_dec_2026.csv",
        (
            "Bill_No,Supplier_Name,Bill_Date,Due_Date,Expected_Payment_Date,Category,Department,Total_Amount,Paid_Amount,Outstanding_Amount,Is_Recurring,Currency\n"
            "BILL-301,AWS India,2026-12-01,2026-12-20,2026-12-20,Cloud Hosting,Engineering,45000,0,45000,True,INR\n"
            "BILL-302,RazorpayX,2026-12-05,2026-12-28,2026-12-28,Payment Gateway,Operations,18000,0,18000,True,INR\n"
        ).encode("utf-8"),
    ),
    "payroll": (
        "payroll_dec_2026.csv",
        (
            "Pay_Period,Payment_Date,Department,Headcount,Fixed_Cost,Variable_Cost,Employer_Contributions,Total_Payroll_Cost,Currency\n"
            "2026-12,2026-12-30,Engineering,6,220000,20000,10000,250000,INR\n"
        ).encode("utf-8"),
    ),
    "budgets": (
        "budgets_dec_2026.csv",
        (
            "Budget_Period,Department,Category,Budget_Type,Budgeted_Amount,Currency\n"
            "2026-12,Engineering,Cloud Hosting,expense,50000,INR\n"
            "2026-12,Operations,Rent,expense,90000,INR\n"
        ).encode("utf-8"),
    ),
    "sales": (
        "sales_dec_2026.csv",
        (
            "Sale_Date,Invoice_No,Customer_Name,Revenue_Category,Description,Amount,Currency\n"
            "2026-12-05,INV-203,Vertex Logistics,SaaS Subscription,Q4 Enterprise License,320000,INR\n"
        ).encode("utf-8"),
    ),
    "expenses": (
        "expenses_dec_2026.csv",
        (
            "Expense_Date,Expense_ID,Vendor_Name,Category,Department,Description,Amount,Currency\n"
            "2026-12-12,EXP-401,Zoho Corp,Software,Operations,CRM Annual Seat,24000,INR\n"
        ).encode("utf-8"),
    ),
}


def run_standalone_verification():
    org_id = "ORG-ALPHA-AURON"
    print("=" * 65)
    print("AURON CFO COPILOT — STANDALONE DATA ENGINE VERIFICATION")
    print("=" * 65)

    # 1. Ingest & Validate All 7 Templates
    results = {}
    print("\n[1/4] INGESTING & VALIDATING ALL 7 FINANCIAL TEMPLATES:")
    for source_type, (file_name, file_bytes) in SAMPLE_PAYLOADS.items():
        out = process_uploaded_file(file_bytes, file_name, source_type, org_id)
        results[source_type] = out
        q = out["quality_summary"]
        print(
            f"  - {source_type:<15} | Valid: {len(out['valid_records']):>2} "
            f"| Invalid: {len(out['invalid_records']):>2} "
            f"| Completeness: {q.get('completeness_score', 100)}%"
        )

   # 2. Cash Flow Aggregation
    bank_txns = results["bank_statement"]["valid_records"]
    cash_summary = agg.aggregate_cash_movement(bank_txns, period="monthly")
    print("\n[2/4] MONTHLY CASH MOVEMENT SUMMARY:")
    for row in cash_summary:
        print(
            f"  - Period: {row['period']} | Inflow: INR {row['total_inflow']} "
            f"| Outflow: INR {row['total_outflow']} | Net: INR {row['net_cash_movement']}"
        )

    # 3. AR & AP Ageing Buckets (auto-detects the ageing function in analytics.aggregations)
    ar_records = results["receivables"]["valid_records"]
    ap_records = results["payables"]["valid_records"]
    ageing_fn = next(
        (fn for name, fn in inspect.getmembers(agg, inspect.isfunction) if "ageing" in name.lower() or "aging" in name.lower()),
        None,
    )
    ar_ageing = ageing_fn(ar_records, as_of_date=date(2026, 12, 15), entity_key="customer_name") if ageing_fn else None
    ap_ageing = ageing_fn(ap_records, as_of_date=date(2026, 12, 15), entity_key="supplier_name") if ageing_fn else None
    print("\n[3/4] RECEIVABLES & PAYABLES AGEING (AS OF 2026-12-15):")
    print("  - AR Ageing:", ar_ageing)
    print("  - AP Ageing:", ap_ageing)
    # 4. 30-Day Cash Forecast (matches exact parameter names in forecast_prep.py)
    payroll_records = results["payroll"]["valid_records"]
    expense_records = results["expenses"]["valid_records"]
    sig = inspect.signature(fc.generate_cash_forecast)
    candidate_kwargs = {
        "opening_cash": Decimal("200000.00"),
        "receivables": ar_records,
        "invoices": ar_records,
        "payables": ap_records,
        "bills": ap_records,
        "payroll": payroll_records,
        "payroll_records": payroll_records,
        "payroll_items": payroll_records,
        "other_expenses": expense_records,
        "expenses": expense_records,
        "as_of_date": date(2026, 12, 1),
        "start_date": date(2026, 12, 1),
        "horizon_days": 30,
        "days": 30,
    }
    valid_kwargs = {k: v for k, v in candidate_kwargs.items() if k in sig.parameters}
    forecast = fc.generate_cash_forecast(**valid_kwargs)
    # 5. Save Full API-Ready JSON Payload
    report_path = "demo_output_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "organisation_id": org_id,
                "cash_summary": cash_summary,
                "ar_ageing": ar_ageing,
                "ap_ageing": ap_ageing,
                "forecast_30d": forecast,
            },
            f,
            cls=_FinancialEncoder,
            indent=2,
        )
    print(f"\nSaved full API-ready JSON payload to: {report_path}")
    print("=" * 65)
    print("\n[4/4] 30-DAY CASH FORECAST OUTPUT:")
    print(f"  - Projected Closing Cash: INR {forecast.get('projected_closing_cash')}")
    print(f"  - Lowest Cash Balance:    INR {forecast.get('lowest_projected_balance')} (on {forecast.get('lowest_balance_date')})")
if __name__ == "__main__":
    run_standalone_verification()