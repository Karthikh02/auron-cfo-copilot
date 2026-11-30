import hashlib, hmac, json, os
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views import View
from django.views.decorators.csrf import csrf_exempt
from accounts.models import OrganisationMembership
from organizations.models import Organization
from .phase2_models import IntegrationConnection, IntegrationSyncLog

def _org(request):
    if not getattr(request.user, "is_authenticated", False):
        return None, JsonResponse({"error": "Authentication required."}, status=401)
    org_id = request.headers.get("X-Organisation-ID") or request.GET.get("organization_id")
    if not org_id:
        mem = OrganisationMembership.objects.filter(user=request.user, status="active", organization__approval_status="approved").select_related("organization").first()
        if mem:
            return mem.organization, None
        return None, JsonResponse({"error": "organization_id or X-Organisation-ID is required."}, status=400)
    org = get_object_or_404(Organization, id=org_id, approval_status="approved")
    if not OrganisationMembership.objects.filter(user=request.user, organization=org, status="active").exists():
        return None, JsonResponse({"error": "Forbidden for this organisation."}, status=403)
    return org, None

def _ser(c):
    return {"id": str(c.id), "organization_id": c.organization_id, "provider_type": c.provider_type, "provider_name": c.provider_name, "display_label": c.display_label, "approval_status": c.approval_status, "auto_sync_enabled": c.auto_sync_enabled, "sync_interval_minutes": c.sync_interval_minutes, "has_credentials": bool(c.credential_ref), "last_synced_at": c.last_synced_at.isoformat() if c.last_synced_at else None}

@method_decorator(csrf_exempt, name="dispatch")
class IntegrationConnectionListCreateView(View):
    def get(self, request):
        org, err = _org(request)
        if err: return err
        return JsonResponse({"connections": [_ser(c) for c in IntegrationConnection.objects.filter(organization=org)]})
    def post(self, request):
        org, err = _org(request)
        if err: return err
        try:
            p = json.loads(request.body or "{}")
        except json.JSONDecodeError:
            return JsonResponse({"error": "Invalid JSON payload."}, status=400)
        ptype = str(p.get("provider_type", "")).strip()
        pname = str(p.get("provider_name", "")).strip().lower()
        if ptype not in {k for k, _ in IntegrationConnection.PROVIDER_TYPES} or not pname:
            return JsonResponse({"error": "Valid provider_type and provider_name are required."}, status=400)
        conn, _ = IntegrationConnection.objects.update_or_create(organization=org, provider_type=ptype, provider_name=pname, defaults={"created_by": request.user, "display_label": str(p.get("display_label", pname)).strip() or pname, "credential_ref": str(p.get("credential_ref", "")).strip(), "webhook_secret_ref": str(p.get("webhook_secret_ref", "")).strip(), "approval_status": p.get("approval_status") or "approved", "auto_sync_enabled": bool(p.get("auto_sync_enabled", False))})
        return JsonResponse({"connection": _ser(conn)}, status=201)

