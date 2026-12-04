from decimal import Decimal, InvalidOperation
from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.core.paginator import Paginator
from django.db import models
from django.db.models import Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import (
    OrganisationMembership,
    OrganizationInvitation,
    Role,
)
from accounts.permissions import IsPlatformSuperAdmin
from ai_assistant.models import (
    AIConversation,
    AIMessage,
    AIQuota,
    AISourceReference,
    SubscriptionPurchase,
)
from finance_ops.models import (
    EnterpriseAuditLog,
    EnterpriseCustomModel,
    EnterpriseIntegrationWebhook,
    EnterpriseRetentionPolicy,
    EnterpriseSsoConfig,
    FinanceRecord,
)
from imports.models import FinancialImport
from organizations.models import (
    Branch,
    DemoAccountSetup,
    DemoRequest,
    Department,
    FinancialAccount,
    OrganizationFinancialSettings,
    OpeningBalance,
    Organization,
    OrganizationSubscription,
    TransactionCategory,
)
from transactions.models import Transaction, TransactionCategoryHistory

User = get_user_model()


def _build_registry():
    return {
        "organizations.organization": {
            "app": "Organizations & Billing",
            "label": "Organizations",
            "model": Organization,
            "list_display": ["id", "name", "business_type", "industry", "country", "base_currency", "approval_status", "created_at"],
            "search_fields": ["name", "business_type", "industry", "country", "finance_contact"],
            "editable_fields": ["name", "business_type", "industry", "country", "base_currency", "timezone", "employee_count", "finance_contact", "rejection_reason"],
            "status_field": "approval_status",
            "approval_enabled": True,
            "allow_create": False,
        },
        "organizations.demorequest": {
            "app": "Organizations & Billing",
            "label": "Demo Requests",
            "model": DemoRequest,
            "list_display": ["id", "full_name", "business_email", "company_name", "phone_number", "business_type", "team_size", "primary_focus", "status", "account_setup_status", "created_at"],
            "search_fields": ["full_name", "business_email", "company_name", "phone_number", "primary_focus"],
            "editable_fields": ["full_name", "business_email", "company_name", "phone_number", "business_type", "team_size", "primary_focus", "notes", "rejection_reason"],
            "status_field": "status",
            "approval_enabled": True,
            "allow_create": True,
        },
        "organizations.demoaccountsetup": {
            "app": "Organizations & Billing",
            "label": "Demo Workspaces",
            "model": DemoAccountSetup,
            "list_display": ["id", "organization", "login_email", "access_status", "requires_password_setup", "expires_at", "completed_at"],
            "search_fields": ["organization__name", "user__email", "user__username"],
            "editable_fields": [],
            "allow_create": False,
        },
        "organizations.organizationsubscription": {
            "app": "Organizations & Billing",
            "label": "Subscriptions",
            "model": OrganizationSubscription,
            "list_display": ["id", "organization", "plan", "status", "ai_questions_used", "expires_at", "razorpay_payment_id"],
            "search_fields": ["organization__name", "plan", "status", "razorpay_payment_id"],
            "editable_fields": ["organization", "plan", "status", "ai_questions_used", "expires_at", "razorpay_payment_id"],
            "status_field": "status",
            "approval_enabled": False,
            "allow_create": True,
        },
        "organizations.branch": {
            "app": "Organizations & Billing",
            "label": "Branches",
            "model": Branch,
            "list_display": ["id", "organization", "branch_name", "city", "state", "country", "is_active"],
            "search_fields": ["branch_name", "city", "state", "country", "organization__name"],
            "editable_fields": ["organization", "branch_name", "address", "city", "state", "country", "is_active"],
            "allow_create": True,
        },
        "organizations.department": {
            "app": "Organizations & Billing",
            "label": "Departments",
            "model": Department,
            "list_display": ["id", "organization", "name", "description", "is_active"],
            "search_fields": ["name", "description", "organization__name"],
            "editable_fields": ["organization", "name", "description", "is_active"],
            "allow_create": True,
        },
        "organizations.financialaccount": {
            "app": "Organizations & Billing",
            "label": "Financial Accounts",
            "model": FinancialAccount,
            "list_display": ["id", "organization", "account_name", "account_type", "currency", "is_active"],
            "search_fields": ["account_name", "account_type", "organization__name"],
            "editable_fields": ["organization", "account_name", "account_type", "currency", "is_active"],
            "allow_create": True,
        },
        "organizations.organizationfinancialsettings": {
            "app": "Organizations & Billing",
            "label": "Financial Settings",
            "model": OrganizationFinancialSettings,
            "list_display": ["id", "organization", "payroll_frequency", "customer_payment_terms", "supplier_payment_terms", "budget_period", "report_frequency", "report_format"],
            "search_fields": ["organization__name"],
            "editable_fields": ["payroll_frequency", "customer_payment_terms", "supplier_payment_terms", "budget_period", "report_frequency", "report_format"],
            "allow_create": False,
        },
        "organizations.openingbalance": {
            "app": "Organizations & Billing",
            "label": "Opening Balances",
            "model": OpeningBalance,
            "list_display": ["id", "financial_account", "opening_amount", "currency", "opening_date"],
            "search_fields": ["financial_account__organization__name", "financial_account__account_name"],
            "editable_fields": ["financial_account", "opening_amount", "currency", "opening_date"],
            "allow_create": False,
        },
        "organizations.transactioncategory": {
            "app": "Organizations & Billing",
            "label": "Transaction Categories",
            "model": TransactionCategory,
            "list_display": ["id", "organization", "name", "category_type", "is_active"],
            "search_fields": ["name", "category_type", "organization__name"],
            "editable_fields": ["organization", "name", "category_type", "description", "is_active"],
            "allow_create": True,
        },
        "accounts.user": {
            "app": "Accounts & Access",
            "label": "Users",
            "model": User,
            "list_display": ["id", "username", "email", "organization_roles", "first_name", "last_name", "is_active", "is_staff", "is_superuser", "date_joined"],
            "search_fields": ["username", "email", "first_name", "last_name", "organisation_memberships__organization__name", "organisation_memberships__role__name"],
            "editable_fields": ["username", "email", "first_name", "last_name", "is_active", "is_staff", "is_superuser"],
            "allow_create": False,
        },
        "accounts.role": {
            "app": "Accounts & Access",
            "label": "Roles",
            "model": Role,
            "list_display": ["id", "name", "code", "organization", "description"],
            "search_fields": ["name", "code", "organization__name"],
            "editable_fields": ["name", "code", "description"],
            "allow_create": True,
        },
        "accounts.organisationmembership": {
            "app": "Accounts & Access",
            "label": "Organisation Memberships",
            "model": OrganisationMembership,
            "list_display": ["id", "user", "organization", "role", "department", "status", "joined_at"],
            "search_fields": ["user__email", "user__username", "organization__name", "role__name", "status"],
            "editable_fields": ["role", "department", "status"],
            "status_field": "status",
            "allow_create": False,
        },
        "accounts.organizationinvitation": {
            "app": "Accounts & Access",
            "label": "Employee Invitations",
            "model": OrganizationInvitation,
            "list_display": ["id", "email", "organization", "role", "status", "expires_at", "created_at"],
            "search_fields": ["email", "organization__name", "status"],
            "editable_fields": ["status"],
            "status_field": "status",
            "allow_create": False,
        },
        "transactions.transaction": {
            "app": "Finance & Imports",
            "label": "Transactions",
            "model": Transaction,
            "list_display": ["id", "organization", "transaction_date", "transaction_type", "amount", "currency", "description", "review_status"],
            "search_fields": ["description", "reference_number", "organization__name", "transaction_type"],
            "editable_fields": ["transaction_type", "amount", "description", "review_status"],
            "status_field": "review_status",
            "allow_create": False,
        },
        "finance_ops.financerecord": {
            "app": "Finance & Imports",
            "label": "Finance Records (AR/AP/Payroll/Budgets)",
            "model": FinanceRecord,
            "list_display": ["id", "organization", "record_type", "name", "reference", "amount", "paid_amount", "due_date", "status"],
            "search_fields": ["name", "reference", "department", "organization__name", "record_type"],
            "editable_fields": ["name", "reference", "department", "amount", "paid_amount", "due_date", "status", "notes"],
            "status_field": "status",
            "allow_create": False,
        },
        "imports.financialimport": {
            "app": "Finance & Imports",
            "label": "Financial Imports",
            "model": FinancialImport,
            "list_display": ["id", "organization", "file_type", "status", "total_rows", "successful_rows", "failed_rows", "created_at"],
            "search_fields": ["file_type", "status", "organization__name"],
            "editable_fields": ["status"],
            "status_field": "status",
            "allow_create": False,
        },
        "finance_ops.enterpriseauditlog": {
            "app": "Finance & Imports",
            "label": "Audit Logs",
            "model": EnterpriseAuditLog,
            "list_display": ["id", "organization", "actor", "action", "resource_type", "timestamp"],
            "search_fields": ["actor", "action", "resource_type", "organization__name"],
            "editable_fields": [],
            "allow_create": False,
        },
        "finance_ops.enterprisecustommodel": {
            "app": "Finance & Imports",
            "label": "Enterprise Custom Models",
            "model": EnterpriseCustomModel,
            "list_display": ["id", "organization", "name", "formula", "created_at"],
            "search_fields": ["name", "formula", "organization__name"],
            "editable_fields": ["organization", "name", "formula", "notes"],
            "allow_create": True,
            "allow_delete": True,
        },
        "finance_ops.enterprisessoconfig": {
            "app": "Finance & Imports",
            "label": "Enterprise SSO Configurations",
            "model": EnterpriseSsoConfig,
            "list_display": ["id", "organization", "enabled", "provider", "entity_id", "allowed_domain", "updated_at"],
            "search_fields": ["provider", "entity_id", "allowed_domain", "organization__name"],
            "editable_fields": ["enabled", "provider", "entity_id", "sso_url", "client_id", "allowed_domain"],
            "allow_create": False,
        },
        "finance_ops.enterpriseintegrationwebhook": {
            "app": "Finance & Imports",
            "label": "Enterprise Webhooks",
            "model": EnterpriseIntegrationWebhook,
            "list_display": ["id", "organization", "name", "target_url", "event", "active", "signature_preview", "created_at"],
            "search_fields": ["name", "target_url", "event", "organization__name"],
            "editable_fields": ["organization", "name", "target_url", "event", "active"],
            "allow_create": True,
            "allow_delete": True,
        },
        "finance_ops.enterpriseretentionpolicy": {
            "app": "Finance & Imports",
            "label": "Enterprise Retention Policies",
            "model": EnterpriseRetentionPolicy,
            "list_display": ["id", "organization", "transactions_days", "audit_days", "reports_days", "legal_hold", "updated_at"],
            "search_fields": ["organization__name"],
            "editable_fields": ["transactions_days", "audit_days", "reports_days", "legal_hold"],
            "allow_create": False,
        },
        "ai_assistant.subscriptionpurchase": {
            "app": "AI & Purchases",
            "label": "Subscription Purchases",
            "model": SubscriptionPurchase,
            "list_display": ["id", "customer_email", "plan", "amount", "payment_status", "organisation", "razorpay_payment_id", "registration_token_expires_at", "created_at"],
            "search_fields": ["customer_email", "plan", "payment_status", "razorpay_payment_id", "razorpay_order_id"],
            "editable_fields": [],
            "status_field": "payment_status",
            "allow_create": False,
        },
        "ai_assistant.aiquota": {
            "app": "AI & Purchases",
            "label": "AI Quotas",
            "model": AIQuota,
            "list_display": ["id", "user", "organisation", "plan", "questions_used", "question_limit", "subscription_expiry"],
            "search_fields": ["user__email", "organisation__name", "plan"],
            "editable_fields": ["plan", "questions_used", "question_limit", "subscription_expiry"],
            "allow_create": False,
        },
        "ai_assistant.aiconversation": {
            "app": "AI & Purchases",
            "label": "AI Conversations",
            "model": AIConversation,
            "list_display": ["id", "title", "organisation", "user", "created_at", "updated_at"],
            "search_fields": ["title", "organisation__name", "user__email"],
            "editable_fields": ["title"],
            "allow_create": False,
        },
        "ai_assistant.aimessage": {
            "app": "AI & Purchases",
            "label": "AI Messages",
            "model": AIMessage,
            "list_display": ["id", "conversation", "sender", "tokens_used", "created_at"],
            "search_fields": ["conversation__title", "content", "sender"],
            "editable_fields": [],
            "allow_create": False,
        },
        "ai_assistant.aisourcereference": {
            "app": "AI & Purchases",
            "label": "AI Source References",
            "model": AISourceReference,
            "list_display": ["id", "message", "source_type", "source_id", "reference_label", "created_at"],
            "search_fields": ["source_type", "source_id", "reference_label", "snippet"],
            "editable_fields": [],
            "allow_create": False,
        },
        "transactions.transactioncategoryhistory": {
            "app": "Finance & Imports",
            "label": "Transaction Category History",
            "model": TransactionCategoryHistory,
            "list_display": ["id", "organization", "transaction", "old_category_name", "new_category_name", "changed_by", "changed_at"],
            "search_fields": ["organization__name", "transaction__description", "old_category_name", "new_category_name"],
            "editable_fields": [],
            "allow_create": False,
        },
    }


