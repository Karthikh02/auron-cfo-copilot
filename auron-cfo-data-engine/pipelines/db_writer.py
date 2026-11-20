import os
from typing import List, Dict, Any
import psycopg2
from psycopg2 import pool
from psycopg2.extras import execute_values

_DB_POOL = None


def get_db_pool():
    global _DB_POOL
    if _DB_POOL is None:
        _DB_POOL = psycopg2.pool.SimpleConnectionPool(
            minconn=1,
            maxconn=10,
            host=os.getenv("DB_HOST", "localhost"),
            port=os.getenv("DB_PORT", "5432"),
            dbname=os.getenv("DB_NAME", "auron_cfo_db"),
            user=os.getenv("DB_USER", "auron_user"),
            password=os.getenv("DB_PASSWORD", ""),
        )
    return _DB_POOL


def save_import_batch(
    job_meta: Dict[str, Any],
    table_name: str,
    valid_records: List[Dict[str, Any]],
    invalid_count: int = 0,
    duplicate_count: int = 0,
) -> Dict[str, Any]:
    db_pool = get_db_pool()
    conn = db_pool.getconn()
    try:
        with conn:
            with conn.cursor() as cur:
                cur.execute(
                    """
                    INSERT INTO import_jobs (
                        import_job_id, organisation_id, source_file_id, source_file_name,
                        source_type, status, total_rows, valid_rows, invalid_rows, duplicate_rows
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (import_job_id) DO NOTHING;
                    """,
                    (
                        job_meta["import_job_id"],
                        job_meta["organisation_id"],
                        job_meta["source_file_id"],
                        job_meta["source_file_name"],
                        job_meta["source_type"],
                        "completed",
                        len(valid_records) + invalid_count + duplicate_count,
                        len(valid_records),
                        invalid_count,
                        duplicate_count,
                    ),
                )

                if not valid_records:
                    return {"inserted": 0, "job_id": job_meta["import_job_id"]}

                if table_name == "transactions":
                    sql = """
                        INSERT INTO transactions (
                            organisation_id, account_id, transaction_date, description,
                            reference_number, amount_in, amount_out, currency, category,
                            is_non_operating, is_recurring, needs_review, department,
                            import_job_id, source_file_id, source_row_number
                        ) VALUES %s;
                    """
                    values = [
                        (
                            r["organisation_id"], r["account_id"], r["transaction_date"], r["description"],
                            r.get("reference_number"), r["amount_in"], r["amount_out"], r["currency"],
                            r.get("category"), r.get("is_non_operating", False), r.get("is_recurring", False),
                            r.get("needs_review", False), r.get("department"),
                            r["import_job_id"], r["source_file_id"], r["source_row_number"],
                        )
                        for r in valid_records
                    ]
                    execute_values(cur, sql, values)

                elif table_name == "invoices_receivable":
                    sql = """
                        INSERT INTO invoices_receivable (
                            organisation_id, invoice_number, customer_name, invoice_date,
                            due_date, expected_collection_date, total_amount, received_amount,
                            outstanding_amount, currency, status, import_job_id, source_row_number
                        ) VALUES %s
                        ON CONFLICT (organisation_id, invoice_number) DO UPDATE SET
                            received_amount = EXCLUDED.received_amount,
                            outstanding_amount = EXCLUDED.outstanding_amount,
                            status = EXCLUDED.status;
                    """
                    values = [
                        (
                            r["organisation_id"], r["invoice_number"], r["customer_name"], r["invoice_date"],
                            r["due_date"], r["expected_collection_date"], r["total_amount"], r["received_amount"],
                            r["outstanding_amount"], r["currency"], r["status"],
                            r["import_job_id"], r["source_row_number"],
                        )
                        for r in valid_records
                    ]
                    execute_values(cur, sql, values)

                elif table_name == "bills_payable":
                    sql = """
                        INSERT INTO bills_payable (
                            organisation_id, bill_number, supplier_name, bill_date,
                            due_date, expected_payment_date, category, department,
                            total_amount, paid_amount, outstanding_amount, is_recurring,
                            currency, status, import_job_id, source_row_number
                        ) VALUES %s
                        ON CONFLICT (organisation_id, bill_number) DO UPDATE SET
                            paid_amount = EXCLUDED.paid_amount,
                            outstanding_amount = EXCLUDED.outstanding_amount,
                            status = EXCLUDED.status;
                    """
                    values = [
                        (
                            r["organisation_id"], r["bill_number"], r["supplier_name"], r["bill_date"],
                            r["due_date"], r["expected_payment_date"], r["category"], r["department"],
                            r["total_amount"], r["paid_amount"], r["outstanding_amount"], r["is_recurring"],
                            r["currency"], r["status"], r["import_job_id"], r["source_row_number"],
                        )
                        for r in valid_records
                    ]
                    execute_values(cur, sql, values)

                elif table_name == "payroll_summaries":
                    sql = """
                        INSERT INTO payroll_summaries (
                            organisation_id, pay_period_month, payment_date, department,
                            headcount, fixed_cost, variable_cost, employer_contributions,
                            total_payroll_cost, currency, import_job_id, source_row_number
                        ) VALUES %s;
                    """
                    values = [
                        (
                            r["organisation_id"], r["pay_period_month"], r["payment_date"], r["department"],
                            r["headcount"], r["fixed_cost"], r["variable_cost"], r["employer_contributions"],
                            r["total_payroll_cost"], r["currency"], r["import_job_id"], r["source_row_number"],
                        )
                        for r in valid_records
                    ]
                    execute_values(cur, sql, values)

                elif table_name == "budgets":
                    sql = """
                        INSERT INTO budgets (
                            organisation_id, budget_period, department, category,
                            budget_type, budgeted_amount, currency, import_job_id, source_row_number
                        ) VALUES %s;
                    """
                    values = [
                        (
                            r["organisation_id"], r["budget_period"], r["department"], r["category"],
                            r["budget_type"], r["budgeted_amount"], r["currency"],
                            r["import_job_id"], r["source_row_number"],
                        )
                        for r in valid_records
                    ]
                    execute_values(cur, sql, values)

        return {"inserted": len(valid_records), "job_id": job_meta["import_job_id"]}
    finally:
        db_pool.putconn(conn)