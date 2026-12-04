
from datetime import timedelta

from django.utils import timezone

from .models import AIQuota
from organizations.subscriptions import (
    get_or_create_org_subscription,
    get_plan_config,
    activate_org_subscription,
)


FREE_QUESTION_LIMIT = 10
FREE_QUESTION_COOLDOWN = timedelta(hours=4)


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


# Get or create organisation-specific AI quota synced with OrganizationSubscription.
def get_or_create_quota(user, organisation):

    org_sub = get_or_create_org_subscription(organisation)
    cfg = get_plan_config(org_sub.plan)

    quota, _ = AIQuota.objects.get_or_create(
        user=user,
        organisation=organisation,
        defaults={
            "plan": org_sub.plan,
            "questions_used": org_sub.ai_questions_used,
            "question_limit": cfg["ai_question_limit"],
            "subscription_expiry": org_sub.expires_at,
        },
    )

    now = timezone.now()

    # Sync quota with the organisation's active subscription plan.
    changed_fields = []
    if quota.plan != org_sub.plan:
        quota.plan = org_sub.plan
        changed_fields.append("plan")
    if quota.question_limit != cfg["ai_question_limit"]:
        quota.question_limit = cfg["ai_question_limit"]
        changed_fields.append("question_limit")
    if quota.questions_used != org_sub.ai_questions_used:
        quota.questions_used = org_sub.ai_questions_used
        changed_fields.append("questions_used")
    if quota.subscription_expiry != org_sub.expires_at:
        quota.subscription_expiry = org_sub.expires_at
        changed_fields.append("subscription_expiry")

    # Reset exhausted free quotas after their cooldown expires.
    if quota.plan == "free" and quota.question_limit > 0:
        if quota.free_reset_at and now >= quota.free_reset_at:
            quota.questions_used = 0
            org_sub.ai_questions_used = 0
            org_sub.save(update_fields=["ai_questions_used"])
            quota.free_reset_at = None
            changed_fields.extend(["questions_used", "free_reset_at"])
        elif quota.questions_used >= quota.question_limit and not quota.free_reset_at:
            quota.free_reset_at = now + FREE_QUESTION_COOLDOWN
            changed_fields.append("free_reset_at")

    if changed_fields:
        quota.save(update_fields=list(dict.fromkeys(changed_fields)))

    return quota


# Check whether the user can ask another AI question.
def can_ask_question(quota):

    if quota.plan in ["pro", "business"]:
        return True

    return quota.questions_used < quota.question_limit


# Record AI question usage.
def record_question_usage(quota):

    org_sub = get_or_create_org_subscription(quota.organisation)
    org_sub.ai_questions_used += 1
    org_sub.save(update_fields=["ai_questions_used"])

    quota.questions_used = org_sub.ai_questions_used
    update_fields = ["questions_used"]

    if (
        quota.plan == "free"
        and quota.question_limit > 0
        and quota.questions_used >= quota.question_limit
    ):
        quota.free_reset_at = timezone.now() + FREE_QUESTION_COOLDOWN
        update_fields.append("free_reset_at")

    quota.save(
        update_fields=update_fields
    )


# Activate the selected paid subscription.
def activate_paid_plan(quota, plan, payment_id):

    if plan not in PAID_PLANS:
        raise ValueError("Invalid subscription plan.")

    org_sub = activate_org_subscription(quota.organisation, plan, payment_id)
    plan_details = PAID_PLANS[plan]

    quota.plan = org_sub.plan
    quota.questions_used = 0
    quota.question_limit = plan_details["question_limit"]
    quota.free_reset_at = None
    quota.subscription_expiry = org_sub.expires_at
    quota.razorpay_payment_id = payment_id

    quota.save(
        update_fields=[
            "plan",
            "questions_used",
            "question_limit",
            "free_reset_at",
            "subscription_expiry",
            "razorpay_payment_id",
        ]
    )



# Activate the Pro subscription after successful Razorpay payment.
def activate_pro_plan(quota, payment_id, days=30):

    org_sub = activate_org_subscription(quota.organisation, "growth", payment_id)
    quota.plan = org_sub.plan
    quota.questions_used = 0
    quota.question_limit = get_plan_config(org_sub.plan)["ai_question_limit"]
    quota.free_reset_at = None
    quota.subscription_expiry = org_sub.expires_at
    quota.razorpay_payment_id = payment_id

    quota.save(
        update_fields=[
            "plan",
            "questions_used",
            "question_limit",
            "free_reset_at",
            "subscription_expiry",
            "razorpay_payment_id",
        ]
    )