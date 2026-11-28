from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from finance_ops.models import FinanceRecord

TWO_DP = Decimal("0.01")
ZERO = Decimal("0.00")

def _q2(v):
    return Decimal(str(v or "0.00")).quantize(TWO_DP, rounding=ROUND_HALF_UP)

def build_intelligence_reply(organisation, q2_fn):
    qs = list(FinanceRecord.objects.filter(organization=organisation).order_by("id"))
    by_cat = defaultdict(list)
    for r in qs:
        amt = q2_fn(r.amount)
        if r.record_type != "receivable" and amt > ZERO:
            by_cat[str(r.category or "Uncategorised").strip()].append(amt)
    anomalies, seen = [], defaultdict(int)
    for r in qs:
        if r.record_type == "receivable":
            continue
        amt = q2_fn(r.amount)
        cat = str(r.category or "Uncategorised").strip()
        ref = str(r.reference or "").strip().lower()
        vals = by_cat.get(cat, [])
        avg = (sum(vals, ZERO) / Decimal(len(vals))).quantize(TWO_DP, rounding=ROUND_HALF_UP) if vals else ZERO
        reasons = []
        if avg > ZERO and amt >= (avg * Decimal("1.50")):
            reasons.append(f"{amt:,.2f} >= 1.50x avg {avg:,.2f}")
        k = (cat.lower(), amt, ref or str(r.document_date or ""))
        seen[k] += 1
        if seen[k] > 1:
            reasons.append("possible duplicate")
        if reasons:
            anomalies.append(f"{cat} ({r.reference or r.id}): {amt:,.2f} [needs_review: " + ", ".join(reasons) + "]")
    tot_out = ZERO
    cust_map = defaultdict(lambda: ZERO)
    sup_out = ZERO
    sup_map = defaultdict(lambda: ZERO)
    dept_map = defaultdict(lambda: {"rev": ZERO, "cost": ZERO})
    for r in qs:
        amt = q2_fn(r.amount)
        paid = q2_fn(r.paid_amount)
        dept = str(r.department or "General").strip()
        if r.record_type == "receivable":
            out = max(ZERO, amt - paid)
            tot_out += out
            cust_map[str(r.name or "Unknown Customer").strip()] += out
            dept_map[dept]["rev"] += amt
        elif r.record_type == "payable":
            out = max(ZERO, amt - paid)
            sup_out += out
            sup_map[str(r.name or "Unknown Supplier").strip()] += out
            dept_map[dept]["cost"] += amt
        else:
            dept_map[dept]["cost"] += amt
    top2_ar = sum(((((q2_fn(v) / tot_out) * Decimal("100")).quantize(TWO_DP, rounding=ROUND_HALF_UP) if tot_out > ZERO else ZERO) for _, v in sorted(cust_map.items(), key=lambda x: x[1], reverse=True)[:2]), ZERO).quantize(TWO_DP)
    top2_ap = sum(((((q2_fn(v) / sup_out) * Decimal("100")).quantize(TWO_DP, rounding=ROUND_HALF_UP) if sup_out > ZERO else ZERO) for _, v in sorted(sup_map.items(), key=lambda x: x[1], reverse=True)[:2]), ZERO).quantize(TWO_DP)
    d_lines = []
    for d, v in sorted(dept_map.items()):
        net = q2_fn(v["rev"] - v["cost"])
        mg = f"{((net / v['rev']) * Decimal('100')).quantize(TWO_DP, rounding=ROUND_HALF_UP)}%" if v["rev"] > ZERO else "N/A"
        d_lines.append(f"{d}: Rev {v['rev']:,.2f}, Cost {v['cost']:,.2f}, Net {net:,.2f}, Margin {mg}")
    txt = "\n".join([f"Intelligence for {organisation.name} ({len(qs)} records):", "Anomalies: " + ("; ".join(anomalies) if anomalies else "None flagged"), f"AR Out: {tot_out:,.2f} (Top-2: {top2_ar}%, Risk: {top2_ar >= Decimal('60.00')})", f"AP Out: {sup_out:,.2f} (Top-2: {top2_ap}%, Risk: {top2_ap >= Decimal('60.00')})", "Depts: " + (" | ".join(d_lines) if d_lines else "None"), "Review flags only; verify records."])
    src = {"source_type": "intelligence", "source_id": f"org-{organisation.id}-intel", "reference_label": f"{organisation.name} Finance Intelligence", "snippet": f"Anomalies={len(anomalies)}; Top2AR={top2_ar}%; Top2AP={top2_ap}%."}
    return txt, src
