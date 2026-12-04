def _fallback_org_id(request):
    user = getattr(request, 'user', None)
    if not user or not getattr(user, 'is_authenticated', False):
        return None
    try:
        from accounts.models import OrganisationMembership
        mem = OrganisationMembership.objects.filter(user=user, status='active', organization__approval_status='approved').values_list('organization_id', flat=True).first()
        return mem
    except Exception:
        return None

import csv
from datetime import timedelta
from decimal import Decimal
from django.db.models import Sum
from django.utils import timezone
from django.http import HttpResponse
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status, permissions
from rest_framework.exceptions import ValidationError, PermissionDenied
from rest_framework.generics import get_object_or_404
from decimal import InvalidOperation
from organizations.models import Organization
from accounts.models import OrganisationMembership
from transactions.models import Transaction
from .models import FinanceRecord
from .serializers import FinanceRecordSerializer
from .export_utils import render_finance_report
from organizations.subscriptions import require_feature

class OrgFinanceView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get_org(self, request, data=None):
        data = data or {}
        org_id = request.headers.get('X-Organisation-ID') or request.query_params.get('organization_id') or data.get('organization') or data.get('organization_id') or _fallback_org_id(request)
        if not org_id:
            raise ValidationError({'organization_id':'Pass the active organisation ID.'})
        try: org = Organization.objects.get(pk=org_id, approval_status='approved')
        except (Organization.DoesNotExist, ValueError): raise PermissionDenied('Organisation is unavailable or not approved.')
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(user=request.user, organization=org, status='active').exists():
            raise PermissionDenied('You do not have active access to this organisation.')
        return org

class FinanceRecordListCreate(OrgFinanceView):
    def _enforce_record_plan(self, org, kind):
        if kind in ('receivable', 'payable'):
            require_feature(org, 'ar_ap_analysis', 'Receivables and payables tracking requires the Growth plan (₹3,999/month) or higher.')
        elif kind == 'budget':
            require_feature(org, 'budget_vs_actual', 'Budget vs actual tracking requires the Growth plan (₹3,999/month) or higher.')

    def get(self, request):
        org=self.get_org(request); qs=FinanceRecord.objects.filter(organization=org)
        kind=request.query_params.get('type')
        if kind:
            if kind not in dict(FinanceRecord.TYPES): raise ValidationError({'type':'Invalid record type.'})
            self._enforce_record_plan(org, kind)
            qs=qs.filter(record_type=kind)
        period=request.query_params.get('period')
        if period: qs=qs.filter(period=period)
        search=request.query_params.get('search')
        if search: qs=qs.filter(name__icontains=search) | qs.filter(reference__icontains=search)
        return Response(FinanceRecordSerializer(qs, many=True).data)
    def post(self, request):
        org=self.get_org(request, request.data); payload=request.data.copy(); payload['organization']=org.id
        self._enforce_record_plan(org, payload.get('record_type'))
        s=FinanceRecordSerializer(data=payload); s.is_valid(raise_exception=True); s.save(created_by=request.user)
        return Response(s.data,status=status.HTTP_201_CREATED)

class FinanceRecordDetail(OrgFinanceView):
    def get_object(self, request, pk):
        org=self.get_org(request); return get_object_or_404(FinanceRecord, pk=pk, organization=org)
    def patch(self, request, pk):
        obj=self.get_object(request,pk); payload=request.data.copy(); payload['organization']=obj.organization_id
        s=FinanceRecordSerializer(obj,data=payload,partial=True); s.is_valid(raise_exception=True); s.save(); return Response(s.data)
    def delete(self, request, pk):
        self.get_object(request,pk).delete(); return Response(status=status.HTTP_204_NO_CONTENT)

class FinanceAnalytics(OrgFinanceView):
    def get(self, request):
        org=self.get_org(request); today=timezone.localdate(); month=today.strftime('%Y-%m')
        tx=Transaction.objects.filter(organization=org, transaction_date__year=today.year, transaction_date__month=today.month)
        revenue=tx.filter(transaction_type='revenue').aggregate(v=Sum('amount'))['v'] or Decimal('0')
        expenses=tx.filter(transaction_type='expense').aggregate(v=Sum('amount'))['v'] or Decimal('0')
        records=FinanceRecord.objects.filter(organization=org)
        ar=records.filter(record_type='receivable').aggregate(v=Sum('amount'))['v'] or Decimal('0')
        ar_paid=records.filter(record_type='receivable').aggregate(v=Sum('paid_amount'))['v'] or Decimal('0')
        ap=records.filter(record_type='payable').aggregate(v=Sum('amount'))['v'] or Decimal('0')
        ap_paid=records.filter(record_type='payable').aggregate(v=Sum('paid_amount'))['v'] or Decimal('0')
        payroll=records.filter(record_type='payroll',period=month).aggregate(v=Sum('amount'))['v'] or Decimal('0')
        budget=records.filter(record_type='budget',period=month).aggregate(v=Sum('amount'))['v'] or Decimal('0')
        return Response({'period':month,'revenue':revenue,'expenses':expenses,'net_income':revenue-expenses,'receivables':ar-ar_paid,'payables':ap-ap_paid,'payroll':payroll,'budget':budget,'actual_expenses':expenses,'records_count':records.count(),'data_source':'organisation transactions and finance records'})

