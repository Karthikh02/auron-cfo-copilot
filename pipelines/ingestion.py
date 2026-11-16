import io
import os
from typing import Dict, Any, Optional, List, Union
import pandas as pd

from pipelines.lineage import create_import_job, attach_row_lineage
from pipelines.validation import parse_decimal, parse_iso_date, validate_currency
from pipelines.deduplication import detect_duplicates

BANK_COLUMN_ALIASES = {
    "account_id": ["account_id", "account", "acct_no", "bank_account"],
    "transaction_date": ["txn_date", "transaction_date", "date", "value_date", "posting_date"],
    "reference_number": ["reference_no", "ref_no", "reference", "utr", "cheque_no", "chq./ref.no."],
    "description": ["description", "narration", "particulars", "details", "memo", "transaction remarks"],
    "amount_in": ["credit", "amount_in", "deposit", "cr", "deposit amt."],
    "amount_out": ["debit", "amount_out", "withdrawal", "dr", "withdrawal amt."],
    "currency": ["currency", "ccy"],
}


def _read_messy_spreadsheet(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    expected_keywords: List[str],
    sheet_name: Optional[Union[str, int]] = None,
) -> tuple[pd.DataFrame, int]:
    """
    Handles real-world HDFC/ICICI/SBI files and standard templates:
    - Accepts a local file path or an in-memory BytesIO stream
    - Skips top bank summary banners to locate the true header row
    - Cleans multi-line narrations and drops bottom 'Total' summary footers
    Returns (cleaned_df, excel_row_offset).
    """
    ext = os.path.splitext(file_name)[1].lower()
    if ext == ".csv":
        # Read with up to 30 columns so 1-column bank banners at the top don't cause ParserError
        raw_df = pd.read_csv(file_source, header=None, names=range(30), engine="python")
        raw_df = raw_df.dropna(axis=1, how="all")
    elif ext in (".xlsx", ".xls"):
        try:
            raw_df = pd.read_excel(file_source, sheet_name=sheet_name if sheet_name is not None else 0, header=None)
        except Exception as exc:
            if "encrypted" in str(exc).lower() or "password" in str(exc).lower():
                raise ValueError("File is password-protected. Please upload an unlocked CSV or Excel file.") from exc
            raise
    else:
        raise ValueError(f"Unsupported file format: {ext}")
    # Locate the actual table header row within the first 25 rows
    header_idx = 0
    for idx in range(min(25, len(raw_df))):
        row_vals = [str(v).strip().lower() for v in raw_df.iloc[idx].tolist() if pd.notna(v)]
        if any(kw in val for val in row_vals for kw in expected_keywords):
            header_idx = idx
            break

    df = raw_df.iloc[header_idx + 1 :].copy()
    df.columns = [str(c).strip() for c in raw_df.iloc[header_idx].tolist()]
    df = df.dropna(how="all").reset_index(drop=True)

    if df.empty:
        return df, header_idx + 2

    
    # Clean multi-line narrations across all columns (works for both object and Pandas StringDtype)
    for idx_col in range(len(df.columns)):
        series = df.iloc[:, idx_col]
        if pd.api.types.is_string_dtype(series) or series.dtype == object:
            df.iloc[:, idx_col] = series.apply(
                lambda x: " ".join(str(x).splitlines()).strip() if pd.notna(x) else x
            )
    # Drop bottom summary/footer rows (e.g., 'Total', 'Closing Balance')
    first_col = df.columns[0]
    mask_footer = df[first_col].apply(
        lambda x: str(x).strip().lower().startswith(
            ("total", "opening balance", "closing balance", "statement summary")
        )
        if pd.notna(x)
        else False
    )
    df = df[~mask_footer].reset_index(drop=True)

    return df, header_idx + 2


