from datetime import timedelta
from django.utils import timezone
from rest_framework.exceptions import APIException


class SubscriptionLimitError(APIException):
    """Raised when an organisation exceeds its subscription plan limit or accesses a gated feature."""

    status_code = 403
    default_detail = "Your current subscription plan does not include this feature."
    default_code = "subscription_limit_reached"

    def __init__(self, detail, *, current_plan="starter", required_plan="growth", feature=None, limit_type=None, used=None, limit=None):
        payload = {
            "error": detail,
            "detail": detail,
            "upgrade_required": True,
            "current_plan": current_plan,
            "required_plan": required_plan,
        }
        if feature:
            payload["feature"] = feature
        if limit_type:
            payload["limit_type"] = limit_type
        if used is not None:
            payload["used"] = used
        if limit is not None:
            payload["limit"] = limit
        super().__init__(detail=payload)


PLAN_ORDER = ["free", "demo", "starter", "growth", "business", "enterprise"]

SUBSCRIPTION_PLANS = {
    "free": {
        "key": "free",
        "name": "Free / Expired",
        "monthly_price_inr": 0,
        "amount_paise": 0,
        "days": 30,
        "max_users": 1,
        "max_imports_per_month": 2,
        "max_branches": 1,
        "max_departments": 1,
        "ai_question_limit": 10,
        "max_forecast_days": 7,
        "export_formats": ["csv"],
        "owner_excluded_from_user_limit": False,
        "features": {
            "basic_dashboard": True,
            "csv_imports": True,
            "revenue_expense_summary": True,
            "basic_forecast": True,
            "ai_assistant": True,
            "ar_ap_analysis": False,
            "forecast_60_90": False,
            "budget_vs_actual": False,
            "simulator": False,
            "alerts": False,
            "pdf_excel_export": False,
            "multi_dept_branch": False,
            "advanced_simulator": False,
            "cash_runway": False,
            "custom_categories": False,
            "extended_history": False,
            "advanced_exports": False,
            "audit_logs": False,
            "advanced_intelligence": False,
            "enterprise_features": False,
        },
        "highlights": [
            "1 user, 2 imports/month",
            "Basic dashboard & 7-day forecast",
            "10 AI questions (4h cooldown)",
        ],
    },
    "starter": {
        "key": "starter",
        "name": "Starter",
        "monthly_price_inr": 1499,
        "amount_paise": 149900,
        "days": 30,
        "max_users": 7,
        "max_imports_per_month": 10,
        "max_branches": 3,
        "max_departments": 4,
        "ai_question_limit": 100,
        "max_forecast_days": 30,
        "export_formats": ["csv"],
        "owner_excluded_from_user_limit": True,
        "features": {
            "basic_dashboard": True,
            "csv_imports": True,
            "revenue_expense_summary": True,
            "basic_forecast": True,
            "ai_assistant": True,
            "ar_ap_analysis": False,
            "forecast_60_90": False,
            "budget_vs_actual": False,
            "simulator": False,
            "alerts": False,
            "pdf_excel_export": False,
            "multi_dept_branch": False,
            "advanced_simulator": False,
            "cash_runway": False,
            "custom_categories": False,
            "extended_history": False,
            "advanced_exports": False,
            "audit_logs": False,
            "advanced_intelligence": False,
            "enterprise_features": False,
        },
        "highlights": [
            "Up to 7 additional team members (owner excluded) & 10 imports/month",
            "Up to 3 branches & 4 departments",
            "Basic financial dashboard & revenue/expense summaries",
            "7-day & 30-day cash-flow forecasts",
            "CSV report exports & 100 AI CFO questions/month",
        ],
    },
    "growth": {
        "key": "growth",
        "name": "Growth",
        "monthly_price_inr": 3999,
        "amount_paise": 399900,
        "days": 30,
        "max_users": 10,
        "max_imports_per_month": 50,
        "max_branches": 3,
        "max_departments": 10,
        "ai_question_limit": 500,
        "max_forecast_days": 90,
        "export_formats": ["csv", "xlsx", "pdf"],
        "features": {
            "basic_dashboard": True,
            "csv_imports": True,
            "revenue_expense_summary": True,
            "basic_forecast": True,
            "ai_assistant": True,
            "ar_ap_analysis": True,
            "forecast_60_90": True,
            "budget_vs_actual": True,
            "simulator": True,
            "alerts": True,
            "pdf_excel_export": True,
            "multi_dept_branch": False,
            "advanced_simulator": False,
            "cash_runway": False,
            "custom_categories": False,
            "extended_history": False,
            "advanced_exports": False,
            "audit_logs": False,
            "advanced_intelligence": False,
            "enterprise_features": False,
        },
        "highlights": [
            "Up to 10 users & 50 CSV/Excel imports/month",
            "Up to 3 branches & 10 departments",
            "AR/AP intelligence & ageing analysis",
            "7 / 30 / 60 / 90-day cash-flow forecasts",
            "Budget vs Actual & What-if Simulator",
            "Financial Alerts, PDF & Excel exports, 500 AI questions/month",
        ],
    },
    "business": {
        "key": "business",
        "name": "Business",
        "monthly_price_inr": 9999,
        "amount_paise": 999900,
        "days": 30,
        "max_users": 50,
        "max_imports_per_month": 500,
        "max_branches": 25,
        "max_departments": 50,
        "ai_question_limit": 999999,
        "max_forecast_days": 365,
        "export_formats": ["csv", "xlsx", "pdf"],
        "features": {
            "basic_dashboard": True,
            "csv_imports": True,
            "revenue_expense_summary": True,
            "basic_forecast": True,
            "ai_assistant": True,
            "ar_ap_analysis": True,
            "forecast_60_90": True,
            "budget_vs_actual": True,
            "simulator": True,
            "alerts": True,
            "pdf_excel_export": True,
            "multi_dept_branch": True,
            "advanced_simulator": True,
            "cash_runway": True,
            "custom_categories": True,
            "extended_history": True,
            "advanced_exports": True,
            "audit_logs": True,
            "advanced_intelligence": True,
            "enterprise_features": False,
        },
        "highlights": [
            "Up to 50 users & 500 imports/month",
            "Multi-branch (25) & multi-department (50) operations",
            "Unlimited AI CFO Assistant questions",
            "Advanced What-if scenarios & Cash Runway health",
            "Custom categories, Audit Logs & Advanced Intelligence",
        ],
    },
    "enterprise": {
        "key": "enterprise",
        "name": "Enterprise",
        "monthly_price_inr": None,
        "amount_paise": None,
        "days": 365,
        "max_users": 999999,
        "max_imports_per_month": 999999,
        "max_branches": 999999,
        "max_departments": 999999,
        "ai_question_limit": 999999,
        "max_forecast_days": 365,
        "export_formats": ["csv", "xlsx", "pdf"],
        "features": {
            "basic_dashboard": True,
            "csv_imports": True,
            "revenue_expense_summary": True,
            "basic_forecast": True,
            "ai_assistant": True,
            "ar_ap_analysis": True,
            "forecast_60_90": True,
            "budget_vs_actual": True,
            "simulator": True,
            "alerts": True,
            "pdf_excel_export": True,
            "multi_dept_branch": True,
            "advanced_simulator": True,
            "cash_runway": True,
            "custom_categories": True,
            "extended_history": True,
            "advanced_exports": True,
            "audit_logs": True,
            "advanced_intelligence": True,
            "enterprise_features": True,
        },
        "highlights": [
            "Custom unlimited users, imports, branches & AI",
            "Direct bank/accounting integrations & webhooks",
            "Multi-entity consolidation & custom models",
            "SSO, configurable retention & dedicated support",
        ],
    },
}

