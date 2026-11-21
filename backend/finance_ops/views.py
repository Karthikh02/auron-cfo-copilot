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
