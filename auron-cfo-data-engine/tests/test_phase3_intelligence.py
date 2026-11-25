from analytics.intelligence import detect_expense_anomalies, analyse_receivables_behaviour, compute_department_contribution

def test_anomalies():
    rows = [{"id": 1, "category": "Cloud", "reference": "B-1", "amount": "100.00"}, {"id": 2, "category": "Cloud", "reference": "B-2", "amount": "100.00"}, {"id": 3, "category": "Cloud", "reference": "B-3", "amount": "500.00"}, {"id": 4, "category": "Cloud", "reference": "B-3", "amount": "500.00"}]
    found = detect_expense_anomalies(rows)
    assert any(x["id"] == 3 and x["review_status"] == "needs_review" for x in found)
    assert any(x["id"] == 4 and any("duplicate" in r.lower() for r in x["reasons"]) for x in found)

def test_receivables():
    inv = [{"name": "Alpha", "amount": "1000.00", "paid_amount": "200.00", "due_date": "2026-11-01", "payment_date": "2026-11-06"}, {"name": "Beta", "amount": "200.00", "paid_amount": "0.00"}]
    res = analyse_receivables_behaviour(inv)
    assert res["total_outstanding"] == "1000.00"
    assert res["high_concentration_risk"] is True
    assert res["customers"][0]["avg_delay_days"] == 5.0

def test_dept():
    rows = [{"department": "Sales", "record_type": "receivable", "amount": "1000.00"}, {"department": "Sales", "record_type": "payable", "amount": "400.00"}, {"department": "Engineering", "record_type": "payroll", "amount": "600.00"}]
    out = {d["department"]: d for d in compute_department_contribution(rows)}
    assert out["Sales"]["net_contribution"] == "600.00"
    assert out["Engineering"]["margin_pct"] is None
