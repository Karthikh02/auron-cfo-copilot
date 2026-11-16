from collections import Counter
from decimal import Decimal
from typing import List, Dict, Any, Tuple

# Non-operating keywords: must be separated from revenue/operating expenses[cite: 2]
NON_OPERATING_KEYWORDS = {
    "own account transfer": "Internal Transfer",
    "self transfer": "Internal Transfer",
    "neft transfer to self": "Internal Transfer",
    "loan disbursement": "Loan Proceeds",
    "emi": "Loan Repayment",
    "loan repayment": "Loan Repayment",
    "gst payment": "Tax Payment",
    "tds": "Tax Payment",
    "income tax": "Tax Payment",
    "refund": "Refund",
}

# Standard Income Categories[cite: 3]
INCOME_KEYWORDS = {
    "subscription": "Subscription Revenue",
    "saas": "Subscription Revenue",
    "consulting": "Consulting",
    "retainer": "Consulting",
    "interest": "Interest",
    "service": "Service Revenue",
    "invoice": "Product Sales",
    "sales": "Product Sales",
}

# Standard Expense Categories[cite: 3]
EXPENSE_KEYWORDS = {
    "salary": "Salaries",
    "salaries": "Salaries",
    "payroll": "Salaries",
    "rent": "Rent",
    "lease": "Rent",
    "aws": "Software",
    "azure": "Software",
    "google workspace": "Software",
    "software": "Software",
    "subscription": "Software",
    "ads": "Marketing",
    "marketing": "Marketing",
    "meta": "Marketing",
    "flight": "Travel",
    "uber": "Travel",
    "hotel": "Travel",
    "travel": "Travel",
    "electricity": "Utilities",
    "water": "Utilities",
    "utility": "Utilities",
    "internet": "Communication",
    "airtel": "Communication",
    "jio": "Communication",
    "phone": "Communication",
    "vendor": "Vendor Payments",
    "supplier": "Vendor Payments",
    "legal": "Professional Fees",
    "audit": "Professional Fees",
    "ca fee": "Professional Fees",
    "laptop": "Equipment",
    "hardware": "Equipment",
    "equipment": "Equipment",
}


def _match_keyword(description: str, keyword_map: Dict[str, str]) -> Tuple[str, bool]:
    desc_lower = description.lower()
    for kw, category in keyword_map.items():
        if kw in desc_lower:
            return category, True
    return "", False


def categorise_transactions(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """
    Assigns suggested categories, separates non-operating movements[cite: 2],
    flags uncertain classifications for human review[cite: 3], and detects recurring patterns[cite: 3].
    """
    # Track frequency of (description_prefix, amount) to spot recurring items[cite: 3]
    recurrence_counter = Counter()
    for rec in records:
        desc_key = rec.get("description", "").strip().lower()[:25]
        amt_key = str(rec.get("amount_out") if Decimal(str(rec.get("amount_out", 0))) > 0 else rec.get("amount_in"))
        recurrence_counter[(desc_key, amt_key)] += 1

    categorised_records = []
    for rec in records:
        desc = rec.get("description", "")
        amt_in = Decimal(str(rec.get("amount_in", "0.00")))
        amt_out = Decimal(str(rec.get("amount_out", "0.00")))

        # Respect pre-assigned category if valid
        if rec.get("category") and str(rec["category"]).strip().lower() not in ("", "nan", "none"):
            rec["needs_review"] = False
            rec["is_non_operating"] = rec.get("is_non_operating", False)
        else:
            # 1. Check non-operating movements first[cite: 2]
            non_op_cat, is_non_op = _match_keyword(desc, NON_OPERATING_KEYWORDS)
            if is_non_op:
                rec["category"] = non_op_cat
                rec["is_non_operating"] = True
                rec["needs_review"] = False
            # 2. Check credit (inflow) rules[cite: 3]
            elif amt_in > 0 and amt_out == 0:
                inc_cat, matched = _match_keyword(desc, INCOME_KEYWORDS)
                rec["category"] = inc_cat if matched else "Uncategorised Income"
                rec["is_non_operating"] = False
                rec["needs_review"] = not matched  # Uncertain classifications flagged for review[cite: 3]
            # 3. Check debit (outflow) rules[cite: 3]
            elif amt_out > 0 and amt_in == 0:
                exp_cat, matched = _match_keyword(desc, EXPENSE_KEYWORDS)
                rec["category"] = exp_cat if matched else "Uncategorised Expense"
                rec["is_non_operating"] = False
                rec["needs_review"] = not matched  # Uncertain classifications flagged for review[cite: 3]
            else:
                rec["category"] = "Uncategorised"
                rec["is_non_operating"] = False
                rec["needs_review"] = True

        # Flag recurring items if identical description prefix + amount appears >= 2 times[cite: 3]
        desc_key = desc.strip().lower()[:25]
        amt_key = str(amt_out if amt_out > 0 else amt_in)
        rec["is_recurring"] = recurrence_counter[(desc_key, amt_key)] >= 2

        categorised_records.append(rec)

    return categorised_records