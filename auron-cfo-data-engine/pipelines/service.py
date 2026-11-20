import io
from typing import Dict, Any
from pipelines.ingestion import (
    ingest_bank_statement,
    ingest_receivables,
    ingest_payables,
    ingest_payroll,
    ingest_budgets,
    ingest_sales_or_expenses,
)
from pipelines.categorisation import categorise_transactions
from analytics.quality_metrics import compute_data_quality_summary


def process_uploaded_file(
    file_bytes: bytes,
    file_name: str,
    source_type: str,
    organisation_id: str,
) -> Dict[str, Any]:
    stream = io.BytesIO(file_bytes)

    if source_type == "bank_statement":
        res = ingest_bank_statement(stream, organisation_id=organisation_id, file_name=file_name)
        res["valid_records"] = categorise_transactions(res["valid_records"])
    elif source_type == "receivables":
        res = ingest_receivables(stream, file_name, organisation_id)
    elif source_type == "payables":
        res = ingest_payables(stream, file_name, organisation_id)
    elif source_type == "payroll":
        res = ingest_payroll(stream, file_name, organisation_id)
    elif source_type == "budgets":
        res = ingest_budgets(stream, file_name, organisation_id)
    elif source_type in ("sales", "expenses"):
        res = ingest_sales_or_expenses(stream, file_name, organisation_id, mode=source_type)
        res["valid_records"] = categorise_transactions(res["valid_records"])
    else:
        raise ValueError(f"Unknown source_type: {source_type}")

    quality = compute_data_quality_summary(
        organisation_id=organisation_id,
        valid_records=res["valid_records"],
        invalid_records=res["invalid_records"],
        exact_duplicates=res.get("exact_duplicates", []),
        review_duplicates=res.get("review_duplicates", []),
    )

    return {
        "job_meta": res["job_meta"],
        "quality_summary": quality,
        "valid_records": res["valid_records"],
        "invalid_records": res["invalid_records"],
        "review_duplicates": res.get("review_duplicates", []),
    }