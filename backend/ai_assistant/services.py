from decimal import Decimal, ROUND_HALF_UP
from django.db.models import Sum, Q
from django.utils import timezone
from organizations.models import FinancialAccount, OpeningBalance
from transactions.models import Transaction
from transactions.de_bridge import get_user_transaction_analytics
from .models import AIConversation, AIMessage, AISourceReference

TWO_DP = Decimal("0.01")
def _q2(v): return Decimal(str(v or "0.00")).quantize(TWO_DP, rounding=ROUND_HALF_UP)

class AICFOAssistantService:
    @staticmethod
    def process_query(organisation, user, question, conversation=None):
        if not conversation:
            t = question[:30] + "..." if len(question) > 30 else question
            conversation = AIConversation.objects.create(organisation=organisation, user=user, title=t)
        elif conversation.organisation_id != organisation.id or conversation.user_id != user.id:
            raise ValueError("Invalid conversation access.")
        AIMessage.objects.create(conversation=conversation, sender="user", content=question)
        lq, sources = question.lower(), []
        kw = ["forecast", "payroll", "salary", "afford", "closing", "collection", "delay", "50%", "half", "10%", "increase", "lowest", "shortage", "attention", "dates", "december", "payment", "payments", "other", "outflow"]
        if any(w in lq for w in kw):
            fc = (get_user_transaction_analytics(user=user, organization_id=organisation.id, period="monthly", horizon_days=30).get("forecast") or {})
            bd = fc.get("outflow_breakdown") or {}
            op, inf, out = _q2(fc.get("opening_cash", "0.00")), _q2(fc.get("expected_inflows", "0.00")), _q2(fc.get("expected_outflows", "0.00"))
            pay, sup, oth = _q2(bd.get("payroll", "0.00")), _q2(bd.get("suppliers", "0.00")), _q2(bd.get("other_expenses", "0.00"))
            opay, cls = _q2(sup + oth), _q2(fc.get("projected_closing_cash", op + inf - out))
            dcls, hinf = _q2(op - out), _q2(inf * Decimal("0.50"))
            hcls = _q2(op + hinf - out)
            p10 = _q2(pay * Decimal("1.10"))
            p10cls = _q2(op + inf - (out + (p10 - pay)))
            lowb = _q2(fc.get("lowest_projected_balance", cls))
            lowd = fc.get("lowest_balance_date") or "Not available"
            negd = fc.get("negative_cash_dates") or []
            attd = ", ".join(str(x) for x in (negd if negd else ([lowd] if lowd != "Not available" else []))) or "None flagged"
            pnote = " (No separate payroll records in forecast breakdown; verify payroll import.)" if pay == Decimal("0.00") else ""
            lines = [f"Forecast and Affordability for {organisation.name} ({fc.get('period_start', 'N/A')} to {fc.get('period_end', 'N/A')}, {fc.get('forecast_window_days', 30)}d):", f"1. Opening cash: {op:,.2f}", f"2. Payroll: {pay:,.2f}{pnote}", f"3. Other payments: {opay:,.2f} (Suppliers: {sup:,.2f}, Other: {oth:,.2f})", f"4. Expected collections: {inf:,.2f}", f"5. Projected closing: {cls:,.2f} ({op:,.2f} + {inf:,.2f} - {pay:,.2f} - {sup:,.2f} - {oth:,.2f})", f"6. If collections delayed beyond forecast period: {dcls:,.2f} ({op:,.2f} - {pay:,.2f} - {sup:,.2f} - {oth:,.2f})", f"7. If collections 50% ({hinf:,.2f}): {hcls:,.2f}", f"8. If payroll +10% ({p10:,.2f}): {p10cls:,.2f}", f"9. Lowest projected cash balance: {lowb:,.2f} on {lowd}", f"10. Dates requiring attention: {attd}", "Note: Depends on expected collections arriving on time (not guaranteed cash). Illustrative scenarios do not alter stored records."]
            answer_text = "\n".join(lines)
            sources.append({"source_type": "forecast", "source_id": f"org-{organisation.id}-30d", "reference_label": f"{organisation.name} 30-Day Forecast", "snippet": f"Opening {op:,.2f}, Inflows {inf:,.2f}, Outflows {out:,.2f}, Closing {cls:,.2f}, Lowest {lowb:,.2f} ({lowd})."})
        elif any(w in lq for w in ["cash", "bank", "balance", "position"]):
            today = timezone.localdate()
            res_list, miss_list = [], []
            for acc in FinancialAccount.objects.filter(organization=organisation, is_active=True).order_by("account_name"):
                ob = OpeningBalance.objects.filter(financial_account=acc, opening_date__lte=today).order_by("-opening_date", "-created_at").first()
                if not ob:
                    miss_list.append(acc.account_name)
                    continue
                txs = Transaction.objects.filter(organization=organisation, financial_account=acc, transaction_date__gte=ob.opening_date, transaction_date__lte=today, currency=ob.currency)
                agg = txs.aggregate(rev=Sum("amount", filter=Q(transaction_type="revenue")), exp=Sum("amount", filter=Q(transaction_type="expense")))
                rev, exp = agg["rev"] or Decimal("0.00"), agg["exp"] or Decimal("0.00")
                cur = ob.opening_amount + rev - exp
                res_list.append((acc, ob, rev, exp, cur))
                sources.append({"source_type": "account", "source_id": str(acc.id), "reference_label": acc.account_name, "snippet": f"Opening {ob.opening_amount:,.2f} {ob.currency}; Rev {rev:,.2f}; Exp {exp:,.2f}; Current {cur:,.2f}."})
            answer_text = ("\n".join([f"Current balances for {organisation.name}:"] + [f"{a.account_name} ({a.account_type}): {c:,.2f} {o.currency} (Opening {o.opening_amount:,.2f}, Rev {r:,.2f}, Exp {e:,.2f})" for a, o, r, e, c in res_list] + (["Missing opening balance: " + ", ".join(miss_list)] if miss_list else []))) if res_list else f"No verified opening balance records found for active accounts of {organisation.name}."
        elif any(k in lq for k in ["commentary", "trend", "trends", "management", "summary", "budget risk", "risk", "assumption", "assumptions", "scenario", "scenarios", "report", "brief", "suggested action", "actions"]):
            from .mgmt_intel import build_management_reply
            answer_text, mgmt_src = build_management_reply(organisation)
            sources.append(mgmt_src)
        elif any(k in lq for k in ["anomaly", "anomalies", "duplicate", "spike", "receivable", "receivables", "concentration", "customer", "supplier", "suppliers", "payable", "rolling", "department", "margin", "contribution", "category"]):
            from .intel_helper import build_intelligence_reply
            answer_text, intel_src = build_intelligence_reply(organisation, _q2)
            sources.append(intel_src)
        else:
            answer_text = f"I can answer cash balance and 30-day cash forecast / payroll affordability questions (1-10) for {organisation.name}."
        msg = AIMessage.objects.create(conversation=conversation, sender="assistant", content=answer_text)
        for src in sources:
            AISourceReference.objects.create(message=msg, **src)
        return conversation