SUBSCRIPTION_PLANS["demo"] = {
    "key": "demo",
    "name": "7-Day Demo",
    "monthly_price_inr": 0,
    "amount_paise": 0,
    "days": 7,
    "max_users": 3,
    "max_imports_per_month": 10,
    "max_branches": 1,
    "max_departments": 3,
    "ai_question_limit": 100,
    "max_forecast_days": 30,
    "export_formats": ["csv"],
    "owner_excluded_from_user_limit": False,
    "features": SUBSCRIPTION_PLANS["starter"]["features"],
    "highlights": [
        "Up to 3 users, including the owner, & 10 imports/month",
        "1 branch & up to 3 departments",
        "7-day & 30-day cash-flow forecasts",
        "CSV exports & 100 AI questions/month",
        "7 days of demo access",
    ],
}

FEATURE_REQUIRED_PLAN = {
    "ar_ap_analysis": "growth",
    "forecast_60_90": "growth",
    "budget_vs_actual": "growth",
    "simulator": "growth",
    "alerts": "growth",
    "pdf_excel_export": "growth",
    "multi_dept_branch": "business",
    "advanced_simulator": "business",
    "cash_runway": "business",
    "custom_categories": "business",
    "extended_history": "business",
    "advanced_exports": "business",
    "audit_logs": "business",
    "advanced_intelligence": "business",
    "enterprise_features": "enterprise",
}

