from datetime import timedelta
from django.utils import timezone
from .models import AIQuota

FREE_QUESTION_LIMIT = 10

def get_or_create_quota(user, organisation):
    quota, _ = AIQuota.objects.get_or_create(
        user=user,
        organisation=organisation,
        defaults={'plan': 'free', 'questions_used': 0, 'question_limit': FREE_QUESTION_LIMIT},
    )
    if quota.plan == 'pro' and quota.subscription_expiry and timezone.now() > quota.subscription_expiry:
        quota.plan = 'free'
        quota.question_limit = FREE_QUESTION_LIMIT
        quota.save(update_fields=['plan', 'question_limit'])
    return quota

def can_ask_question(quota):
    if quota.plan == 'pro':
        return True
    return quota.questions_used < quota.question_limit

def record_question_usage(quota):
    quota.questions_used += 1
    quota.save(update_fields=['questions_used'])

def activate_pro_plan(quota, payment_id, days=30):
    quota.plan = 'pro'
    quota.question_limit = 999999
    quota.subscription_expiry = timezone.now() + timedelta(days=days)
    quota.razorpay_payment_id = payment_id
    quota.save(update_fields=['plan', 'question_limit', 'subscription_expiry', 'razorpay_payment_id'])
