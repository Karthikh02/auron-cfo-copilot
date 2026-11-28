
def plan_supplier_obligations(payables: List[Dict[str, Any]]) -> Dict[str, Any]:
    total_out = Decimal("0.00")
    by_sup: Dict[str, Dict[str, Any]] = defaultdict(lambda: {"outstanding": Decimal("0.00"), "bill_count": 0, "delays_days": [], "dates": []})
    for b in payables:
        sup = str(b.get("supplier_name") or b.get("vendor_name") or b.get("name") or "Unknown Supplier").strip()
        out = max(Decimal("0.00"), _dec(b.get("amount")) - _dec(b.get("paid_amount")))
        total_out += out
        d = by_sup[sup]
        d["outstanding"] += out
        d["bill_count"] += 1
        due = b.get("due_date")
        paid_dt = b.get("payment_date") or b.get("settled_date")
        if isinstance(due, str) and due: due = date.fromisoformat(due)
        if isinstance(paid_dt, str) and paid_dt: paid_dt = date.fromisoformat(paid_dt)
        if isinstance(due, date) and isinstance(paid_dt, date): d["delays_days"].append((paid_dt - due).days)
        if isinstance(due, date): d["dates"].append(due)
    suppliers = []
    for sup, data in sorted(by_sup.items(), key=lambda x: x[1]["outstanding"], reverse=True):
        share = ((data["outstanding"] / total_out) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if total_out > Decimal("0.00") else Decimal("0.00")
        avg_delay = round(sum(data["delays_days"]) / len(data["delays_days"]), 1) if data["delays_days"] else None
        sorted_dt = sorted(data["dates"])
        gaps = [str((sorted_dt[i] - sorted_dt[i - 1]).days) for i in range(1, len(sorted_dt))]
        suppliers.append({"supplier": sup, "outstanding": str(data["outstanding"].quantize(Decimal("0.01"))), "concentration_pct": str(share), "bill_count": data["bill_count"], "avg_payment_delay_days": avg_delay, "observed_interval_days": gaps})
    top2 = sum(_dec(s["concentration_pct"]) for s in suppliers[:2]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return {"total_outstanding": str(total_out.quantize(Decimal("0.01"))), "top_two_concentration_pct": str(top2), "high_concentration_risk": top2 >= Decimal("60.00"), "suppliers": suppliers}

def forecast_rolling_lines(monthly_series: List[Dict[str, Any]], window: int = 3) -> Dict[str, Any]:
    w = max(1, int(window or 3))
    revs = [_dec(m.get("revenue")) for m in monthly_series]
    exps = [_dec(m.get("expense")) for m in monthly_series]
    rev_slice = revs[-w:] if revs else []
    exp_slice = exps[-w:] if exps else []
    proj_rev = (sum(rev_slice, Decimal("0.00")) / Decimal(len(rev_slice))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if rev_slice else Decimal("0.00")
    proj_exp = (sum(exp_slice, Decimal("0.00")) / Decimal(len(exp_slice))).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP) if exp_slice else Decimal("0.00")
    proj_net = (proj_rev - proj_exp).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
    return {"window_months": len(rev_slice), "projected_revenue": str(proj_rev), "projected_expense": str(proj_exp), "projected_net": str(proj_net), "method": "simple_rolling_average"}

def compute_category_profitability(records: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    stats: Dict[str, Dict[str, Decimal]] = defaultdict(lambda: {"revenue": Decimal("0.00"), "cost": Decimal("0.00")})
    for r in records:
        cat = str(r.get("category") or r.get("revenue_category") or "Uncategorised").strip()
        rtype = str(r.get("record_type") or r.get("transaction_type") or "").lower()
        amt = _dec(r.get("amount") or r.get("amount_in") or r.get("amount_out"))
        if rtype in {"receivable", "revenue", "income"}: stats[cat]["revenue"] += amt
        else: stats[cat]["cost"] += amt
    out = []
    for cat, vals in sorted(stats.items()):
        net = (vals["revenue"] - vals["cost"]).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)
        margin = str(((net / vals["revenue"]) * Decimal("100")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)) if vals["revenue"] > Decimal("0.00") else None
        out.append({"category": cat, "revenue": str(vals["revenue"].quantize(Decimal("0.01"))), "cost": str(vals["cost"].quantize(Decimal("0.01"))), "net_contribution": str(net), "margin_pct": margin})
    return out