class FinanceSimulator(OrgFinanceView):
    def post(self, request):
        org=self.get_org(request)
        require_feature(org, 'simulator', 'What-if financial simulator requires the Growth plan (₹3,999/month) or higher.')
        try:
            revenue=Decimal(str(request.data.get('revenue_change_pct',0))); expense=Decimal(str(request.data.get('expense_change_pct',0)))
        except InvalidOperation:
            raise ValidationError('Scenario changes must be valid numbers.')
        if not revenue.is_finite() or not expense.is_finite() or abs(revenue)>500 or abs(expense)>500: raise ValidationError('Scenario changes must be finite numbers between -500% and 500%.')
        today=timezone.localdate(); tx=Transaction.objects.filter(organization=org,transaction_date__year=today.year,transaction_date__month=today.month)
        base_rev=tx.filter(transaction_type='revenue').aggregate(v=Sum('amount'))['v'] or Decimal(0); base_exp=tx.filter(transaction_type='expense').aggregate(v=Sum('amount'))['v'] or Decimal(0)
        projected_rev=(base_rev*(1+revenue/100)).quantize(Decimal('.01')); projected_exp=(base_exp*(1+expense/100)).quantize(Decimal('.01'))
        return Response({'baseline':{'revenue':base_rev,'expenses':base_exp,'net_income':base_rev-base_exp},'scenario':{'revenue':projected_rev,'expenses':projected_exp,'net_income':projected_rev-projected_exp},'assumptions':{'revenue_change_pct':revenue,'expense_change_pct':expense},'note':'Projection uses current-month recorded transactions; it is a scenario estimate, not a forecast guarantee.'})

class FinanceAlerts(OrgFinanceView):
    def get(self, request):
        org=self.get_org(request)
        require_feature(org, 'alerts', 'Financial alerts and notifications require the Growth plan (₹3,999/month) or higher.')
        today=timezone.localdate(); alerts=[]
        for r in FinanceRecord.objects.filter(organization=org,record_type__in=['receivable','payable']).exclude(status__in=['paid','received','closed']):
            outstanding=r.outstanding
            if outstanding<=0: continue
            if r.due_date and r.due_date<today: level='critical'; msg=f'{r.get_record_type_display()} {r.reference or r.name} is overdue.'
            elif r.due_date and r.due_date<=today+timedelta(days=7): level='warning'; msg=f'{r.get_record_type_display()} {r.reference or r.name} is due within 7 days.'
            else: continue
            alerts.append({'id':r.id,'level':level,'message':msg,'amount':outstanding,'due_date':r.due_date,'record_type':r.record_type})
        return Response({'count':len(alerts),'alerts':alerts})

class FinanceReport(OrgFinanceView):
    def get(self, request):
        org=self.get_org(request); kind=request.query_params.get('type','all')
        fmt=(request.query_params.get('format') or 'csv').lower().strip()
        if fmt == 'excel':
            fmt = 'xlsx'
        if fmt not in ('csv', 'xlsx', 'pdf'):
            raise ValidationError({'format': 'Invalid export format. Use csv, xlsx, or pdf.'})
        if fmt in ('xlsx', 'pdf'):
            require_feature(org, 'pdf_excel_export', 'PDF and Excel report exports require the Growth plan (₹3,999/month) or higher.')
        qs=FinanceRecord.objects.filter(organization=org)
        if kind not in [key for key, _ in FinanceRecord.TYPES] + ['all']:
            raise ValidationError({'type':'Invalid report type.'})
        if kind in dict(FinanceRecord.TYPES): qs=qs.filter(record_type=kind)
        period=request.query_params.get('period')
        if period: qs=qs.filter(period=period)
        return render_finance_report(org, kind, period, fmt, qs)

from collections import defaultdict
from decimal import ROUND_HALF_UP

from collections import defaultdict
from decimal import ROUND_HALF_UP

from collections import defaultdict
from decimal import ROUND_HALF_UP