def _resolve_columns(
    df: pd.DataFrame,
    aliases_map: Dict[str, List[str]],
    custom_mapping: Optional[Dict[str, str]] = None,
) -> pd.DataFrame:
    """Maps incoming CSV/Excel headers to internal schema column names."""
    rename_map = {}
    lower_cols = {c.strip().lower(): c for c in df.columns}

    if custom_mapping:
        for internal_col, user_col in custom_mapping.items():
            if user_col in df.columns:
                rename_map[user_col] = internal_col
    else:
        for internal_col, aliases in aliases_map.items():
            for alias in aliases:
                if alias in lower_cols:
                    rename_map[lower_cols[alias]] = internal_col
                    break

    return df.rename(columns=rename_map)


# ==============================================================================
# 1. BANK STATEMENT INGESTOR (Supports messy banners, footers & BytesIO streams)
# ==============================================================================
def ingest_bank_statement(
    file_path: Union[str, io.BytesIO],
    organisation_id: str,
    custom_mapping: Optional[Dict[str, str]] = None,
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
    file_name: Optional[str] = None,
) -> Dict[str, Any]:
    """End-to-end ingestion for bank statement CSV or Excel files."""
    resolved_name = file_name or (os.path.basename(file_path) if isinstance(file_path, str) else "bank_statement.csv")
    df, row_offset = _read_messy_spreadsheet(
        file_path,
        resolved_name,
        expected_keywords=["txn_date", "transaction_date", "date", "narration", "description", "particulars"],
        sheet_name=sheet_name,
    )

    job_meta = create_import_job(organisation_id, resolved_name, "bank_statement")
    if df.empty:
        return {
            "job_meta": job_meta,
            "summary": {"total_rows": 0, "valid_count": 0, "invalid_count": 0, "exact_duplicate_count": 0, "review_duplicate_count": 0},
            "valid_records": [],
            "invalid_records": [],
            "exact_duplicates": [],
            "review_duplicates": [],
        }

    df = _resolve_columns(df, BANK_COLUMN_ALIASES, custom_mapping)

    candidate_valid: List[Dict[str, Any]] = []
    invalid_rows: List[Dict[str, Any]] = []

    for idx, row in df.iterrows():
        excel_row_num = int(idx) + row_offset
        errors = []

        txn_date, date_err = parse_iso_date(row.get("transaction_date"))
        if date_err:
            errors.append(date_err)

        amt_in, in_err = parse_decimal(row.get("amount_in"))
        if in_err:
            errors.append(in_err)

        amt_out, out_err = parse_decimal(row.get("amount_out"))
        if out_err:
            errors.append(out_err)

        currency, curr_err = validate_currency(row.get("currency"), default_currency)
        if curr_err:
            errors.append(curr_err)

        desc = str(row.get("description", "")).strip() if pd.notna(row.get("description")) else ""
        if not desc or desc.lower() == "nan":
            errors.append("Missing transaction description")

        acct_id = str(row.get("account_id", "DEFAULT-BANK")).strip() if pd.notna(row.get("account_id")) else "DEFAULT-BANK"
        if not acct_id or acct_id.lower() == "nan":
            acct_id = "DEFAULT-BANK"

        record = attach_row_lineage(
            {
                "account_id": acct_id,
                "transaction_date": txn_date,
                "reference_number": None if pd.isna(row.get("reference_number")) else str(row.get("reference_number")).strip(),
                "description": desc,
                "amount_in": amt_in,
                "amount_out": amt_out,
                "currency": currency,
            },
            job_meta,
            excel_row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid_rows.append(record)
        else:
            candidate_valid.append(record)

    valid_rows, exact_dups, review_dups = detect_duplicates(candidate_valid)

    return {
        "job_meta": job_meta,
        "summary": {
            "total_rows": len(df),
            "valid_count": len(valid_rows),
            "invalid_count": len(invalid_rows),
            "exact_duplicate_count": len(exact_dups),
            "review_duplicate_count": len(review_dups),
        },
        "valid_records": valid_rows,
        "invalid_records": invalid_rows,
        "exact_duplicates": exact_dups,
        "review_duplicates": review_dups,
    }


# ==============================================================================
# 2. RECEIVABLES (AR INVOICES) INGESTOR
# ==============================================================================
def ingest_receivables(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    organisation_id: str,
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
) -> Dict[str, Any]:
    df, row_offset = _read_messy_spreadsheet(
        file_source, file_name, ["invoice_no", "customer_name", "due_date"], sheet_name=sheet_name
    )
    job_meta = create_import_job(organisation_id, file_name, "receivables")
    if df.empty:
        return {"job_meta": job_meta, "valid_records": [], "invalid_records": []}

    df.columns = [c.strip().lower() for c in df.columns]
    valid, invalid = [], []

    for idx, row in df.iterrows():
        row_num = int(idx) + row_offset
        errors = []

        inv_no = str(row.get("invoice_no", "")).strip() if pd.notna(row.get("invoice_no")) else ""
        cust = str(row.get("customer_name", "")).strip() if pd.notna(row.get("customer_name")) else ""
        if not inv_no:
            errors.append("Missing Invoice_No")
        if not cust:
            errors.append("Missing Customer_Name")

        inv_dt, e1 = parse_iso_date(row.get("invoice_date"))
        due_dt, e2 = parse_iso_date(row.get("due_date"))
        exp_raw = row.get("expected_collection_date") if pd.notna(row.get("expected_collection_date")) else row.get("due_date")
        exp_dt, _ = parse_iso_date(exp_raw)

        tot_amt, e3 = parse_decimal(row.get("total_amount"))
        rec_amt, e4 = parse_decimal(row.get("received_amount", "0.00"))
        out_amt, e5 = parse_decimal(row.get("outstanding_amount"))
        curr, e6 = validate_currency(row.get("currency"), default_currency)

        for err in (e1, e2, e3, e4, e5, e6):
            if err:
                errors.append(err)

        status = "paid" if out_amt == 0 else ("partially_paid" if rec_amt and rec_amt > 0 else "unpaid")
        record = attach_row_lineage(
            {
                "invoice_number": inv_no,
                "customer_name": cust,
                "invoice_date": inv_dt,
                "due_date": due_dt,
                "expected_collection_date": exp_dt or due_dt,
                "total_amount": tot_amt,
                "received_amount": rec_amt,
                "outstanding_amount": out_amt,
                "currency": curr,
                "status": status,
            },
            job_meta,
            row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid.append(record)
        else:
            record["validation_status"] = "valid"
            valid.append(record)

    return {"job_meta": job_meta, "valid_records": valid, "invalid_records": invalid}


# ==============================================================================
# 3. PAYABLES (AP BILLS) INGESTOR
# ==============================================================================
def ingest_payables(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    organisation_id: str,
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
) -> Dict[str, Any]:
    df, row_offset = _read_messy_spreadsheet(
        file_source, file_name, ["bill_no", "supplier_name", "due_date"], sheet_name=sheet_name
    )
    job_meta = create_import_job(organisation_id, file_name, "payables")
    if df.empty:
        return {"job_meta": job_meta, "valid_records": [], "invalid_records": []}

    df.columns = [c.strip().lower() for c in df.columns]
    valid, invalid = [], []

    for idx, row in df.iterrows():
        row_num = int(idx) + row_offset
        errors = []

        bill_no = str(row.get("bill_no", "")).strip() if pd.notna(row.get("bill_no")) else ""
        supp = str(row.get("supplier_name", "")).strip() if pd.notna(row.get("supplier_name")) else ""
        if not bill_no:
            errors.append("Missing Bill_No")
        if not supp:
            errors.append("Missing Supplier_Name")

        bill_dt, e1 = parse_iso_date(row.get("bill_date"))
        due_dt, e2 = parse_iso_date(row.get("due_date"))
        exp_raw = row.get("expected_payment_date") if pd.notna(row.get("expected_payment_date")) else row.get("due_date")
        exp_dt, _ = parse_iso_date(exp_raw)

        tot_amt, e3 = parse_decimal(row.get("total_amount"))
        paid_amt, e4 = parse_decimal(row.get("paid_amount", "0.00"))
        out_amt, e5 = parse_decimal(row.get("outstanding_amount"))
        curr, e6 = validate_currency(row.get("currency"), default_currency)

        for err in (e1, e2, e3, e4, e5, e6):
            if err:
                errors.append(err)

        status = "paid" if out_amt == 0 else ("partially_paid" if paid_amt and paid_amt > 0 else "unpaid")
        record = attach_row_lineage(
            {
                "bill_number": bill_no,
                "supplier_name": supp,
                "bill_date": bill_dt,
                "due_date": due_dt,
                "expected_payment_date": exp_dt or due_dt,
                "category": str(row.get("category", "Vendor Payments")).strip() if pd.notna(row.get("category")) else "Vendor Payments",
                "department": str(row.get("department", "General")).strip() if pd.notna(row.get("department")) else "General",
                "total_amount": tot_amt,
                "paid_amount": paid_amt,
                "outstanding_amount": out_amt,
                "is_recurring": str(row.get("is_recurring", "false")).strip().lower() in ("true", "1", "yes"),
                "currency": curr,
                "status": status,
            },
            job_meta,
            row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid.append(record)
        else:
            record["validation_status"] = "valid"
            valid.append(record)

    return {"job_meta": job_meta, "valid_records": valid, "invalid_records": invalid}


# ==============================================================================
# 4. PAYROLL SUMMARY INGESTOR
# ==============================================================================
def ingest_payroll(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    organisation_id: str,
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
) -> Dict[str, Any]:
    df, row_offset = _read_messy_spreadsheet(
        file_source, file_name, ["pay_period", "payment_date", "total_payroll_cost"], sheet_name=sheet_name
    )
    job_meta = create_import_job(organisation_id, file_name, "payroll")
    if df.empty:
        return {"job_meta": job_meta, "valid_records": [], "invalid_records": []}

    df.columns = [c.strip().lower() for c in df.columns]
    valid, invalid = [], []

    for idx, row in df.iterrows():
        row_num = int(idx) + row_offset
        errors = []

        pay_dt, e1 = parse_iso_date(row.get("payment_date"))
        fixed, e2 = parse_decimal(row.get("fixed_cost"))
        var, e3 = parse_decimal(row.get("variable_cost", "0.00"))
        emp_c, e4 = parse_decimal(row.get("employer_contributions", "0.00"))
        total, e5 = parse_decimal(row.get("total_payroll_cost"))
        curr, e6 = validate_currency(row.get("currency"), default_currency)

        for err in (e1, e2, e3, e4, e5, e6):
            if err:
                errors.append(err)

        pay_period = str(row.get("pay_period", "")).strip()[:7] if pd.notna(row.get("pay_period")) else ""
        if not pay_period:
            errors.append("Missing Pay_Period")

        record = attach_row_lineage(
            {
                "pay_period_month": pay_period,
                "payment_date": pay_dt,
                "department": str(row.get("department", "All Departments")).strip() if pd.notna(row.get("department")) else "All Departments",
                "headcount": int(float(row.get("headcount", 0) or 0)) if pd.notna(row.get("headcount")) else 0,
                "fixed_cost": fixed,
                "variable_cost": var,
                "employer_contributions": emp_c,
                "total_payroll_cost": total,
                "currency": curr,
            },
            job_meta,
            row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid.append(record)
        else:
            record["validation_status"] = "valid"
            valid.append(record)

    return {"job_meta": job_meta, "valid_records": valid, "invalid_records": invalid}


# ==============================================================================
# 5. BUDGETS INGESTOR
# ==============================================================================
def ingest_budgets(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    organisation_id: str,
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
) -> Dict[str, Any]:
    df, row_offset = _read_messy_spreadsheet(
        file_source, file_name, ["budget_period", "category", "budgeted_amount"], sheet_name=sheet_name
    )
    job_meta = create_import_job(organisation_id, file_name, "budgets")
    if df.empty:
        return {"job_meta": job_meta, "valid_records": [], "invalid_records": []}

    df.columns = [c.strip().lower() for c in df.columns]
    valid, invalid = [], []

    for idx, row in df.iterrows():
        row_num = int(idx) + row_offset
        amt, err = parse_decimal(row.get("budgeted_amount"))
        curr, c_err = validate_currency(row.get("currency"), default_currency)
        errors = [e for e in (err, c_err) if e]

        cat = str(row.get("category", "")).strip() if pd.notna(row.get("category")) else ""
        if not cat:
            errors.append("Missing Category")

        record = attach_row_lineage(
            {
                "budget_period": str(row.get("budget_period", "")).strip() if pd.notna(row.get("budget_period")) else "",
                "department": str(row.get("department", "General")).strip() if pd.notna(row.get("department")) else "General",
                "category": cat,
                "budget_type": str(row.get("budget_type", "expense")).strip().lower() if pd.notna(row.get("budget_type")) else "expense",
                "budgeted_amount": amt,
                "currency": curr,
            },
            job_meta,
            row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid.append(record)
        else:
            record["validation_status"] = "valid"
            valid.append(record)

    return {"job_meta": job_meta, "valid_records": valid, "invalid_records": invalid}


# ==============================================================================
# 6 & 7. SALES REVENUE & EXPENSES INGESTORS
# ==============================================================================
def ingest_sales_or_expenses(
    file_source: Union[str, io.BytesIO],
    file_name: str,
    organisation_id: str,
    mode: str = "sales",  # "sales" or "expenses"
    default_currency: str = "INR",
    sheet_name: Optional[Union[str, int]] = None,
) -> Dict[str, Any]:
    keywords = ["sale_date", "invoice_no"] if mode == "sales" else ["expense_date", "expense_id"]
    df, row_offset = _read_messy_spreadsheet(file_source, file_name, keywords, sheet_name=sheet_name)
    job_meta = create_import_job(organisation_id, file_name, mode)
    if df.empty:
        return {"job_meta": job_meta, "valid_records": [], "invalid_records": []}

    df.columns = [c.strip().lower() for c in df.columns]
    valid, invalid = [], []

    for idx, row in df.iterrows():
        row_num = int(idx) + row_offset
        date_col = "sale_date" if mode == "sales" else "expense_date"
        ref_col = "invoice_no" if mode == "sales" else "expense_id"
        party_col = "customer_name" if mode == "sales" else "vendor_name"
        cat_col = "revenue_category" if mode == "sales" else "category"

        dt, e1 = parse_iso_date(row.get(date_col))
        amt, e2 = parse_decimal(row.get("amount"))
        curr, e3 = validate_currency(row.get("currency"), default_currency)
        errors = [e for e in (e1, e2, e3) if e]

        party = str(row.get(party_col, "")).strip() if pd.notna(row.get(party_col)) else ""
        desc_text = str(row.get("description", "")).strip() if pd.notna(row.get("description")) else ""
        full_desc = f"{party} - {desc_text}".strip(" -")
        if not full_desc:
            errors.append(f"Missing {party_col}")

        zero_amt, _ = parse_decimal("0.00")
        record = attach_row_lineage(
            {
                "account_id": "LEDGER-DIRECT",
                "transaction_date": dt,
                "reference_number": None if pd.isna(row.get(ref_col)) else str(row.get(ref_col)).strip(),
                "description": full_desc,
                "amount_in": amt if mode == "sales" else zero_amt,
                "amount_out": amt if mode == "expenses" else zero_amt,
                "currency": curr,
                "category": str(row.get(cat_col, "")).strip() if pd.notna(row.get(cat_col)) else None,
                "department": str(row.get("department", "General")).strip() if pd.notna(row.get("department")) else "General",
            },
            job_meta,
            row_num,
        )

        if errors:
            record["validation_status"] = "invalid"
            record["error_reason"] = "; ".join(errors)
            invalid.append(record)
        else:
            record["validation_status"] = "valid"
            valid.append(record)

    return {"job_meta": job_meta, "valid_records": valid, "invalid_records": invalid}