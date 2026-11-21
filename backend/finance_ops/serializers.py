from rest_framework import serializers
from .models import FinanceRecord
from django.db.models import Sum
from transactions.models import Transaction

class FinanceRecordSerializer(serializers.ModelSerializer):
    outstanding = serializers.DecimalField(max_digits=15, decimal_places=2, read_only=True)
    actual = serializers.SerializerMethodField()
    class Meta:
        model = FinanceRecord
        fields = ['id','organization','branch','record_type','name','reference','document_date','due_date','period','department','category','amount','paid_amount','outstanding','actual','headcount','status','notes','created_at','updated_at']
        read_only_fields = ['id','created_at','updated_at']
    def get_actual(self, obj):
        if obj.record_type != 'budget' or not obj.period:
            return None
        try:
            year, month = map(int, obj.period.split('-'))
        except (ValueError, AttributeError):
            return None
        if not obj.category and not obj.department:
            return None
        qs = Transaction.objects.filter(organization=obj.organization, transaction_type='expense', transaction_date__year=year, transaction_date__month=month)
        if obj.category:
            qs = qs.filter(category__name__iexact=obj.category)
        if obj.department:
            qs = qs.filter(branch__department__name__iexact=obj.department)
        return qs.aggregate(value=Sum('amount'))['value'] or 0

    def validate(self, attrs):
        amount = attrs.get('amount', getattr(self.instance,'amount',0))
        paid = attrs.get('paid_amount', getattr(self.instance,'paid_amount',0))
        if amount < 0 or paid < 0 or paid > amount:
            raise serializers.ValidationError('Amounts must be non-negative and paid amount cannot exceed total amount.')
        period = attrs.get('period', getattr(self.instance, 'period', ''))
        if period and (len(period) != 7 or period[4:5] != '-' or not period[:4].isdigit() or not period[5:].isdigit() or not 1 <= int(period[5:]) <= 12):
            raise serializers.ValidationError({'period': 'Use YYYY-MM format.'})
        org = attrs.get('organization', getattr(self.instance,'organization',None))
        branch = attrs.get('branch', getattr(self.instance,'branch',None))
        if branch and org and branch.organization_id != org.id:
            raise serializers.ValidationError({'branch':'Branch must belong to the selected organisation.'})
        return attrs