def _field_metadata(model, field_name):
    field = model._meta.get_field(field_name)
    choices = None
    if getattr(field, "choices", None):
        choices = [{"value": str(k), "label": str(v)} for k, v in field.choices]

    ftype = "text"
    if isinstance(field, models.BooleanField):
        ftype = "boolean"
    elif isinstance(field, (models.IntegerField, models.PositiveIntegerField)):
        ftype = "integer"
    elif isinstance(field, (models.DecimalField, models.FloatField)):
        ftype = "decimal"
    elif isinstance(field, models.DateTimeField):
        ftype = "datetime"
    elif isinstance(field, models.DateField):
        ftype = "date"
    elif isinstance(field, models.EmailField):
        ftype = "email"
    elif isinstance(field, models.TextField):
        ftype = "textarea"
    elif isinstance(field, models.ForeignKey):
        ftype = "fk"
    elif choices:
        ftype = "select"

    return {
        "name": field.name,
        "label": str(getattr(field, "verbose_name", field.name)).replace("_", " ").title(),
        "type": ftype,
        "choices": choices,
        "max_length": getattr(field, "max_length", None),
        "required": not getattr(field, "blank", False) and not getattr(field, "null", False) and not field.has_default(),
    }


def _serialize_value(obj, field_name):
    if field_name == "organization_roles":
        memberships = obj.organisation_memberships.all()
        role_labels = [
            f"{membership.role.name} - {membership.organization.name} "
            f"({membership.get_status_display()})"
            for membership in memberships
        ]
        if obj.is_superuser:
            role_labels.insert(0, "Platform Super Admin")
        return "; ".join(role_labels) or "No organization role"

    val = getattr(obj, field_name, None)
    if val is None:
        return None
    if isinstance(val, models.Model):
        return {"id": str(val.pk), "label": str(val)}
    if hasattr(val, "isoformat"):
        return val.isoformat()
    if isinstance(val, Decimal):
        return str(val)
    return val


