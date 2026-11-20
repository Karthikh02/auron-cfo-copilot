# Save this as generate_samples.py in your root folder and run: python generate_samples.py
import os
import pandas as pd

TEMPLATES_DIR = os.path.join("sample_data", "templates")
DEMO_DIR = os.path.join("sample_data", "synthetic_demo")
os.makedirs(TEMPLATES_DIR, exist_ok=True)
os.makedirs(DEMO_DIR, exist_ok=True)

# 1. Clean CSV Import Templates (exact headers for users & column mapper)
templates = {
    "bank_statement_template.csv": [
        "Account_ID", "Txn_Date", "Reference_No", "Description", "Credit", "Debit", "Currency", "Running_Balance"
    ],
    "sales_revenue_template.csv": [
        "Invoice_No", "Sale_Date", "Customer_Name", "Revenue_Category", "Department", "Amount", "Currency"
    ],
    "receivables_invoices_template.csv": [
        "Invoice_No", "Customer_Name", "Invoice_Date", "Due_Date", "Expected_Collection_Date", "Total_Amount", "Received_Amount", "Outstanding_Amount", "Currency"
    ],
    "payables_bills_template.csv": [
        "Bill_No", "Supplier_Name", "Bill_Date", "Due_Date", "Expected_Payment_Date", "Category", "Department", "Total_Amount", "Paid_Amount", "Outstanding_Amount", "Is_Recurring", "Currency"
    ],
    "expenses_template.csv": [
        "Expense_ID", "Expense_Date", "Vendor_Name", "Category", "Department", "Description", "Amount", "Currency"
    ],
    "payroll_summary_template.csv": [
        "Pay_Period", "Payment_Date", "Department", "Headcount", "Fixed_Cost", "Variable_Cost", "Employer_Contributions", "Total_Payroll_Cost", "Currency"
    ],
    "budgets_template.csv": [
        "Budget_Period", "Department", "Category", "Budget_Type", "Budgeted_Amount", "Currency"
    ],
}

for filename, columns in templates.items():
    pd.DataFrame(columns=columns).to_csv(os.path.join(TEMPLATES_DIR, filename), index=False)

# 2. Mandatory December Payroll Demonstration Dataset
# Exact figures from spec: Opening Cash 5,00,000 | Collections 2,00,000 | Payroll 3,00,000 | Bills 1,00,000 | Other Expenses 50,000
demo_path = os.path.join(DEMO_DIR, "mandatory_december_demo.xlsx")
with pd.ExcelWriter(demo_path, engine="openpyxl") as writer:
    pd.DataFrame([{
        "Account_ID": "HDFC-OP-001",
        "As_Of_Date": "2026-11-30",
        "Opening_Cash_Balance": 500000.00,
        "Currency": "INR"
    }]).to_excel(writer, sheet_name="Opening_Balances", index=False)

    pd.DataFrame([{
        "Invoice_No": "INV-2026-101",
        "Customer_Name": "Apex Retail Pvt Ltd",
        "Invoice_Date": "2026-11-15",
        "Due_Date": "2026-12-15",
        "Expected_Collection_Date": "2026-12-15",
        "Total_Amount": 200000.00,
        "Received_Amount": 0.00,
        "Outstanding_Amount": 200000.00,
        "Currency": "INR"
    }]).to_excel(writer, sheet_name="Receivables", index=False)

    pd.DataFrame([{
        "Pay_Period": "2026-12",
        "Payment_Date": "2026-12-31",
        "Department": "All Departments",
        "Headcount": 12,
        "Fixed_Cost": 280000.00,
        "Variable_Cost": 20000.00,
        "Employer_Contributions": 0.00,
        "Total_Payroll_Cost": 300000.00,
        "Currency": "INR"
    }]).to_excel(writer, sheet_name="Payroll_Summary", index=False)

    pd.DataFrame([{
        "Bill_No": "BILL-2026-405",
        "Supplier_Name": "Cloud & Infra Vendors",
        "Bill_Date": "2026-11-25",
        "Due_Date": "2026-12-20",
        "Expected_Payment_Date": "2026-12-20",
        "Category": "Vendor Payments",
        "Department": "Operations",
        "Total_Amount": 100000.00,
        "Paid_Amount": 0.00,
        "Outstanding_Amount": 100000.00,
        "Is_Recurring": True,
        "Currency": "INR"
    }]).to_excel(writer, sheet_name="Payables", index=False)

    pd.DataFrame([{
        "Expense_ID": "EXP-2026-88",
        "Expense_Date": "2026-12-10",
        "Vendor_Name": "Office Utilities & Admin",
        "Category": "Utilities",
        "Department": "General",
        "Description": "Monthly office rent & utilities",
        "Amount": 50000.00,
        "Currency": "INR"
    }]).to_excel(writer, sheet_name="Other_Expenses", index=False)

print("Generated 7 CSV templates and mandatory_december_demo.xlsx successfully.")