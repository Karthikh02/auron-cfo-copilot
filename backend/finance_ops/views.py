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

class OrgFinanceView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    def get_org(self, request, data=None):
        data = data or {}
        org_id = request.headers.get('X-Organisation-ID') or request.query_params.get('organization_id') or data.get('organization') or data.get('organization_id')
        if not org_id:
            raise ValidationError({'organization_id':'Pass the active organisation ID.'})
        try: org = Organization.objects.get(pk=org_id, approval_status='approved')
        except (Organization.DoesNotExist, ValueError): raise PermissionDenied('Organisation is unavailable or not approved.')
        if not request.user.is_superuser and not OrganisationMembership.objects.filter(user=request.user, organization=org, status='active').exists():
            raise PermissionDenied('You do not have active access to this organisation.')
        return org

class FinanceRecordListCreate(OrgFinanceView):
    def get(self, request):
        org=self.get_org(request); qs=FinanceRecord.objects.filter(organization=org)
        kind=request.query_params.get('type')
        if kind:
            if kind not in dict(FinanceRecord.TYPES): raise ValidationError({'type':'Invalid record type.'})
            qs=qs.filter(record_type=kind)
        period=request.query_params.get('period')
        if period: qs=qs.filter(period=period)
        search=request.query_params.get('search')
        if search: qs=qs.filter(name__icontains=search) | qs.filter(reference__icontains=search)
        return Response(FinanceRecordSerializer(qs, many=True).data)
    def post(self, request):
        org=self.get_org(request, request.data); payload=request.data.copy(); payload['organization']=org.id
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
        org=self.get_org(request); today=timezone.localdate(); alerts=[]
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
        qs=FinanceRecord.objects.filter(organization=org)
        if kind not in [key for key, _ in FinanceRecord.TYPES] + ['all']:
            raise ValidationError({'type':'Invalid report type.'})
        if kind in dict(FinanceRecord.TYPES): qs=qs.filter(record_type=kind)
        period=request.query_params.get('period')
        if period: qs=qs.filter(period=period)
        response=HttpResponse(content_type='text/csv'); response['Content-Disposition']=f'attachment; filename="auron-{kind}-report.csv"'
        writer=csv.writer(response); writer.writerow(['Type','Name','Reference','Date','Due date','Period','Department','Amount','Paid amount','Outstanding','Status'])
        for r in qs.iterator(): writer.writerow([r.record_type,r.name,r.reference,r.document_date,r.due_date,r.period,r.department,r.amount,r.paid_amount,r.outstanding,r.status])
        return response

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
