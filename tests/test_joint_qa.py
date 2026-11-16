import time
from decimal import Decimal
import pandas as pd

from pipelines.service import process_uploaded_file
from analytics.aggregations import aggregate_cash_movement


def test_messy_bank_statement_headers_and_footers():
    messy_csv = (
        "HDFC BANK LTD - ACCOUNT STATEMENT\n"
        "Account Holder: Alpha Auron Pvt Ltd\n"
        "Period: 01-12-2026 to 31-12-2026\n"
        "\n"
        "Date,Narration,Chq./Ref.No.,Withdrawal Amt.,Deposit Amt.\n"
        "05-12-2026,\"NEFT-CLIENT-APEX\nINVOICE 101\",UTR998877,0.00,200000.00\n"
        "10-12-2026,AWS CLOUD HOSTING,UTR998878,25000.00,0.00\n"
        "Total,,,25000.00,200000.00\n"
    ).encode("utf-8")

    out = process_uploaded_file(messy_csv, "hdfc_dec.csv", "bank_statement", "ORG-A")

    assert len(out["valid_records"]) == 2
    assert out["valid_records"][0]["amount_in"] == Decimal("200000.00")
    assert "NEFT-CLIENT-APEX INVOICE 101" in out["valid_records"][0]["description"]


def test_all_six_remaining_templates():
    ar_csv = b"Invoice_No,Customer_Name,Invoice_Date,Due_Date,Expected_Collection_Date,Total_Amount,Received_Amount,Outstanding_Amount,Currency\nINV-1,Client A,2026-12-01,2026-12-20,2026-12-20,100000,0,100000,INR\n"
    ap_csv = b"Bill_No,Supplier_Name,Bill_Date,Due_Date,Expected_Payment_Date,Category,Department,Total_Amount,Paid_Amount,Outstanding_Amount,Is_Recurring,Currency\nBILL-1,Vendor X,2026-12-02,2026-12-25,2026-12-25,Software,Tech,40000,0,40000,True,INR\n"
    pay_csv = b"Pay_Period,Payment_Date,Department,Headcount,Fixed_Cost,Variable_Cost,Employer_Contributions,Total_Payroll_Cost,Currency\n2026-12,2026-12-31,Tech,5,150000,10000,0,160000,INR\n"
    bud_csv = b"Budget_Period,Department,Category,Budget_Type,Budgeted_Amount,Currency\n2026-12,Tech,Software,expense,50000,INR\n"
    sales_csv = b"Sale_Date,Invoice_No,Customer_Name,Revenue_Category,Description,Amount,Currency\n2026-12-05,INV-2,Client B,SaaS,Annual Plan,120000,INR\n"
    exp_csv = b"Expense_Date,Expense_ID,Vendor_Name,Category,Department,Description,Amount,Currency\n2026-12-08,EXP-1,WeWork,Rent,Ops,Office Desk,35000,INR\n"

    assert len(process_uploaded_file(ar_csv, "ar.csv", "receivables", "ORG-A")["valid_records"]) == 1
    assert len(process_uploaded_file(ap_csv, "ap.csv", "payables", "ORG-A")["valid_records"]) == 1
    assert len(process_uploaded_file(pay_csv, "pay.csv", "payroll", "ORG-A")["valid_records"]) == 1
    assert len(process_uploaded_file(bud_csv, "bud.csv", "budgets", "ORG-A")["valid_records"]) == 1
    assert len(process_uploaded_file(sales_csv, "sales.csv", "sales", "ORG-A")["valid_records"]) == 1
    assert len(process_uploaded_file(exp_csv, "exp.csv", "expenses", "ORG-A")["valid_records"]) == 1


def test_multi_tenant_isolation():
    org_a_csv = b"Account_ID,Txn_Date,Reference_No,Description,Credit,Debit,Currency\nA1,2026-12-01,R1,Sales A,500000,0,INR\n"
    org_b_csv = b"Account_ID,Txn_Date,Reference_No,Description,Credit,Debit,Currency\nB1,2026-12-01,R2,Sales B,10000,0,INR\n"

    res_a = process_uploaded_file(org_a_csv, "a.csv", "bank_statement", "ORG-A")["valid_records"]
    res_b = process_uploaded_file(org_b_csv, "b.csv", "bank_statement", "ORG-B")["valid_records"]

    all_records = res_a + res_b
    org_b_only = [r for r in all_records if r["organisation_id"] == "ORG-B"]
    summary_b = aggregate_cash_movement(org_b_only, period="monthly")

    assert summary_b[0]["total_inflow"] == "10000.00"

def test_load_performance_5000_rows():
    rows = [
        {"Account_ID": "HDFC-1", "Txn_Date": "2026-12-10", "Reference_No": f"UTR-{i}", "Description": f"AWS Cloud Hosting {i}", "Credit": "0", "Debit": f"{1500 + i}.00", "Currency": "INR"}
        for i in range(5000)
    ]
    buf = pd.DataFrame(rows).to_csv(index=False).encode("utf-8")

    t0 = time.perf_counter()
    out = process_uploaded_file(buf, "load_test.csv", "bank_statement", "ORG-LOAD")
    elapsed = time.perf_counter() - t0

    assert len(out["valid_records"]) == 5000
    assert elapsed < 5.0