def _serialize_row(obj, list_display, editable_fields):
    fields = list(dict.fromkeys(["pk"] + list_display + editable_fields))
    row = {"id": str(obj.pk), "__str__": str(obj)}
    for fname in fields:
        if fname == "pk":
            continue
        raw = getattr(obj, fname, None)
        if isinstance(raw, models.Model):
            row[fname] = str(raw)
            row[f"{fname}_id"] = str(raw.pk)
        else:
            row[fname] = _serialize_value(obj, fname)
    return row


def _assign_field(obj, field_name, raw_val):
    field = obj._meta.get_field(field_name)
    if isinstance(field, models.ForeignKey):
        if raw_val in ("", None):
            if field.null:
                setattr(obj, field_name, None)
            return
        rel_obj = field.related_model.objects.filter(pk=raw_val).first()
        if rel_obj is None:
            raise ValueError(f"Invalid reference ID '{raw_val}' for {field_name}.")
        setattr(obj, field_name, rel_obj)
    elif isinstance(field, models.BooleanField):
        if isinstance(raw_val, bool):
            setattr(obj, field_name, raw_val)
        else:
            normalized = str(raw_val).lower()
            if normalized not in ("true", "1", "yes", "false", "0", "no"):
                raise ValueError(f"Invalid boolean value for {field_name}.")
            setattr(obj, field_name, normalized in ("true", "1", "yes"))
    elif isinstance(field, (models.IntegerField, models.PositiveIntegerField)):
        setattr(obj, field_name, 0 if raw_val in ("", None) else int(raw_val))
    elif isinstance(field, (models.DecimalField, models.FloatField)):
        try:
            setattr(obj, field_name, Decimal("0.00") if raw_val in ("", None) else Decimal(str(raw_val)))
        except InvalidOperation:
            raise ValueError(f"Invalid numeric value for {field_name}.")
    elif isinstance(field, models.DateTimeField):
        if raw_val in ("", None):
            if field.null:
                setattr(obj, field_name, None)
        else:
            dt = parse_datetime(str(raw_val))
            if dt is None:
                raise ValueError(f"Invalid datetime format for {field_name}.")
            if timezone.is_naive(dt):
                dt = timezone.make_aware(dt)
            setattr(obj, field_name, dt)
    elif isinstance(field, models.DateField):
        if raw_val in ("", None):
            if field.null:
                setattr(obj, field_name, None)
        else:
            d = parse_date(str(raw_val)[:10])
            if d is None:
                raise ValueError(f"Invalid date format for {field_name}.")
            setattr(obj, field_name, d)
    else:
        setattr(obj, field_name, "" if raw_val is None else str(raw_val))


