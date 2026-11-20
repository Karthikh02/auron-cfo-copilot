import os
import pandas as pd

os.makedirs("sample_data", exist_ok=True)

TEMPLATES = {
    "01_bank_statement_template": [
        {"Txn_Date": "2026-12-03", "Reference_No": "UTR100201", "Description": "NEFT-ACME CORP-INV101", "Credit": "450000.00", "Debit": "0.00", "Currency": "INR"},
        {"Txn_Date": "2026-12-10", "Reference_No": "UTR100203", "Description": "AWS CLOUD HOSTING", "Credit": "0.00", "Debit": "45000.00", "Currency": "INR"},
    ],
    "02_sales_revenue_template": [
        {"Sale_Date": "2026-12-05", "Invoice_No": "INV-203", "Customer_Name": "Vertex Logistics", "Revenue_Category": "Subscription Revenue", "Description": "Q4 Enterprise Plan", "Amount": "320000.00", "Currency": "INR"},
    ],
    "03_receivables_template": [
        {"Invoice_No": "INV-201", "Customer_Name": "Acme Corp", "Invoice_Date": "2026-11-01", "Due_Date": "2026-11-20", "Expected_Collection_Date": "2026-12-18", "Total_Amount": "300000.00", "Received_Amount": "100000.00", "Outstanding_Amount": "200000.00", "Currency": "INR"},
    ],
    "04_payables_template": [
        {"Bill_No": "BILL-301", "Supplier_Name": "AWS India", "Bill_Date": "2026-12-01", "Due_Date": "2026-12-20", "Expected_Payment_Date": "2026-12-20", "Category": "Software", "Department": "Engineering", "Total_Amount": "45000.00", "Paid_Amount": "0.00", "Outstanding_Amount": "45000.00", "Is_Recurring": "True", "Currency": "INR"},
    ],
    "05_expenses_template": [
        {"Expense_Date": "2026-12-12", "Expense_ID": "EXP-401", "Vendor_Name": "Zoho Corp", "Category": "Software", "Department": "Operations", "Description": "CRM Annual License", "Amount": "24000.00", "Currency": "INR"},
    ],
    "06_payroll_template": [
        {"Pay_Period": "2026-12", "Payment_Date": "2026-12-30", "Department": "Engineering", "Headcount": "6", "Fixed_Cost": "250000.00", "Variable_Cost": "30000.00", "Employer_Contributions": "20000.00", "Total_Payroll_Cost": "300000.00", "Currency": "INR"},
    ],
    "07_budgets_template": [
        {"Budget_Period": "2026-12", "Department": "Engineering", "Category": "Software", "Budget_Type": "expense", "Budgeted_Amount": "50000.00", "Currency": "INR"},
    ],
    "08_opening_balances_template": [
        {"As_Of_Date": "2026-12-01", "Account_Name": "HDFC Current Account", "Account_Type": "bank", "Opening_Balance": "500000.00", "Restricted_Cash": "0.00", "Currency": "INR"},
    ],
}

for name, rows in TEMPLATES.items():
    df = pd.DataFrame(rows)
    df.to_csv(f"sample_data/{name}.csv", index=False)
    df.to_excel(f"sample_data/{name}.xlsx", index=False)

print("Generated 8 CSV and 8 XLSX templates inside sample_data/ successfully.")