RESOURCE_LIMIT_KEYS = {
    "users": "max_users",
    "imports": "max_imports_per_month",
    "branches": "max_branches",
    "departments": "max_departments",
}


def get_plan_config(plan_key):
    key = (plan_key or "starter").lower().strip()
    if key == "pro":
        key = "growth"
    return SUBSCRIPTION_PLANS.get(key, SUBSCRIPTION_PLANS["starter"])


def get_next_plan_for_limit(current_plan, limit_type):
    limit_key = RESOURCE_LIMIT_KEYS[limit_type]
    current_limit = get_plan_config(current_plan)[limit_key]

    for candidate in ("starter", "growth", "business", "enterprise"):
        if SUBSCRIPTION_PLANS[candidate][limit_key] > current_limit:
            return candidate

    return "enterprise"


def get_or_create_org_subscription(organization):
    from organizations.models import OrganizationSubscription

    default_plan = "starter"
    default_expiry = timezone.now() + timedelta(days=30)
    default_payment_id = ""

    # Check if the organisation was created from a paid SubscriptionPurchase
    try:
        from ai_assistant.models import SubscriptionPurchase

        purchase = (
            SubscriptionPurchase.objects.filter(
                organization=organization,
                status__in=["registered", "approved", "paid"],
            )
            .order_by("-created_at")
            .first()
        )
        if purchase and purchase.plan in SUBSCRIPTION_PLANS:
            default_plan = purchase.plan
            default_payment_id = purchase.razorpay_payment_id or ""
    except Exception:
        pass

    sub, _ = OrganizationSubscription.objects.get_or_create(
        organization=organization,
        defaults={
            "plan": default_plan,
            "status": "active",
            "expires_at": default_expiry,
            "razorpay_payment_id": default_payment_id,
        },
    )

    now = timezone.now()
    is_demo_workspace = False
    if not sub.razorpay_payment_id:
        from organizations.models import DemoAccountSetup

        is_demo_workspace = DemoAccountSetup.objects.filter(
            organization=organization,
        ).exists()

    if (
        sub.plan != "free"
        and sub.expires_at is not None
        and now >= sub.expires_at
    ):
        sub.plan = "free"
        sub.status = "expired"
        sub.ai_questions_used = 0
        sub.ai_usage_reset_at = None
        sub.save(update_fields=["plan", "status", "ai_questions_used", "ai_usage_reset_at"])

    if is_demo_workspace and sub.status == "active" and sub.expires_at:
        if now >= sub.expires_at:
            sub.plan = "free"
            sub.status = "expired"
            sub.ai_questions_used = 0
            sub.ai_usage_reset_at = None
            sub.save(
                update_fields=[
                    "plan",
                    "status",
                    "ai_questions_used",
                    "ai_usage_reset_at",
                ]
            )
        elif sub.plan != "demo":
            sub.plan = "demo"
            sub.save(update_fields=["plan"])

    # Monthly AI usage reset for paid plans
    if sub.plan in ("starter", "growth", "business") and sub.ai_usage_reset_at is None:
        sub.ai_usage_reset_at = now + timedelta(days=30)
        sub.save(update_fields=["ai_usage_reset_at"])
    elif sub.ai_usage_reset_at and now >= sub.ai_usage_reset_at:
        sub.ai_questions_used = 0
        if sub.plan == "free":
            sub.ai_usage_reset_at = None
        else:
            sub.ai_usage_reset_at = now + timedelta(days=30)
        sub.save(update_fields=["ai_questions_used", "ai_usage_reset_at"])

    return sub