class FinanceIntelligence(OrgFinanceView):
    def _q2(self, val):
        return Decimal(str(val or '0.00')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    def _pct(self, part, total):
        part_q = self._q2(part)
        tot_q = self._q2(total)
        if tot_q <= Decimal('0.00'):
            return Decimal('0.00')
        return ((part_q / tot_q) * Decimal('100')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)

    def _margin_pct(self, rev, cost):
        rev_q = self._q2(rev)
        cost_q = self._q2(cost)
        if rev_q <= Decimal('0.00'):
            return None
        return str((((rev_q - cost_q) / rev_q) * Decimal('100')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))

    def get(self, request):
        org = self.get_org(request)
        qs = list(FinanceRecord.objects.filter(organization=org).order_by('id'))
        by_cat = defaultdict(list)
        for r in qs:
            amt = self._q2(r.amount)
            if r.record_type != 'receivable' and amt > Decimal('0.00'):
                by_cat[str(r.category or 'Uncategorised').strip()].append(amt)
        anomalies, seen = [], defaultdict(int)
        for r in qs:
            if r.record_type == 'receivable':
                continue
            amt = self._q2(r.amount)
            cat = str(r.category or 'Uncategorised').strip()
            ref = str(r.reference or '').strip().lower()
            vals = by_cat.get(cat, [])
            avg = (sum(vals, Decimal('0.00')) / Decimal(len(vals))).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP) if vals else Decimal('0.00')
            reasons = []
            if avg > Decimal('0.00') and amt >= (avg * Decimal('1.50')):
                reasons.append(f'Amount {amt} is >= 1.50x category average {avg}')
            k = (cat.lower(), amt, ref or str(r.document_date or ''))
            seen[k] += 1
            if seen[k] > 1:
                reasons.append('Potential duplicate entry matching category, amount, and reference/date')
            if reasons:
                anomalies.append({'id': r.id, 'reference': r.reference, 'category': cat, 'amount': str(amt), 'category_average': str(avg), 'review_status': 'needs_review', 'reasons': reasons})
        tot_out = Decimal('0.00')
        cust_map = defaultdict(lambda: {'outstanding': Decimal('0.00'), 'invoice_count': 0})
        sup_out = Decimal('0.00')
        sup_map = defaultdict(lambda: {'outstanding': Decimal('0.00'), 'bill_count': 0})
        cat_map = defaultdict(lambda: {'revenue': Decimal('0.00'), 'cost': Decimal('0.00')})
        dept_map = defaultdict(lambda: {'revenue': Decimal('0.00'), 'cost': Decimal('0.00')})
        month_map = defaultdict(lambda: {'revenue': Decimal('0.00'), 'expense': Decimal('0.00')})
        for r in qs:
            amt = self._q2(r.amount)
            paid = self._q2(r.paid_amount)
            cat = str(r.category or 'Uncategorised').strip()
            dept = str(r.department or 'General').strip()
            m_key = str(r.period or (r.document_date.strftime('%Y-%m') if r.document_date else 'current'))
            if r.record_type == 'receivable':
                out = max(Decimal('0.00'), amt - paid)
                tot_out += out
                c = cust_map[str(r.name or 'Unknown Customer').strip()]
                c['outstanding'] += out
                c['invoice_count'] += 1
                cat_map[cat]['revenue'] += amt
                dept_map[dept]['revenue'] += amt
                month_map[m_key]['revenue'] += amt
            else:
                if r.record_type == 'payable':
                    out = max(Decimal('0.00'), amt - paid)
                    sup_out += out
                    sp = sup_map[str(r.name or 'Unknown Supplier').strip()]
                    sp['outstanding'] += out
                    sp['bill_count'] += 1
                cat_map[cat]['cost'] += amt
                dept_map[dept]['cost'] += amt
                month_map[m_key]['expense'] += amt
        customers = []
        for k, v in sorted(cust_map.items(), key=lambda x: x[1]['outstanding'], reverse=True):
            customers.append({'customer': k, 'outstanding': str(self._q2(v['outstanding'])), 'concentration_pct': str(self._pct(v['outstanding'], tot_out)), 'invoice_count': v['invoice_count']})
        top2_ar = sum((self._q2(c['concentration_pct']) for c in customers[:2]), Decimal('0.00')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        suppliers = []
        for k, v in sorted(sup_map.items(), key=lambda x: x[1]['outstanding'], reverse=True):
            suppliers.append({'supplier': k, 'outstanding': str(self._q2(v['outstanding'])), 'concentration_pct': str(self._pct(v['outstanding'], sup_out)), 'bill_count': v['bill_count']})
        top2_ap = sum((self._q2(sp['concentration_pct']) for sp in suppliers[:2]), Decimal('0.00')).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)
        categories = []
        for k, v in sorted(cat_map.items()):
            net = self._q2(v['revenue'] - v['cost'])
            categories.append({'category': k, 'revenue': str(self._q2(v['revenue'])), 'cost': str(self._q2(v['cost'])), 'net_contribution': str(net), 'margin_pct': self._margin_pct(v['revenue'], v['cost'])})
        departments = []
        for k, v in sorted(dept_map.items()):
            net = self._q2(v['revenue'] - v['cost'])
            departments.append({'department': k, 'revenue': str(self._q2(v['revenue'])), 'cost': str(self._q2(v['cost'])), 'net_contribution': str(net), 'margin_pct': self._margin_pct(v['revenue'], v['cost'])})
        m_keys = sorted(month_map.keys())[-3:]
        p_rev = (sum((month_map[k]['revenue'] for k in m_keys), Decimal('0.00')) / Decimal(len(m_keys))).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP) if m_keys else Decimal('0.00')
        p_exp = (sum((month_map[k]['expense'] for k in m_keys), Decimal('0.00')) / Decimal(len(m_keys))).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP) if m_keys else Decimal('0.00')
        return Response({'organization_id': org.id, 'anomalies': anomalies, 'receivables_behaviour': {'total_outstanding': str(self._q2(tot_out)), 'top_two_concentration_pct': str(top2_ar), 'high_concentration_risk': top2_ar >= Decimal('60.00'), 'customers': customers}, 'supplier_planning': {'total_outstanding': str(self._q2(sup_out)), 'top_two_concentration_pct': str(top2_ap), 'high_concentration_risk': top2_ap >= Decimal('60.00'), 'suppliers': suppliers}, 'rolling_forecast': {'window_months': len(m_keys), 'projected_revenue': str(p_rev), 'projected_expense': str(p_exp), 'projected_net': str(self._q2(p_rev - p_exp)), 'method': 'simple_rolling_average'}, 'category_profitability': categories, 'department_contribution': departments})


