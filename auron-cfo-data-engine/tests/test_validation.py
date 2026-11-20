from decimal import Decimal
from pipelines.validation import parse_decimal, parse_iso_date, validate_currency
from pipelines.deduplication import detect_duplicates
from pipelines.categorisation import categorise_transactions


def test_decimal_and_date_parsing():
    amt, err = parse_decimal("₹1,25,500.50")
    assert err is None
    assert amt == Decimal("125500.50")

    bad_amt, bad_err = parse_decimal("not-a-number")
    assert bad_amt is None
    assert "Invalid numeric amount" in bad_err

    dt, dt_err = parse_iso_date("15-12-2026")
    assert dt_err is None
    assert dt.isoformat() == "2026-12-15"


def test_duplicate_detection_blocks_exact_and_flags_fuzzy():
    rows = [
        {"organisation_id": "ORG1", "account_id": "A1", "transaction_date": "2026-12-01", "amount_in": "1000.00", "amount_out": "0.00", "reference_number": "REF1"},
        {"organisation_id": "ORG1", "account_id": "A1", "transaction_date": "2026-12-01", "amount_in": "1000.00", "amount_out": "0.00", "reference_number": "REF1"},
        {"organisation_id": "ORG1", "account_id": "A1", "transaction_date": "2026-12-01", "amount_in": "1000.00", "amount_out": "0.00", "reference_number": "REF2"},
    ]
    valid, exact_dups, review_dups = detect_duplicates(rows)
    assert len(valid) == 1
    assert len(exact_dups) == 1
    assert len(review_dups) == 1


def test_non_operating_transfer_separation():
    txs = [
        {"description": "Own account transfer to HDFC", "amount_in": "0.00", "amount_out": "50000.00"},
        {"description": "AWS Cloud Hosting", "amount_in": "0.00", "amount_out": "12000.00"},
    ]
    categorised = categorise_transactions(txs)
    assert categorised[0]["is_non_operating"] is True
    assert categorised[0]["category"] == "Internal Transfer"
    assert categorised[1]["is_non_operating"] is False
    assert categorised[1]["category"] == "Software"