def activate_org_subscription(organization, plan_key, payment_id=""):
    sub = get_or_create_org_subscription(organization)
    cfg = get_plan_config(plan_key)
    now = timezone.now()

    sub.plan = cfg["key"]
    sub.status = "active"
    sub.ai_questions_used = 0
    sub.ai_usage_reset_at = now + timedelta(days=cfg["days"])
    sub.expires_at = now + timedelta(days=cfg["days"])
    if payment_id:
        sub.razorpay_payment_id = payment_id
    sub.save(
        update_fields=[
            "plan",
            "status",
            "ai_questions_used",
            "ai_usage_reset_at",
            "expires_at",
            "razorpay_payment_id",
        ]
    )
    return sub


def get_org_usage(organization, *, exclude_owner=False):
    from accounts.models import OrganisationMembership, OrganizationInvitation
    from imports.models import FinancialImport
    from organizations.models import Branch, Department

    now = timezone.now()
    month_start = now.replace(day=1, hour=0, minute=0, second=0, microsecond=0)

    active_memberships = OrganisationMembership.objects.filter(
        organization=organization, status="active"
    )
    pending_invitations = OrganizationInvitation.objects.filter(
        organization=organization, status="pending"
    )
    owner_id = getattr(organization, "primary_administrator_id", None)
    if exclude_owner and owner_id:
        active_memberships = active_memberships.exclude(
            user_id=owner_id,
        )
        owner_email = organization.primary_administrator.email
        if owner_email:
            pending_invitations = pending_invitations.exclude(
                email__iexact=owner_email,
            )

    active_users = active_memberships.count()
    pending_invites = pending_invitations.count()
    monthly_imports = FinancialImport.objects.filter(
        organization=organization, created_at__gte=month_start
    ).count()
    branches = Branch.objects.filter(organization=organization, is_active=True).count()
    departments = Department.objects.filter(organization=organization, is_active=True).count()

    return {
        "users": active_users + pending_invites,
        "active_users": active_users,
        "pending_invites": pending_invites,
        "monthly_imports": monthly_imports,
        "branches": branches,
        "departments": departments,
    }