class FinanceManagementIntelligence(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get(self, request):
        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or request.data.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not OrganisationMembership.objects.filter(user=request.user, organization=org, status="active").exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)
        require_feature(org, "advanced_intelligence", "Management intelligence requires the Business plan (₹9,999/month) or higher.")
        from ai_assistant.mgmt_intel import build_management_intelligence
        return Response(build_management_intelligence(org), status=status.HTTP_200_OK)


class FinanceEnterpriseConsolidationView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _q2(self, val):
        return Decimal(str(val or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    def _is_intercompany(self, ref, cat):
        r = (ref or "").strip().upper()
        c = (cat or "").strip().upper()
        return r.startswith(("IC-", "IC_", "INTERCOMPANY")) or c.startswith(("IC-", "IC_", "INTERCOMPANY"))

    def get(self, request):
        from organizations.models import Branch

        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        primary_org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=primary_org, status="active"
        ).exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)

        if request.user.is_superuser:
            allowed_qs = Organization.objects.filter(approval_status="approved").order_by("id")
        else:
            allowed_ids = OrganisationMembership.objects.filter(
                user=request.user, status="active", organization__approval_status="approved"
            ).values_list("organization_id", flat=True)
            allowed_qs = Organization.objects.filter(id__in=allowed_ids).order_by("id")

        exclude_ic = str(request.query_params.get("exclude_intercompany", "false")).lower() in ("1", "true", "yes")
        period = (request.query_params.get("period") or "").strip()
        selected_orgs = list(allowed_qs)

        branch_map = {
            b.id: {
                "branch_id": b.id, "organization_id": b.organization_id,
                "organization_name": b.organization.name, "branch_name": b.branch_name,
                "city": b.city, "is_active": b.is_active,
                "revenue": Decimal("0.00"), "expense": Decimal("0.00"), "net": Decimal("0.00"),
                "receivable": Decimal("0.00"), "payable": Decimal("0.00"),
                "payroll": Decimal("0.00"), "budget": Decimal("0.00"),
            }
            for b in Branch.objects.filter(organization__in=selected_orgs).select_related("organization")
        }
        unassigned = {
            "branch_id": None, "organization_id": primary_org.id,
            "organization_name": primary_org.name, "branch_name": "Unassigned",
            "city": "", "is_active": True,
            "revenue": Decimal("0.00"), "expense": Decimal("0.00"), "net": Decimal("0.00"),
            "receivable": Decimal("0.00"), "payable": Decimal("0.00"),
            "payroll": Decimal("0.00"), "budget": Decimal("0.00"),
        }
        entity_map = {
            o.id: {
                "organization_id": o.id, "name": o.name, "base_currency": o.base_currency,
                "is_primary": o.id == primary_org.id,
                "revenue": Decimal("0.00"), "expense": Decimal("0.00"), "net": Decimal("0.00"),
                "receivable": Decimal("0.00"), "payable": Decimal("0.00"),
                "payroll": Decimal("0.00"), "budget": Decimal("0.00"),
                "intercompany_excluded_count": 0,
            }
            for o in selected_orgs
        }

        tx_qs = Transaction.objects.filter(organization__in=selected_orgs).select_related("category")
        if period:
            tx_qs = tx_qs.filter(transaction_date__startswith=period)
        for tx in tx_qs:
            cat_name = tx.category.name if tx.category else ""
            if exclude_ic and self._is_intercompany(tx.description, cat_name):
                entity_map[tx.organization_id]["intercompany_excluded_count"] += 1
                continue
            amt = Decimal(str(tx.amount or "0.00"))
            b_entry = branch_map.get(tx.branch_id, unassigned)
            e_entry = entity_map[tx.organization_id]
            if tx.transaction_type == "revenue":
                b_entry["revenue"] += amt; e_entry["revenue"] += amt
            elif tx.transaction_type == "expense":
                b_entry["expense"] += amt; e_entry["expense"] += amt

        rec_qs = FinanceRecord.objects.filter(organization__in=selected_orgs)
        if period:
            rec_qs = rec_qs.filter(period=period)
        for rec in rec_qs:
            if exclude_ic and self._is_intercompany(rec.reference, rec.category):
                entity_map[rec.organization_id]["intercompany_excluded_count"] += 1
                continue
            amt = Decimal(str(rec.amount or "0.00"))
            b_entry = branch_map.get(rec.branch_id, unassigned)
            e_entry = entity_map[rec.organization_id]
            if rec.record_type in ("receivable", "payable", "payroll", "budget"):
                b_entry[rec.record_type] += amt; e_entry[rec.record_type] += amt

        branches_out = []
        for item in list(branch_map.values()) + [unassigned]:
            if item["branch_id"] is None and not any(item[k] != Decimal("0.00") for k in ("revenue", "expense", "receivable", "payable", "payroll", "budget")):
                continue
            item["net"] = self._q2(item["revenue"] - item["expense"])
            for k in ("revenue", "expense", "net", "receivable", "payable", "payroll", "budget"):
                item[k] = str(self._q2(item[k]))
            branches_out.append(item)

        entities_out = []
        tot_rev = tot_exp = tot_ar = tot_ap = tot_pay = tot_bud = Decimal("0.00")
        for item in entity_map.values():
            tot_rev += item["revenue"]; tot_exp += item["expense"]
            tot_ar += item["receivable"]; tot_ap += item["payable"]
            tot_pay += item["payroll"]; tot_bud += item["budget"]
            item["net"] = self._q2(item["revenue"] - item["expense"])
            for k in ("revenue", "expense", "net", "receivable", "payable", "payroll", "budget"):
                item[k] = str(self._q2(item[k]))
            entities_out.append(item)

        return Response({
            "primary_organization_id": primary_org.id,
            "reporting_currency": primary_org.base_currency,
            "exclude_intercompany": exclude_ic,
            "period": period or None,
            "consolidated_totals": {
                "revenue": str(self._q2(tot_rev)), "expense": str(self._q2(tot_exp)),
                "net": str(self._q2(tot_rev - tot_exp)), "receivable": str(self._q2(tot_ar)),
                "payable": str(self._q2(tot_ap)), "payroll": str(self._q2(tot_pay)),
                "budget": str(self._q2(tot_bud)),
            },
            "entities": entities_out,
            "branches": branches_out,
        }, status=status.HTTP_200_OK)


class FinanceEnterpriseModelsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.core.cache import cache

        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)

        models = cache.get(f"ent_custom_models:{org.id}") or []
        tx_rev = sum(Decimal(str(t.amount or "0")) for t in Transaction.objects.filter(organization=org, transaction_type="revenue"))
        tx_exp = sum(Decimal(str(t.amount or "0")) for t in Transaction.objects.filter(organization=org, transaction_type="expense"))
        ar = sum(Decimal(str(r.amount or "0")) for r in FinanceRecord.objects.filter(organization=org, record_type="receivable"))
        ap = sum(Decimal(str(r.amount or "0")) for r in FinanceRecord.objects.filter(organization=org, record_type="payable"))

        ctx = {"revenue": tx_rev, "expense": tx_exp, "net": tx_rev - tx_exp, "receivable": ar, "payable": ap}
        evaluated = []
        for m in models:
            expr = (m.get("formula") or "").strip()
            val = None
            try:
                safe_expr = expr
                for k, v_num in ctx.items():
                    safe_expr = safe_expr.replace(k, f"Decimal('{v_num}')")
                allowed_chars = set("0123456789.+-*/() Decimal'eE")
                if safe_expr and set(safe_expr) <= allowed_chars:
                    res = eval(safe_expr, {"__builtins__": {}, "Decimal": Decimal}, {})
                    val = str(Decimal(str(res)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))
            except Exception:
                val = None
            evaluated.append({**m, "evaluated_value": val})

        return Response({"organization_id": org.id, "context": {k: str(v_num) for k, v_num in ctx.items()}, "models": evaluated}, status=status.HTTP_200_OK)

    def post(self, request):
        from django.core.cache import cache

        org_id = request.headers.get("X-Organisation-ID") or request.data.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)

        name = (request.data.get("name") or "").strip()
        formula = (request.data.get("formula") or "").strip()
        if not name or not formula:
            return Response({"error": "name and formula are required."}, status=status.HTTP_400_BAD_REQUEST)

        key = f"ent_custom_models:{org.id}"
        models = list(cache.get(key) or [])
        item = {"id": len(models) + 1, "name": name, "formula": formula, "notes": (request.data.get("notes") or "").strip()}
        models.append(item)
        cache.set(key, models, timeout=None)
        return Response(item, status=status.HTTP_201_CREATED)


