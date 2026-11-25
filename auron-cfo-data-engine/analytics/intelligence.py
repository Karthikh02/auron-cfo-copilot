from collections import defaultdict
from datetime import date
from decimal import Decimal, ROUND_HALF_UP
from typing import Any, Dict, List, Optional

def _dec(val: Any) -> Decimal:
    if val is None or val == "":
        return Decimal("0.00")
    return Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

def detect_expense_anomalies(records: List[Dict[str, Any]], spike_ratio_threshold: Decimal = Decimal("1.50")) -> List[Dict[str, Any]]:
    by_cat: Dict[str, List[Decimal]] = defaultdict(list)
    for r in records:
        cat = str(r.get("category") or "Uncategorised").strip()
        amt = _dec(r.get("amount") or r.get("amount_out"))
        if amt > Decimal("0.00"):
            by_cat[cat].append(amt)
    anomalies: List[Dict[str, Any]] = []
    seen_keys: Dict[tuple, int] = defaultdict(int)
    for idx, r in enumerate(records):
        amt = _dec(r.get("amount") or r.get("amount_out"))
        cat = str(r.get("category") or "Uncategorised").strip()
        ref = str(r.get("reference") or "").strip().lower()
        dt_str = str(r.get("transaction_date") or r.get("document_date") or "")
        vals = by_cat.get(cat, [])
        avg_amt = (sum(vals, Decimal("0.00")) / Decimal(len(vals))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if vals else Decimal("0.00")
        reasons: List[str] = []
        if avg_amt > Decimal("0.00") and amt >= (avg_amt * spike_ratio_threshold):
            reasons.append(f"Amount {amt} is ^>= {spike_ratio_threshold}x category average {avg_amt}")
        dup_key = (cat.lower(), amt, ref or dt_str)
        seen_keys[dup_key] += 1
        if seen_keys[dup_key] > 1:
            reasons.append("Potential duplicate entry matching category, amount, and reference/date")
        if reasons:
            anomalies.append({"index": idx, "id": r.get("id"), "reference": r.get("reference"), "category": cat, "amount": str(amt), "category_average": str(avg_amt), "review_status": "needs_review", "reasons": reasons})
    return anomalies

def analyse_receivables_behaviour(invoices: List[Dict[str, Any]]) -> Dict[str, Any]:
    total_out = Decimal("0.00")
    by_cust: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"outstanding": Decimal("0.00"), "invoice_count": 0, "delays_days": []})
    for inv in invoices:
        cust = str(inv.get("customer_name") or inv.get("name") or "Unknown Customer").strip()
        out = max(Decimal("0.00"), _dec(inv.get("amount")) - _dec(inv.get("paid_amount")))
        total_out += out
        d = by_cust[cust]
        d["outstanding"] += out
        d["invoice_count"] += 1
        due = inv.get("due_date")
        paid_dt = inv.get("payment_date") or inv.get("settled_date")
        if isinstance(due, str) and due: due = date.fromisoformat(due)
        if isinstance(paid_dt, str) and paid_dt: paid_dt = date.fromisoformat(paid_dt)
        if isinstance(due, date) and isinstance(paid_dt, date): d["delays_days"].append((paid_dt - due).days)
    cust_list = []
    for cust, data in sorted(by_cust.items(), key=lambda x: x[1]["outstanding"], reverse=True):
        share = ((data["outstanding"] / total_out) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if total_out > Decimal("0.00") else Decimal("0.00")
        avg_delay = round(sum(data["delays_days"]) / len(data["delays_days"]), 1) if data["delays_days"] else None
        cust_list.append({"customer": cust, "outstanding": str(data["outstanding"].quantize(Decimal("0.01"))), "concentration_pct": str(share), "invoice_count": data["invoice_count"], "avg_delay_days": avg_delay})
    top2 = sum(_dec(c["concentration_pct"]) for c in cust_list[:2]).quantize(Decimal("0.01"))
    return {"total_outstanding": str(total_out.quantize(Decimal("0.01"))), "top_two_concentration_pct": str(top2), "high_concentration_risk": top2 >= Decimal("60.00"), "customers": cust_list}

def compute_department_contribution(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    stats: Dict[str, Dict[str, Decimal]] = defaultdict(lambda: {"revenue": Decimal("0.00"), "cost": Decimal("0.00")})
    for r in records:
        dept = str(r.get("department") or "General").strip()
        rtype = str(r.get("record_type") or r.get("transaction_type") or "").lower()
        amt = _dec(r.get("amount") or r.get("amount_in") or r.get("amount_out"))
        if rtype in {"receivable", "revenue", "income"}: stats[dept]["revenue"] += amt
        else: stats[dept]["cost"] += amt
    out = []
    for dept, vals in sorted(stats.items()):
        net = (vals["revenue"] - vals["cost"]).quantize(Decimal("0.01"))
        margin = str(((net / vals["revenue"]) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if vals["revenue"] > Decimal("0.00") else None
        out.append({"department": dept, "revenue": str(vals["revenue"].quantize(Decimal("0.01"))), "cost": str(vals["cost"].quantize(Decimal("0.01"))), "net_contribution": str(net), "margin_pct": margin})
    return out