def get_subscription_summary(organization):
    sub = get_or_create_org_subscription(organization)
    cfg = get_plan_config(sub.plan)
    usage = get_org_usage(
        organization,
        exclude_owner=cfg.get("owner_excluded_from_user_limit", False),
    )
    usage["ai_questions"] = sub.ai_questions_used
    from organizations.models import DemoAccountSetup

    is_demo = (
        not sub.razorpay_payment_id
        and DemoAccountSetup.objects.filter(organization=organization).exists()
    )

    expires_at = sub.expires_at
    if is_demo:
        seven_day_expiry = sub.started_at + timedelta(days=7)
        expires_at = min(expires_at, seven_day_expiry) if expires_at else seven_day_expiry

    days_remaining = None
    if expires_at:
        delta = expires_at - timezone.now()
        days_remaining = max(0, delta.days)

    return {
        "organization_id": organization.id,
        "organization_name": organization.name,
        "plan": sub.plan,
        "plan_name": cfg["name"],
        "is_demo": is_demo,
        "status": sub.status,
        "monthly_price_inr": cfg["monthly_price_inr"],
        "expires_at": expires_at.isoformat() if expires_at else None,
        "days_remaining": days_remaining,
        "limits": {
            "max_users": cfg["max_users"],
            "owner_excluded_from_user_limit": cfg.get(
                "owner_excluded_from_user_limit",
                False,
            ),
            "max_imports_per_month": cfg["max_imports_per_month"],
            "max_branches": cfg["max_branches"],
            "max_departments": cfg["max_departments"],
            "ai_question_limit": cfg["ai_question_limit"],
            "max_forecast_days": cfg["max_forecast_days"],
            "export_formats": cfg["export_formats"],
        },
        "usage": usage,
        "features": cfg["features"],
        "available_plans": [
            {
                "key": p["key"],
                "name": p["name"],
                "monthly_price_inr": p["monthly_price_inr"],
                "amount_paise": p["amount_paise"],
                "limits": {
                    "max_users": p["max_users"],
                    "owner_excluded_from_user_limit": p.get(
                        "owner_excluded_from_user_limit",
                        False,
                    ),
                    "max_imports_per_month": p["max_imports_per_month"],
                    "max_branches": p["max_branches"],
                    "max_departments": p["max_departments"],
                    "ai_question_limit": p["ai_question_limit"],
                    "max_forecast_days": p["max_forecast_days"],
                    "export_formats": p["export_formats"],
                },
                "highlights": p["highlights"],
            }
            for p in SUBSCRIPTION_PLANS.values()
            if p["key"] not in ("free", "demo")
        ],
    }


def require_feature(organization, feature_key, message=None):
    sub = get_or_create_org_subscription(organization)
    cfg = get_plan_config(sub.plan)
    if not cfg["features"].get(feature_key, False):
        req_plan = FEATURE_REQUIRED_PLAN.get(feature_key, "growth")
        req_name = get_plan_config(req_plan)["name"]
        raise SubscriptionLimitError(
            message or f"This feature requires the {req_name} plan or higher.",
            current_plan=sub.plan,
            required_plan=req_plan,
            feature=feature_key,
        )
    return sub, cfg


def check_resource_limit(organization, limit_type, next_count=None):
    sub = get_or_create_org_subscription(organization)
    cfg = get_plan_config(sub.plan)
    usage = get_org_usage(
        organization,
        exclude_owner=(
            limit_type == "users"
            and cfg.get("owner_excluded_from_user_limit", False)
        ),
    )

    if limit_type not in RESOURCE_LIMIT_KEYS:
        return sub, cfg

    cfg_key = RESOURCE_LIMIT_KEYS[limit_type]
    label = {
        "users": "user invitations",
        "imports": "monthly data imports",
        "branches": "branches",
        "departments": "departments",
    }[limit_type]
    usage_key = {
        "users": "users",
        "imports": "monthly_imports",
        "branches": "branches",
        "departments": "departments",
    }[limit_type]
    current_used = usage[usage_key]
    max_allowed = cfg[cfg_key]
    used_value = next_count if next_count is not None else current_used

    if used_value >= max_allowed:
        next_plan = get_next_plan_for_limit(sub.plan, limit_type)
        next_name = get_plan_config(next_plan)["name"]
        raise SubscriptionLimitError(
            f"{cfg['name']} plan limit reached: {current_used}/{max_allowed} {label}. Upgrade to {next_name} for higher limits.",
            current_plan=sub.plan,
            required_plan=next_plan,
            limit_type=limit_type,
            used=current_used,
            limit=max_allowed,
        )
    return sub, cfg