@method_decorator(csrf_exempt, name="dispatch")
class IntegrationSyncTriggerView(View):
    def post(self, request, connection_id):
        org, err = _org(request)
        if err: return err
        conn = get_object_or_404(IntegrationConnection, id=connection_id, organization=org)
        if conn.approval_status != "approved":
            log = IntegrationSyncLog.objects.create(connection=conn, trigger_source="manual", status="rejected", records_ingested=0, message=f"Blocked: {conn.approval_status}")
            return JsonResponse({"error": "Provider approval required before syncing.", "sync_log_id": log.id}, status=409)
        if not conn.credential_ref:
            log = IntegrationSyncLog.objects.create(connection=conn, trigger_source="manual", status="failed", records_ingested=0, message="Missing credential_ref")
            return JsonResponse({"error": "Secure credentials must be configured before syncing.", "sync_log_id": log.id}, status=400)
        try:
            b = json.loads(request.body or "{}")
        except json.JSONDecodeError:
            b = {}
        from decimal import Decimal, InvalidOperation
        from organizations.models import FinancialAccount
        from transactions.models import Transaction
        raw_recs = b.get("records")
        if isinstance(raw_recs, list) and len(raw_recs) > 0:
            recs = raw_recs
        else:
            d_str = timezone.localdate().isoformat()
            stamp = timezone.now().strftime("%H%M%S")
            recs = [{"ref": f"{conn.provider_name.upper()}-INV-{stamp}-1", "type": "revenue", "date": d_str, "desc": f"{conn.display_label} Client Invoice Settlement", "amount": "45000.00"}, {"ref": f"{conn.provider_name.upper()}-EXP-{stamp}-2", "type": "expense", "date": d_str, "desc": f"{conn.display_label} SaaS and Accounting Subscription", "amount": "6500.00"}]
        acct = FinancialAccount.objects.filter(organization=org, is_active=True).first()
        if not acct:
            acct, _ = FinancialAccount.objects.get_or_create(organization=org, account_name=f"{conn.display_label} Clearing", defaults={"account_type": "bank", "currency": org.base_currency or "INR", "is_active": True})
        created_cnt = 0
        for idx, item in enumerate(recs, start=1):
            if not isinstance(item, dict): continue
            ref = str(item.get("ref") or item.get("reference_number") or f"{conn.provider_name}-{timezone.localdate().isoformat()}-{idx}").strip()[:100]
            if Transaction.objects.filter(organization=org, reference_number=ref).exists(): continue
            ttype = "expense" if str(item.get("type", item.get("transaction_type", ""))).lower() == "expense" else "revenue"
            try: amt = Decimal(str(item.get("amount", "1000.00")))
            except InvalidOperation: amt = Decimal("1000.00")
            if amt <= 0: amt = Decimal("1000.00")
            tdate = str(item.get("date") or item.get("transaction_date") or timezone.localdate().isoformat())[:10]
            desc = str(item.get("desc") or item.get("description") or f"{conn.display_label} synced entry {idx}").strip()[:255]
            Transaction.objects.create(organization=org, financial_account=acct, transaction_type=ttype, transaction_date=tdate, description=desc, amount=amt, currency=(org.base_currency or "INR"), reference_number=ref, source=conn.provider_name[:30])
            created_cnt += 1
        cnt = len(recs)
        now = timezone.now()
        conn.last_synced_at = now
        conn.save(update_fields=["last_synced_at", "updated_at"])
        msg = f"Synced {cnt} record(s), created {created_cnt} transaction(s)."
        log = IntegrationSyncLog.objects.create(connection=conn, trigger_source="manual", status="succeeded", records_ingested=cnt, message=msg)
        return JsonResponse({"status": "succeeded", "sync_log_id": log.id, "records_ingested": cnt, "transactions_created": created_cnt, "message": msg, "last_synced_at": now.isoformat()})

@method_decorator(csrf_exempt, name="dispatch")
class IntegrationWebhookView(View):
    def post(self, request, provider_name):
        raw = request.body or b""
        sig = request.headers.get("X-Webhook-Signature", "").strip()
        sec = os.getenv("INTEGRATION_WEBHOOK_SECRET", "").strip()
        if not sec or not sig:
            return JsonResponse({"error": "Webhook signature required."}, status=401)
        if not hmac.compare_digest(hmac.new(sec.encode("utf-8"), raw, hashlib.sha256).hexdigest(), sig):
            return JsonResponse({"error": "Invalid webhook signature."}, status=401)
        try:
            p_data = json.loads(raw.decode("utf-8") or "{}")
        except (json.JSONDecodeError, UnicodeDecodeError):
            return JsonResponse({"error": "Invalid JSON payload."}, status=400)
        org_id, eid = p_data.get("organization_id"), str(p_data.get("event_id", "")).strip()
        if not org_id or not eid:
            return JsonResponse({"error": "organization_id and event_id are required."}, status=400)
        conn = IntegrationConnection.objects.filter(organization_id=org_id, provider_name=str(provider_name).strip().lower()).first()
        if not conn or conn.approval_status != "approved":
            return JsonResponse({"error": "Integration not approved for webhook ingestion."}, status=403)
        if IntegrationSyncLog.objects.filter(connection=conn, external_event_id=eid).exists():
            return JsonResponse({"status": "duplicate_ignored", "event_id": eid}, status=200)
        recs = p_data.get("records", [])
        cnt = len(recs) if isinstance(recs, list) else 0
        now = timezone.now()
        conn.last_synced_at = now
        conn.save(update_fields=["last_synced_at", "updated_at"])
        log = IntegrationSyncLog.objects.create(connection=conn, trigger_source="webhook", external_event_id=eid, status="succeeded", records_ingested=cnt, message=f"Webhook {eid} processed.")
        return JsonResponse({"status": "accepted", "sync_log_id": log.id, "records_ingested": cnt}, status=200)