class FinanceEnterpriseSsoView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from django.core.cache import cache

        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)

        cfg = cache.get(f"ent_sso:{org.id}") or {
            "enabled": False, "provider": "oidc", "entity_id": "",
            "sso_url": "", "client_id": "", "allowed_domain": "",
        }
        return Response({"organization_id": org.id, "sso": cfg}, status=status.HTTP_200_OK)

    def put(self, request):
        from django.core.cache import cache

        org_id = request.headers.get("X-Organisation-ID") or request.data.get("organization_id") or _fallback_org_id(request)
        if not org_id:
            return Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)

        cfg = {
            "enabled": bool(request.data.get("enabled", False)),
            "provider": (request.data.get("provider") or "oidc").strip(),
            "entity_id": (request.data.get("entity_id") or "").strip(),
            "sso_url": (request.data.get("sso_url") or "").strip(),
            "client_id": (request.data.get("client_id") or "").strip(),
            "allowed_domain": (request.data.get("allowed_domain") or "").strip(),
        }
        cache.set(f"ent_sso:{org.id}", cfg, timeout=None)
        return Response({"organization_id": org.id, "sso": cfg}, status=status.HTTP_200_OK)


class FinanceEnterpriseAuditView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_org(self, request, payload=None):
        payload = payload or {}
        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request) or payload.get("organization_id")
        if not org_id:
            return None, Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return None, Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)
        return org, None

    def get(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request)
        if err:
            return err
        logs = list(cache.get(f"ent_audit:{org.id}") or [])
        action = (request.query_params.get("action") or "").strip().lower()
        resource_type = (request.query_params.get("resource_type") or "").strip().lower()
        if action:
            logs = [x for x in logs if action in (x.get("action") or "").lower()]
        if resource_type:
            logs = [x for x in logs if resource_type in (x.get("resource_type") or "").lower()]

        if request.query_params.get("format") == "csv":
            resp = HttpResponse(content_type="text/csv")
            resp["Content-Disposition"] = f'attachment; filename="audit_log_org_{org.id}.csv"'
            writer = csv.writer(resp)
            writer.writerow(["id", "timestamp", "actor", "action", "resource_type", "resource_id", "ip_address"])
            for row in logs:
                writer.writerow([row.get("id"), row.get("timestamp"), row.get("actor"), row.get("action"), row.get("resource_type"), row.get("resource_id"), row.get("ip_address")])
            return resp

        return Response({"organization_id": org.id, "count": len(logs), "logs": logs}, status=status.HTTP_200_OK)

    def post(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request, request.data)
        if err:
            return err
        key = f"ent_audit:{org.id}"
        logs = list(cache.get(key) or [])
        entry = {
            "id": len(logs) + 1,
            "timestamp": timezone.now().isoformat(),
            "actor": getattr(request.user, "email", None) or getattr(request.user, "username", "system"),
            "action": (request.data.get("action") or "record.updated").strip(),
            "resource_type": (request.data.get("resource_type") or "finance_record").strip(),
            "resource_id": str(request.data.get("resource_id") or ""),
            "ip_address": request.META.get("REMOTE_ADDR", ""),
        }
        logs.insert(0, entry)
        cache.set(key, logs[:500], timeout=None)
        return Response(entry, status=status.HTTP_201_CREATED)


class FinanceEnterpriseIntegrationsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_org(self, request, payload=None):
        payload = payload or {}
        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request) or payload.get("organization_id")
        if not org_id:
            return None, Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return None, Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)
        return org, None

    def get(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request)
        if err:
            return err
        items = list(cache.get(f"ent_integrations:{org.id}") or [])
        return Response({"organization_id": org.id, "integrations": items}, status=status.HTTP_200_OK)

    def post(self, request):
        import hashlib, hmac
        from django.core.cache import cache

        org, err = self._get_org(request, request.data)
        if err:
            return err
        name = (request.data.get("name") or "").strip()
        target_url = (request.data.get("target_url") or "").strip()
        if not name or not target_url:
            return Response({"error": "name and target_url are required."}, status=status.HTTP_400_BAD_REQUEST)

        secret = (request.data.get("signing_secret") or "auron-enterprise-secret").encode("utf-8")
        sig = hmac.new(secret, f"{org.id}:{name}:{target_url}".encode("utf-8"), hashlib.sha256).hexdigest()[:16]
        key = f"ent_integrations:{org.id}"
        items = list(cache.get(key) or [])
        item = {
            "id": len(items) + 1,
            "name": name,
            "target_url": target_url,
            "event": (request.data.get("event") or "finance.report.ready").strip(),
            "active": bool(request.data.get("active", True)),
            "signature_preview": f"sha256={sig}...",
            "created_at": timezone.now().isoformat(),
        }
        items.append(item)
        cache.set(key, items, timeout=None)
        return Response(item, status=status.HTTP_201_CREATED)


    def patch(self, request):
        from .models import EnterpriseIntegrationWebhook
        org = self.get_org(request, request.data)
        wh_id = request.data.get("id")
        if not wh_id: return Response({"error": "id is required."}, status=status.HTTP_400_BAD_REQUEST)
        w = get_object_or_404(EnterpriseIntegrationWebhook, id=wh_id, organization=org)
        if "active" in request.data: w.active = bool(request.data["active"])
        if "event" in request.data and str(request.data["event"]).strip(): w.event = str(request.data["event"]).strip()
        w.save()
        return Response({"id": w.id, "name": w.name, "target_url": w.target_url, "event": w.event, "active": w.active, "signature_preview": w.signature_preview}, status=status.HTTP_200_OK)

    def delete(self, request):
        from .models import EnterpriseIntegrationWebhook
        org = self.get_org(request, request.data)
        wh_id = request.query_params.get("id") or request.data.get("id")
        if not wh_id: return Response({"error": "id is required."}, status=status.HTTP_400_BAD_REQUEST)
        w = get_object_or_404(EnterpriseIntegrationWebhook, id=wh_id, organization=org)
        w.delete()
        return Response({"deleted": int(wh_id)}, status=status.HTTP_200_OK)


class FinanceEnterpriseRetentionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def _get_org(self, request, payload=None):
        payload = payload or {}
        org_id = request.headers.get("X-Organisation-ID") or request.query_params.get("organization_id") or _fallback_org_id(request) or payload.get("organization_id")
        if not org_id:
            return None, Response({"error": "Organisation context missing."}, status=status.HTTP_400_BAD_REQUEST)
        org = get_object_or_404(Organization, id=org_id, approval_status="approved")
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(
            user=request.user, organization=org, status="active"
        ).exists():
            return None, Response({"error": "You do not have access to this organisation."}, status=status.HTTP_403_FORBIDDEN)
        return org, None

    def get(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request)
        if err:
            return err
        policy = cache.get(f"ent_retention:{org.id}") or {
            "transactions_days": 2555,
            "audit_days": 1825,
            "reports_days": 730,
            "legal_hold": False,
        }
        return Response({"organization_id": org.id, "retention": policy}, status=status.HTTP_200_OK)

    def put(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request, request.data)
        if err:
            return err
        policy = {
            "transactions_days": int(request.data.get("transactions_days", 2555)),
            "audit_days": int(request.data.get("audit_days", 1825)),
            "reports_days": int(request.data.get("reports_days", 730)),
            "legal_hold": bool(request.data.get("legal_hold", False)),
        }
        cache.set(f"ent_retention:{org.id}", policy, timeout=None)
        return Response({"organization_id": org.id, "retention": policy}, status=status.HTTP_200_OK)

    def post(self, request):
        from django.core.cache import cache

        org, err = self._get_org(request, request.data)
        if err:
            return err
        policy = cache.get(f"ent_retention:{org.id}") or {
            "transactions_days": 2555,
            "audit_days": 1825,
            "reports_days": 730,
            "legal_hold": False,
        }
        mode = (request.data.get("action") or "dry_run").strip().lower()
        if policy.get("legal_hold"):
            return Response({"error": "Retention purge blocked while legal_hold is active.", "retention": policy}, status=status.HTTP_409_CONFLICT)

        cutoff = timezone.now().date() - timedelta(days=int(policy.get("transactions_days", 2555)))
        expired_qs = Transaction.objects.filter(organization=org, transaction_date__lt=cutoff)
        count = expired_qs.count()
        if mode == "purge":
            expired_qs.delete()
        return Response({"organization_id": org.id, "mode": mode, "cutoff_date": str(cutoff), "affected_transactions": count}, status=status.HTTP_200_OK)

from decimal import Decimal, ROUND_HALF_UP
from django.utils import timezone
from transactions.models import Transaction
from .models import FinanceRecord

