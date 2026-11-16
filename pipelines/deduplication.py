import hashlib
from typing import List, Dict, Any, Set, Tuple


def _make_hash(parts: List[Any]) -> str:
    raw = "|".join(str(p).strip().lower() for p in parts)
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


def detect_duplicates(
    records: List[Dict[str, Any]],
    existing_exact_hashes: Set[str] = None,
    existing_fuzzy_hashes: Set[str] = None,
) -> Tuple[List[Dict[str, Any]], List[Dict[str, Any]], List[Dict[str, Any]]]:
    """
    Splits records into:
      1. unique_valid: Clean records ready for DB insert
      2. exact_duplicates: Blocked automatically
      3. review_duplicates: Flagged for human review (same date + amount + account, differing ref)
    """
    existing_exact_hashes = existing_exact_hashes or set()
    existing_fuzzy_hashes = existing_fuzzy_hashes or set()

    unique_valid, exact_duplicates, review_duplicates = [], [], []

    for rec in records:
        org_id = rec.get("organisation_id", "")
        acct = rec.get("account_id", "")
        dt = rec.get("transaction_date", "")
        amt_in = rec.get("amount_in", "0.00")
        amt_out = rec.get("amount_out", "0.00")
        ref = rec.get("reference_number") or rec.get("description", "")

        exact_key = _make_hash([org_id, acct, dt, amt_in, amt_out, ref])
        fuzzy_key = _make_hash([org_id, acct, dt, amt_in, amt_out])

        if exact_key in existing_exact_hashes:
            rec["validation_status"] = "duplicate_exact"
            rec["error_reason"] = "Exact duplicate transaction detected"
            exact_duplicates.append(rec)
        elif fuzzy_key in existing_fuzzy_hashes:
            rec["validation_status"] = "duplicate_review"
            rec["error_reason"] = "Potential duplicate (same account, date, and amount)"
            review_duplicates.append(rec)
            existing_exact_hashes.add(exact_key)
        else:
            rec["validation_status"] = "valid"
            existing_exact_hashes.add(exact_key)
            existing_fuzzy_hashes.add(fuzzy_key)
            unique_valid.append(rec)

    return unique_valid, exact_duplicates, review_duplicates