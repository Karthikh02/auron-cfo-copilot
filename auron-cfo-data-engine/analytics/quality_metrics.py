from datetime import datetime, timezone
from typing import List, Dict, Any, Optional


def compute_data_quality_summary(
    organisation_id: str,
    valid_records: List[Dict[str, Any]],
    invalid_records: List[Dict[str, Any]],
    exact_duplicates: List[Dict[str, Any]],
    review_duplicates: List[Dict[str, Any]],
    unmatched_invoices_count: int = 0,
    unreconciled_balances_count: int = 0,
    last_successful_import: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Computes data quality metrics per organisation:
    total/valid/invalid imported, duplicate candidates, uncategorised, missing dates,
    unmatched invoices, unreconciled balances, and data freshness[cite: 5].
    """
    total_imported = (
        len(valid_records)
        + len(invalid_records)
        + len(exact_duplicates)
        + len(review_duplicates)
    )

    uncategorised_count = sum(
        1 for r in valid_records
        if r.get("needs_review") is True or "uncategorised" in str(r.get("category", "")).lower()
    )

    missing_dates_count = sum(
        1 for r in invalid_records
        if "date" in str(r.get("error_reason", "")).lower()
    )

    # Determine latest import timestamp for data freshness[cite: 5]
    timestamps = [r.get("imported_at") for r in valid_records if r.get("imported_at")]
    freshness_ts = last_successful_import or (max(timestamps) if timestamps else None)

    return {
        "organisation_id": organisation_id,
        "evaluated_at": datetime.now(timezone.utc).isoformat(),
        "total_rows_processed": total_imported,
        "valid_records_count": len(valid_records),
        "invalid_records_count": len(invalid_records),
        "exact_duplicates_blocked": len(exact_duplicates),
        "duplicate_candidates_for_review": len(review_duplicates),
        "uncategorised_records_count": uncategorised_count,
        "missing_or_invalid_dates_count": missing_dates_count,
        "unmatched_invoices_count": unmatched_invoices_count,
        "unreconciled_balances_count": unreconciled_balances_count,
        "last_successful_import": freshness_ts,
    }