class FinanceAdvancedIntelligenceView(OrgFinanceView):
    def _q2(self, val):
        return Decimal(str(val or "0.00")).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)

    def get(self, request):
        org = self.get_org(request)
        require_feature(org, "advanced_intelligence", "Advanced financial intelligence requires the Business plan (₹9,999/month) or higher.")
        today = timezone.now().date()
        txs = list(Transaction.objects.filter(organization=org).select_related("category", "branch").order_by("transaction_date", "id"))
        recs = list(FinanceRecord.objects.filter(organization=org))
        monthly = {}
        for tx in txs:
            m_key = str(tx.transaction_date)[:7] if tx.transaction_date else "undated"
            slot = monthly.setdefault(m_key, {"revenue": Decimal("0.00"), "expense": Decimal("0.00")})
            amt = Decimal(str(tx.amount or "0.00"))
            if tx.transaction_type == "revenue": slot["revenue"] += amt
            elif tx.transaction_type == "expense": slot["expense"] += amt
        months = sorted([k for k in monthly if k != "undated"])[-3:]
        avg_rev = (sum(monthly[m]["revenue"] for m in months) / Decimal(len(months))) if months else Decimal("0.00")
        avg_exp = (sum(monthly[m]["expense"] for m in months) / Decimal(len(months))) if months else Decimal("0.00")
        net = avg_rev - avg_exp
        margin = ((net / avg_rev) * Decimal("100")) if avg_rev > 0 else Decimal("0.00")
        ar_open = ar_over = ap_open = ap_over = Decimal("0.00")
        sup_map = {}; dept_map = {}
        for r in recs:
            amt = Decimal(str(r.amount or "0.00")); paid = Decimal(str(r.paid_amount or "0.00"))
            out = max(amt - paid, Decimal("0.00")); over = bool(r.due_date and r.due_date < today and out > 0)
            d_slot = dept_map.setdefault((r.department or "General").strip() or "General", {"budget": Decimal("0.00"), "spend": Decimal("0.00")})
            if r.record_type == "receivable":
                ar_open += out
                if over: ar_over += out
            elif r.record_type == "payable":
                ap_open += out; d_slot["spend"] += amt
                if over: ap_over += out
                s_key = (r.name or "Unnamed Supplier").strip()
                sup_map[s_key] = sup_map.get(s_key, Decimal("0.00")) + out
            elif r.record_type == "budget": d_slot["budget"] += amt
            elif r.record_type == "payroll": d_slot["spend"] += amt
        for tx in txs:
            if tx.transaction_type == "expense":
                dept_obj = getattr(tx, "department", None); d_name = getattr(dept_obj, "name", None) or (dept_obj if isinstance(dept_obj, str) and dept_obj.strip() else None) or getattr(tx, "department_name", None) or "General"
                dept_map.setdefault(d_name, {"budget": Decimal("0.00"), "spend": Decimal("0.00")})["spend"] += Decimal(str(tx.amount or "0.00"))
        exp_vals = [Decimal(str(t.amount or "0.00")) for t in txs if t.transaction_type == "expense"]
        mean_exp = (sum(exp_vals) / Decimal(len(exp_vals))) if exp_vals else Decimal("0.00")
        anomalies = [{"id": t.id, "type": "high_expense_spike", "description": t.description or f"Expense #{t.id}", "amount": str(self._q2(t.amount)), "date": str(t.transaction_date or "")} for t in txs if t.transaction_type == "expense" and mean_exp > 0 and Decimal(str(t.amount or "0.00")) >= mean_exp * Decimal("2.5")]
        suppliers = [{"supplier": k, "outstanding": str(self._q2(v)), "share_pct": str(self._q2((v / ap_open * Decimal("100")) if ap_open > 0 else Decimal("0.00")))} for k, v in sorted(sup_map.items(), key=lambda x: x[1], reverse=True)[:5]]
        depts = [{"department": k, "budget": str(self._q2(v["budget"])), "spend": str(self._q2(v["spend"])), "variance": str(self._q2(v["spend"] - v["budget"]))} for k, v in sorted(dept_map.items(), key=lambda x: x[1]["spend"], reverse=True)]
        return Response({"organization_id": org.id, "currency": org.base_currency, "forecast": {"lookback_months": months, "projected_monthly_revenue": str(self._q2(avg_rev)), "projected_monthly_expense": str(self._q2(avg_exp)), "projected_monthly_net": str(self._q2(net))}, "payment_behaviour": {"ar_open": str(self._q2(ar_open)), "ar_overdue": str(self._q2(ar_over)), "ap_open": str(self._q2(ap_open)), "ap_overdue": str(self._q2(ap_over))}, "supplier_planning": suppliers, "profitability": {"estimated_gross_margin_pct": str(self._q2(margin)), "net_margin_status": "positive" if net >= 0 else "deficit"}, "department_performance": depts, "anomalies": anomalies[:15]}, status=status.HTTP_200_OK)
