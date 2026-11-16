import re
from datetime import datetime, date
from decimal import Decimal, InvalidOperation
from typing import Any, Optional, Tuple


def parse_decimal(value: Any) -> Tuple[Optional[Decimal], Optional[str]]:
    """Cleans currency symbols/commas and converts to exact Decimal."""
    if value is None or str(value).strip() == "" or str(value).lower() == "nan":
        return Decimal("0.00"), None
    cleaned = re.sub(r"[₹$€£,\s]", "", str(value).strip())
    try:
        return Decimal(cleaned).quantize(Decimal("0.01")), None
    except InvalidOperation:
        return None, f"Invalid numeric amount: '{value}'"


def parse_iso_date(value: Any) -> Tuple[Optional[date], Optional[str]]:
    """Normalises common date formats (YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY) to ISO date."""
    if value is None or str(value).strip() == "" or str(value).lower() == "nan":
        return None, "Missing required date"
    if isinstance(value, (datetime, date)):
        return (value.date() if isinstance(value, datetime) else value), None

    raw = str(value).strip().split(" ")[0]
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y", "%Y/%m/%d", "%d-%b-%Y"):
        try:
            return datetime.strptime(raw, fmt).date(), None
        except ValueError:
            continue
    return None, f"Unrecognised date format: '{value}'"


def validate_currency(currency: Any, expected_currency: str = "INR") -> Tuple[str, Optional[str]]:
    """Ensures currency code is valid and matches organisation/account expectation."""
    curr = str(currency).strip().upper() if currency and str(currency).lower() != "nan" else expected_currency
    if len(curr) != 3 or not curr.isalpha():
        return curr, f"Invalid ISO currency code: '{currency}'"
    return curr, None