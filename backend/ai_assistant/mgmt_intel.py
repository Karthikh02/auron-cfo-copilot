# Phase 4 Management Intelligence
from collections import defaultdict
from decimal import Decimal, ROUND_HALF_UP
from finance_ops.models import FinanceRecord

TWO_DP = Decimal("0.01")
ZERO = Decimal("0.00")
HUNDRED = Decimal("100")

def _q2(v):
    return Decimal(str(v or "0.00")).quantize(TWO_DP, rounding=ROUND_HALF_UP)

def _pct(part, whole):
    return None if whole <= ZERO else ((part / whole) * HUNDRED).quantize(TWO_DP, rounding=ROUND_HALF_UP)

def build_management_intelligence(organisation):
    qs = list(FinanceRecord.objects.filter(organization=organisation).order_by("document_date", "id"))
    by_cat = defaultdict(list)
    for r in qs:
        amt = _q2(r.amount)
        if r.record_type != "receivable" and amt > ZERO:
            by_cat[str(r.category or "Uncategorised").strip()].append(amt)
    anomalies, seen = [], defaultdict(int)
    month_map = defaultdict(lambda: {"revenue": ZERO, "expense": ZERO, "count": 0})
    dept_map = defaultdict(lambda: {"revenue": ZERO, "cost": ZERO, "count": 0})
    cat_map = defaultdict(lambda: {"revenue": ZERO, "cost": ZERO, "count": 0})
    ar_out = ap_out = ZERO
    cust_map, sup_map = defaultdict(lambda: ZERO), defaultdict(lambda: ZERO)
    for r in qs:
        amt, paid = _q2(r.amount), _q2(r.paid_amount)
        cat, dept = str(r.category or "Uncategorised").strip(), str(r.department or "General").strip()
        ref, d_str = str(r.reference or "").strip().lower(), str(r.document_date or "")
        m_key = d_str[:7] if len(d_str) >= 7 else "undated"
        if r.record_type != "receivable":
            vals = by_cat.get(cat, [])
            avg = (sum(vals, ZERO) / Decimal(len(vals))).quantize(TWO_DP, rounding=ROUND_HALF_UP) if vals else ZERO
            reasons = []
            if avg > ZERO and amt >= (avg * Decimal("1.50")):
                reasons.append(f"amt {amt:,.2f}  avg {avg:,.2f}")
            dk = (cat.lower(), amt, ref or d_str)
            seen[dk] += 1
            if seen[dk] > 1:
                reasons.append("duplicate entry")
            if reasons:
                anomalies.append({"record_id": r.id, "reference": r.reference or str(r.id), "category": cat, "department": dept, "amount": str(amt), "reasons": reasons})
        if r.record_type == "receivable":
            out = max(ZERO, amt - paid)
            ar_out += out
            cust_map[str(r.name or "Unknown Customer").strip()] += out
            dept_map[dept]["revenue"] += amt
            cat_map[cat]["revenue"] += amt
            month_map[m_key]["revenue"] += amt
        else:
            if r.record_type == "payable":
                out = max(ZERO, amt - paid)
                ap_out += out
                sup_map[str(r.name or "Unknown Supplier").strip()] += out
            dept_map[dept]["cost"] += amt
            cat_map[cat]["cost"] += amt
            month_map[m_key]["expense"] += amt
        month_map[m_key]["count"] += 1
        dept_map[dept]["count"] += 1
        cat_map[cat]["count"] += 1
    top2_ar = _q2(sum((_pct(v, ar_out) or ZERO for _, v in sorted(cust_map.items(), key=lambda x: x[1], reverse=True)[:2]), ZERO))
    top2_ap = _q2(sum((_pct(v, ap_out) or ZERO for _, v in sorted(sup_map.items(), key=lambda x: x[1], reverse=True)[:2]), ZERO))
    months = [k for k in sorted(month_map.keys()) if k != "undated"]
    if len(months) >= 2:
        pm, cm = months[-2], months[-1]
        pr, pe = month_map[pm]["revenue"], month_map[pm]["expense"]
        cr, ce = month_map[cm]["revenue"], month_map[cm]["expense"]
        rd, ed = _q2(cr - pr), _q2(ce - pe)
        cn, pn = _q2(cr - ce), _q2(pr - pe)
        nd = _q2(cn - pn)
        rp, ep = _pct(rd, pr), _pct(ed, pe)
        commentary = {"current_period": cm, "previous_period": pm, "current_revenue": str(cr), "current_expense": str(ce), "current_net": str(cn), "revenue_change": str(rd), "revenue_change_pct": str(rp) if rp is not None else None, "expense_change": str(ed), "expense_change_pct": str(ep) if ep is not None else None, "net_change": str(nd), "narrative": f"{cm} vs {pm}: Rev {cr:,.2f} ({rd:+,.2f}), Exp {ce:,.2f} ({ed:+,.2f}), Net {cn:,.2f} ({nd:+,.2f})."}
    elif len(months) == 1:
        om = months[0]
        ra, ea = month_map[om]["revenue"], month_map[om]["expense"]
        na = _q2(ra - ea)
        commentary = {"current_period": om, "previous_period": None, "current_revenue": str(ra), "current_expense": str(ea), "current_net": str(na), "revenue_change": None, "revenue_change_pct": None, "expense_change": None, "expense_change_pct": None, "net_change": None, "narrative": f"Single period {om}: Rev {ra:,.2f}, Exp {ea:,.2f}, Net {na:,.2f}."}
    else:
        commentary = {"current_period": None, "previous_period": None, "current_revenue": "0.00", "current_expense": "0.00", "current_net": "0.00", "revenue_change": None, "revenue_change_pct": None, "expense_change": None, "expense_change_pct": None, "net_change": None, "narrative": "No dated records available."}
    trends = [f"Cost {c}: {v["cost"]:,.2f} ({v["count"]} rec)" for c, v in sorted(cat_map.items(), key=lambda x: x[1]["cost"], reverse=True)[:3] if v["cost"] > ZERO] + [f"Rev {c}: {v["revenue"]:,.2f} ({v["count"]} rec)" for c, v in sorted(cat_map.items(), key=lambda x: x[1]["revenue"], reverse=True)[:2] if v["revenue"] > ZERO]
    if anomalies:
        trends.append(f"{len(anomalies)} anomaly flag(s)")
    if not trends:
        trends.append("No trend drivers yet")
    wk = months[-3:]
    br = _q2(sum((month_map[k]["revenue"] for k in wk), ZERO) / Decimal(len(wk))) if wk else _q2(sum((v["revenue"] for v in dept_map.values()), ZERO))
    be = _q2(sum((month_map[k]["expense"] for k in wk), ZERO) / Decimal(len(wk))) if wk else _q2(sum((v["cost"] for v in dept_map.values()), ZERO))
    bn = _q2(br - be)
    cr, ce = _q2(br * Decimal("0.85")), _q2(be * Decimal("1.10"))
    gr, ge = _q2(br * Decimal("1.15")), _q2(be * Decimal("0.95"))
    scenarios = {"baseline_window_months": len(wk), "base": {"revenue": str(br), "expense": str(be), "net": str(bn), "assumptions": "Rolling average baseline"}, "conservative": {"revenue": str(cr), "expense": str(ce), "net": str(_q2(cr - ce)), "assumptions": "-15% rev, +10% exp"}, "growth": {"revenue": str(gr), "expense": str(ge), "net": str(_q2(gr - ge)), "assumptions": "+15% rev, -5% exp"}}
    risks = []
    if bn < ZERO:
        risks.append({"severity": "high", "area": "net_run_rate", "detail": f"Negative net run-rate ({bn:,.2f})."})
    if top2_ap >= Decimal("60.00"):
        risks.append({"severity": "medium", "area": "supplier_concentration", "detail": f"Top-2 AP {top2_ap}% ({ap_out:,.2f})."})
    if top2_ar >= Decimal("60.00"):
        risks.append({"severity": "medium", "area": "receivables_concentration", "detail": f"Top-2 AR {top2_ar}% ({ar_out:,.2f})."})
    if anomalies:
        risks.append({"severity": "medium", "area": "anomalies", "detail": f"{len(anomalies)} anomaly flag(s)."})
    h = "critical" if any(x["severity"] == "high" for x in risks) else ("watch" if risks else "healthy")
    actions = []
    if anomalies:
        actions.append({"priority": 1, "action": "Audit flagged expense spikes and duplicates", "rationale": "Protects margin accuracy", "evidence": f"{len(anomalies)} of {len(qs)} records"})
    if top2_ap >= Decimal("60.00"):
        actions.append({"priority": 2, "action": "Review top supplier concentration and terms", "rationale": "Reduces vendor risk", "evidence": f"Top-2 AP {top2_ap}% of {ap_out:,.2f}"})
    if top2_ar >= Decimal("60.00"):
        actions.append({"priority": 3, "action": "Tighten collections on top AR accounts", "rationale": "Improves cash inflow", "evidence": f"Top-2 AR {top2_ar}% of {ar_out:,.2f}"})
    if not actions:
        actions.append({"priority": 1, "action": "Reconcile monthly records and expand history", "rationale": "Improves forecast reliability", "evidence": f"{len(qs)} records"})
    summary = {"health_status": h, "record_count": len(qs), "ar_outstanding": str(_q2(ar_out)), "ap_outstanding": str(_q2(ap_out)), "baseline_net": str(bn), "headline": f"{h.upper()}: Net {bn:,.2f}, AR {_q2(ar_out):,.2f}, AP {_q2(ap_out):,.2f} ({len(qs)} rec)."}
    report = "\n".join([f"Executive Brief - {organisation.name}", "Summary: " + summary["headline"], "Commentary: " + commentary["narrative"], "Trends: " + "; ".join(trends), f"Scenarios (Net): Base {bn:,.2f} / Conservative {_q2(cr - ce):,.2f} / Growth {_q2(gr - ge):,.2f}", "Risks: " + ("; ".join(x["detail"] for x in risks) if risks else "None"), f"Top Action: {actions[0]["action"]} [{actions[0]["evidence"]}]"])
    return {"organization_id": organisation.id, "management_summary": summary, "monthly_commentary": commentary, "trend_explanations": trends, "budget_risks": risks, "assumption_comparisons": scenarios, "suggested_actions": actions, "nl_report": report}

def build_management_reply(organisation):
    p = build_management_intelligence(organisation)
    return p["nl_report"], {"source_type": "management_intelligence", "source_id": f"org-{organisation.id}-mgmt", "reference_label": f"{organisation.name} Management Intelligence", "snippet": p["management_summary"]["headline"]}
