import os
import hmac
import hashlib
import json
import razorpay
from django.shortcuts import get_object_or_404
from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST
from dotenv import load_dotenv
from accounts.models import OrganisationMembership
from organizations.models import Organization
from .billing import get_or_create_quota, activate_pro_plan

load_dotenv()

KEY_ID = os.getenv("RAZORPAY_KEY_ID", "")
KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "")
PRO_PRICE = int(os.getenv("PRO_PRICE_PAISE", "29900"))

def _get_org_and_quota(request):
    if not request.user.is_authenticated:
        return None, None, JsonResponse({"error": "Authentication required."}, status=401)
    org_id = request.headers.get("X-Organisation-ID")
    if not org_id:
        return None, None, JsonResponse({"error": "Organisation context missing."}, status=400)
    organisation = get_object_or_404(Organization, id=org_id, approval_status="approved")
    has_access = OrganisationMembership.objects.filter(
        user=request.user,
        organization=organisation,
        status="active",
    ).exists()
    if not has_access:
        return None, None, JsonResponse({"error": "You do not have access to this organisation."}, status=403)
    quota = get_or_create_quota(request.user, organisation)
    return organisation, quota, None

@require_GET
def quota_status(request):
    _, quota, err = _get_org_and_quota(request)
    if err:
        return err
    return JsonResponse({
        "plan": quota.plan,
        "questions_used": quota.questions_used,
        "question_limit": quota.question_limit,
        "subscription_expiry": quota.subscription_expiry.isoformat() if quota.subscription_expiry else None,
    })

@csrf_exempt
@require_POST
def create_order(request):
    organisation, quota, err = _get_org_and_quota(request)
    if err:
        return err
    client = razorpay.Client(auth=(KEY_ID, KEY_SECRET))
    order = client.order.create({
        "amount": PRO_PRICE,
        "currency": "INR",
        "payment_capture": 1,
        "notes": {
            "user_id": str(request.user.id),
            "organisation_id": str(organisation.id),
            "quota_id": str(quota.id),
            "product": "ai_assistant",
            "plan": "pro_30_days",
        },
    })
    return JsonResponse({
        "order_id": order["id"],
        "amount": order["amount"],
        "currency": order["currency"],
        "key_id": KEY_ID,
    })

@csrf_exempt
@require_POST
def verify_payment(request):
    _, quota, err = _get_org_and_quota(request)
    if err:
        return err
    payload = json.loads(request.body or "{}")
    order_id = payload.get("razorpay_order_id", "")
    payment_id = payload.get("razorpay_payment_id", "")
    signature = payload.get("razorpay_signature", "")
    if not all([order_id, payment_id, signature]):
        return JsonResponse({"status": "failed", "error": "Missing payment fields"}, status=400)
    expected = hmac.new(
        KEY_SECRET.encode(),
        f"{order_id}|{payment_id}".encode(),
        hashlib.sha256,
    ).hexdigest()
    if not hmac.compare_digest(expected, signature):
        return JsonResponse({"status": "failed", "error": "Invalid signature"}, status=400)
    activate_pro_plan(quota, payment_id)
    return JsonResponse({"status": "success", "plan": "pro"})
