
from datetime import timedelta

from django.utils import timezone

from .models import AIQuota


FREE_QUESTION_LIMIT = 10


# Monthly subscription plans.
# Amounts are stored in paise.
PAID_PLANS = {
    "starter": {
        "name": "Starter",
        "amount": 149900,
        "question_limit": 100,
        "days": 30,
    },
    "growth": {
        "name": "Growth",
        "amount": 399900,
        "question_limit": 500,
        "days": 30,
    },
    "business": {
        "name": "Business",
        "amount": 999900,
        "question_limit": 999999,
        "days": 30,
    },
}


# Get or create organisation-specific AI quota.
def get_or_create_quota(user, organisation):

    quota, _ = AIQuota.objects.get_or_create(
        user=user,
        organisation=organisation,
        defaults={
            "plan": "free",
            "questions_used": 0,
            "question_limit": FREE_QUESTION_LIMIT,
        },
    )

    # Check subscription expiry.
    if (
        quota.plan in PAID_PLANS or quota.plan == "pro"
    ) and quota.subscription_expiry and timezone.now() >= quota.subscription_expiry:

        quota.plan = "free"
        quota.questions_used = 0
        quota.question_limit = FREE_QUESTION_LIMIT
        quota.subscription_expiry = None

        quota.save(
            update_fields=[
                "plan",
                "questions_used",
                "question_limit",
                "subscription_expiry",
            ]
        )

    return quota


# Check whether the user can ask another AI question.
def can_ask_question(quota):

    if quota.plan in ["pro", "business"]:
        return True

    return quota.questions_used < quota.question_limit


# Record AI question usage.
def record_question_usage(quota):

    quota.questions_used += 1

    quota.save(
        update_fields=["questions_used"]
    )


# Activate the selected paid subscription.
def activate_paid_plan(quota, plan, payment_id):

    if plan not in PAID_PLANS:
        raise ValueError("Invalid subscription plan.")

    plan_details = PAID_PLANS[plan]

    quota.plan = plan
    quota.questions_used = 0
    quota.question_limit = plan_details["question_limit"]

    quota.subscription_expiry = (
        timezone.now() + timedelta(days=plan_details["days"])
    )

    quota.razorpay_payment_id = payment_id

    quota.save(
        update_fields=[
            "plan",
            "questions_used",
            "question_limit",
            "subscription_expiry",
            "razorpay_payment_id",
        ]
    )



# Activate the Pro subscription after successful Razorpay payment.
def activate_pro_plan(quota, payment_id, days=30):

    quota.plan = "pro"
    quota.question_limit = 999999
    quota.subscription_expiry = timezone.now() + timedelta(days=days)
    quota.razorpay_payment_id = payment_id

    quota.save(
        update_fields=[
            "plan",
            "question_limit",
            "subscription_expiry",
            "razorpay_payment_id",
        ]
    )