class SuperAdminModelCatalogView(APIView):
    """Lists all registered models, record counts, and field schemas for the Super Admin UI."""

    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def get(self, request):
        registry = _build_registry()
        items = []
        for key, cfg in registry.items():
            model = cfg["model"]
            pending_count = None
            if cfg.get("approval_enabled") and cfg.get("status_field"):
                pending_count = model.objects.filter(**{cfg["status_field"]: "pending"}).count()
            items.append({
                "key": key,
                "app": cfg["app"],
                "label": cfg["label"],
                "count": model.objects.count(),
                "pending_count": pending_count,
                "list_display": cfg["list_display"],
                "status_field": cfg.get("status_field"),
                "status_choices": (
                    _field_metadata(model, cfg["status_field"])["choices"]
                    if cfg.get("status_field")
                    else None
                ),
                "approval_enabled": cfg.get("approval_enabled", False),
                "allow_create": cfg.get("allow_create", False),
                "allow_delete": cfg.get("allow_delete", False),
                "editable_fields": [_field_metadata(model, f) for f in cfg["editable_fields"]],
            })
        return Response({"models": items}, status=status.HTTP_200_OK)


class SuperAdminModelRecordsView(APIView):
    """Lists (with search/status filter/pagination) or creates records for a registered model."""

    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def get(self, request, model_key):
        registry = _build_registry()
        cfg = registry.get(model_key)
        if not cfg:
            return Response({"error": "Unknown model key."}, status=status.HTTP_404_NOT_FOUND)

        model = cfg["model"]
        qs = model.objects.all().order_by("-pk")
        if model_key == "accounts.user":
            qs = qs.prefetch_related(
                Prefetch(
                    "organisation_memberships",
                    queryset=OrganisationMembership.objects.select_related(
                        "organization",
                        "role",
                    ).order_by("organization__name", "role__name"),
                )
            )
        elif model_key == "organizations.demoaccountsetup":
            qs = qs.select_related("organization", "user")

        search = (request.query_params.get("search") or "").strip()
        if search and cfg.get("search_fields"):
            q = Q()
            for sf in cfg["search_fields"]:
                q |= Q(**{f"{sf}__icontains": search})
            qs = qs.filter(q)
            if model_key == "accounts.user":
                qs = qs.distinct()

        status_val = (request.query_params.get("status") or "").strip()
        if status_val and cfg.get("status_field"):
            qs = qs.filter(**{cfg["status_field"]: status_val})

        try:
            page_num = max(1, int(request.query_params.get("page") or 1))
            page_size = min(100, max(1, int(request.query_params.get("page_size") or 20)))
        except (TypeError, ValueError):
            return Response(
                {"error": "Page and page_size must be valid integers."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        paginator = Paginator(qs, page_size)
        page_obj = paginator.get_page(page_num)

        return Response({
            "model": model_key,
            "count": paginator.count,
            "page": page_obj.number,
            "total_pages": paginator.num_pages,
            "results": [
                _serialize_row(obj, cfg["list_display"], cfg["editable_fields"])
                for obj in page_obj.object_list
            ],
        }, status=status.HTTP_200_OK)

    def post(self, request, model_key):
        registry = _build_registry()
        cfg = registry.get(model_key)
        if not cfg:
            return Response({"error": "Unknown model key."}, status=status.HTTP_404_NOT_FOUND)
        if not cfg.get("allow_create"):
            return Response({"error": "Creating records directly is disabled for this model."}, status=status.HTTP_400_BAD_REQUEST)

        model = cfg["model"]
        obj = model()
        try:
            for fname in cfg["editable_fields"]:
                if fname in request.data:
                    _assign_field(obj, fname, request.data.get(fname))
            obj.full_clean()
            obj.save()
        except (ValidationError, ValueError, TypeError) as exc:
            errors = exc.message_dict if isinstance(exc, ValidationError) and hasattr(exc, "message_dict") else {"error": str(exc)}
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            _serialize_row(obj, cfg["list_display"], cfg["editable_fields"]),
            status=status.HTTP_201_CREATED,
        )


class SuperAdminModelRecordDetailView(APIView):
    """Updates or deletes a single record in a registered model."""

    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def patch(self, request, model_key, pk):
        registry = _build_registry()
        cfg = registry.get(model_key)
        if not cfg:
            return Response({"error": "Unknown model key."}, status=status.HTTP_404_NOT_FOUND)

        model = cfg["model"]
        obj = get_object_or_404(model, pk=pk)
        prev_status = getattr(obj, cfg["status_field"], None) if cfg.get("status_field") else None

        try:
            for fname in cfg["editable_fields"]:
                if fname in request.data:
                    _assign_field(obj, fname, request.data.get(fname))

            # Handle approval side-effects when status changes to approved/rejected
            if model_key == "organizations.organization" and "approval_status" in request.data:
                new_status = obj.approval_status
                if prev_status != new_status and new_status in ("approved", "rejected"):
                    obj.approved_by = request.user
                    obj.approved_at = timezone.now()

            if model_key == "organizations.demorequest" and "status" in request.data:
                new_status = obj.status
                if prev_status != new_status and new_status in ("approved", "rejected"):
                    obj.reviewed_by = request.user
                    obj.reviewed_at = timezone.now()

            obj.full_clean()
            obj.save()

            if model_key == "organizations.demorequest" and prev_status != obj.status and obj.status == "approved":
                try:
                    send_mail(
                        "Your Auron CFO Copilot Demo Request Has Been Approved",
                        (
                            f"Hello {obj.full_name},\n\n"
                            f"Good news! Your demo request for {obj.company_name} has been approved by the Alpha Auron Admin team.\n\n"
                            f"We will reach out to you at {obj.business_email} or {obj.phone_number} shortly.\n\n"
                            f"Thank you,\nAlpha Auron Team"
                        ),
                        settings.DEFAULT_FROM_EMAIL,
                        [obj.business_email],
                        fail_silently=True,
                    )
                except Exception:
                    pass
        except (ValidationError, ValueError, TypeError) as exc:
            errors = exc.message_dict if isinstance(exc, ValidationError) and hasattr(exc, "message_dict") else {"error": str(exc)}
            return Response(errors, status=status.HTTP_400_BAD_REQUEST)

        return Response(
            _serialize_row(obj, cfg["list_display"], cfg["editable_fields"]),
            status=status.HTTP_200_OK,
        )

    def delete(self, request, model_key, pk):
        registry = _build_registry()
        cfg = registry.get(model_key)
        if not cfg:
            return Response({"error": "Unknown model key."}, status=status.HTTP_404_NOT_FOUND)
        if not cfg.get("allow_delete", False):
            return Response(
                {"error": "Deleting records is disabled for this model."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        model = cfg["model"]
        obj = get_object_or_404(model, pk=pk)
        if model_key == "accounts.user" and str(obj.pk) == str(request.user.pk):
            return Response({"error": "You cannot delete your own Super Admin account."}, status=status.HTTP_400_BAD_REQUEST)
        obj.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)
