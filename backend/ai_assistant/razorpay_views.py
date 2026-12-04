
import os
import hmac
import hashlib
import json
import logging
from uuid import uuid4

from datetime import timedelta
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

import razorpay

from dotenv import load_dotenv

from django.conf import settings
from django.core.validators import validate_email
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.http import JsonResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import OrganisationMembership
from accounts.permissions import IsPlatformSuperAdmin
from organizations.models import Organization

from .models import SubscriptionPurchase

from .billing import (
    get_or_create_quota,
    activate_paid_plan,
    activate_pro_plan,
    PAID_PLANS,
)


# --------------------------------------------------
# LOGGING
# --------------------------------------------------

logger = logging.getLogger(__name__)


# --------------------------------------------------
# ENVIRONMENT SETTINGS
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent

load_dotenv(BASE_DIR / ".env")
load_dotenv()

KEY_ID = os.getenv("RAZORPAY_KEY_ID", "").strip()
KEY_SECRET = os.getenv("RAZORPAY_KEY_SECRET", "").strip()

RESEND_API_KEY = os.getenv("RESEND_API_KEY", "").strip()

DEFAULT_FROM_EMAIL = os.getenv(
    "DEFAULT_FROM_EMAIL",
    getattr(settings, "DEFAULT_FROM_EMAIL", "")
).strip()

PRO_PRICE = int(os.getenv("PRO_PRICE_PAISE", "29900"))


PLAN_PRICES = {
    "starter": 149900,
    "growth": 399900,
    "business": 999900,
    "pro": PRO_PRICE,
}


# --------------------------------------------------
# COMMON HELPERS
# --------------------------------------------------

def get_razorpay_client():

    if not KEY_ID or not KEY_SECRET:
        raise ValueError(
            "Razorpay credentials are not configured."
        )

    return razorpay.Client(
        auth=(KEY_ID, KEY_SECRET)
    )


def parse_json_body(request):

    try:
        payload = json.loads(
            request.body or "{}"
        )

        if not isinstance(payload, dict):
            return None

        return payload

    except (json.JSONDecodeError, UnicodeDecodeError):
        return None


# --------------------------------------------------
# RESEND EMAIL HELPER
# --------------------------------------------------

def send_registration_email(
    recipient_email,
    plan,
    registration_url
):
    """
    Send registration email through Resend HTTPS API.
    This avoids SMTP restrictions on Render Free.
    """

    if not DEFAULT_FROM_EMAIL:
        raise ValueError(
            "DEFAULT_FROM_EMAIL is not configured."
        )

    email_message = (
        f"Hello,\n\n"
        f"Your payment for the Auron CFO Copilot "
        f"{plan.title()} plan has been verified.\n\n"
        f"Please complete your organisation registration "
        f"using the link below:\n\n"
        f"{registration_url}\n\n"
        f"This registration link expires in 24 hours "
        f"and can only be used once.\n\n"
        f"After registration, your organisation will be "
        f"submitted for administrator approval.\n\n"
        f"Your subscription will be activated after approval.\n\n"
        f"Thank you,\n"
        f"Alpha Auron Team"
    )

    email_payload = {
        "from": DEFAULT_FROM_EMAIL,
        "to": [recipient_email],
        "subject": "Complete Your Auron CFO Copilot Registration",
        "text": email_message,
    }

    if not RESEND_API_KEY:
        logger.info(
            "RESEND_API_KEY is not configured; using the Django email backend "
            "for the registration email."
        )
        return send_mail(
            email_payload["subject"],
            email_message,
            DEFAULT_FROM_EMAIL,
            [recipient_email],
            fail_silently=False,
        ) == 1

    request = Request(
        "https://api.resend.com/emails",
        data=json.dumps(email_payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {RESEND_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:

        with urlopen(request, timeout=20) as response:

            response_data = json.loads(
                response.read().decode("utf-8")
            )

            if response.status not in (200, 201):
                raise ValueError(
                    "Resend returned an unsuccessful response."
                )

            if not response_data.get("id"):
                raise ValueError(
                    "Resend did not return an email ID."
                )

            logger.info(
                "Registration email accepted by Resend. Email ID: %s",
                response_data.get("id")
            )

            return True

    except HTTPError as exc:

        error_body = exc.read().decode(
            "utf-8",
            errors="replace"
        )

        logger.error(
            "RESEND API HTTP ERROR: %s - %s",
            exc.code,
            error_body
        )

        raise
    except URLError:

        logger.exception(
            "RESEND NETWORK CONNECTION FAILED"
        )

        raise


class ResendPublicRegistrationEmailView(APIView):
    permission_classes = [permissions.IsAuthenticated, IsPlatformSuperAdmin]

    def post(self, request, purchase_id):
        with transaction.atomic():
            purchase = get_object_or_404(
                SubscriptionPurchase.objects.select_for_update(),
                pk=purchase_id,
            )
            if (
                purchase.payment_status != "paid"
                or purchase.registration_completed
                or purchase.organisation_id
            ):
                return Response(
                    {"error": "Only paid purchases awaiting registration can receive a new link."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            purchase.registration_token = uuid4()
            purchase.registration_token_expires_at = (
                timezone.now() + timedelta(hours=24)
            )
            purchase.save(
                update_fields=[
                    "registration_token",
                    "registration_token_expires_at",
                    "updated_at",
                ]
            )
            registration_url = (
                f"{settings.FRONTEND_URL.rstrip('/')}"
                f"/register?token={purchase.registration_token}"
            )
            try:
                email_sent = send_registration_email(
                    recipient_email=purchase.customer_email,
                    plan=purchase.plan,
                    registration_url=registration_url,
                )
            except (OSError, ValueError):
                logger.exception(
                    "Unable to resend the registration email for purchase %s.",
                    purchase.pk,
                )
                email_sent = False

            if not email_sent:
                return Response(
                    {"error": "Registration email could not be delivered. Check email settings and retry."},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )

        return Response(
            {
                "status": "success",
                "email_sent": True,
                "message": f"Registration link sent to {purchase.customer_email}.",
            },
            status=status.HTTP_200_OK,
        )


# --------------------------------------------------
# ORGANISATION AND QUOTA CHECK
# --------------------------------------------------

def _get_org_and_quota(request):

    if not request.user.is_authenticated:

        return None, None, JsonResponse(
            {
                "error": "Authentication required. Please login first."
            },
            status=401
        )

    org_id = request.headers.get(
        "X-Organisation-ID"
    )

    if not org_id:

        return None, None, JsonResponse(
            {
                "error": "Organisation context missing."
            },
            status=400
        )

    organisation = get_object_or_404(
        Organization,
        id=org_id,
        approval_status="approved"
    )

    has_access = OrganisationMembership.objects.filter(
        user=request.user,
        organization=organisation,
        status="active",
    ).exists()

    if not has_access:

        return None, None, JsonResponse(
            {
                "error": "You do not have access to this organisation."
            },
            status=403
        )

    quota = get_or_create_quota(
        request.user,
        organisation
    )

    return organisation, quota, None


# --------------------------------------------------
# QUOTA STATUS API
# --------------------------------------------------

@require_GET
def quota_status(request):

    organisation, quota, err = _get_org_and_quota(request)

    if err:
        return err

    from organizations.subscriptions import get_subscription_summary
    summary = get_subscription_summary(organisation)

    return JsonResponse({

        "plan": quota.plan,
        "plan_name": summary["plan_name"],
        "status": summary["status"],

        "questions_used": quota.questions_used,

        "question_limit": quota.question_limit,

        "free_reset_at": (
            quota.free_reset_at.isoformat()
            if quota.free_reset_at else None
        ),

        "pro_price_paise": PLAN_PRICES["pro"],

        "subscription_expiry": (
            quota.subscription_expiry.isoformat()
            if quota.subscription_expiry else None
        ),

        "limits": summary["limits"],
        "usage": summary["usage"],
        "features": summary["features"],

    })


# --------------------------------------------------
# AUTHENTICATED CREATE ORDER
# --------------------------------------------------

@csrf_exempt
@require_POST
def create_order(request):

    if not KEY_ID or not KEY_SECRET:

        logger.error(
            "Authenticated Razorpay credentials are missing."
        )

        return JsonResponse(
            {
                "error": "Razorpay credentials are not configured."
            },
            status=503
        )

    payload = parse_json_body(request)

    if payload is None:

        return JsonResponse(
            {
                "error": "Invalid JSON body."
            },
            status=400
        )

    plan = str(
        payload.get("plan", "growth")
    ).lower().strip()

    if plan not in PLAN_PRICES:

        return JsonResponse(
            {
                "error": "Invalid subscription plan."
            },
            status=400
        )

    amount = PLAN_PRICES[plan]

    organisation, quota, err = _get_org_and_quota(
        request
    )

    if err:
        return err

    notes = {

        "product": "ai_assistant",

        "plan": f"{plan}_30_days",

        "user_id": str(request.user.id),

        "organisation_id": str(organisation.id),

        "quota_id": str(quota.id),

    }

    try:

        client = get_razorpay_client()

        order = client.order.create({

            "amount": amount,

            "currency": "INR",

            "payment_capture": 1,

            "notes": notes,

        })

    except Exception as exc:

        logger.exception(
            "AUTHENTICATED RAZORPAY ORDER CREATION FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "error": "Unable to create Razorpay order."
            },
            status=500
        )

    return JsonResponse({

        "order_id": order["id"],

        "amount": order["amount"],

        "currency": order["currency"],

        "key_id": KEY_ID,

        "plan": plan,

    })


# --------------------------------------------------
# AUTHENTICATED PAYMENT VERIFICATION
# --------------------------------------------------

@csrf_exempt
@require_POST
def verify_payment(request):

    organisation, quota, err = _get_org_and_quota(
        request
    )

    if err:
        return err

    payload = parse_json_body(request)

    if payload is None:

        return JsonResponse(
            {
                "status": "failed",
                "error": "Invalid JSON."
            },
            status=400
        )

    order_id = payload.get(
        "razorpay_order_id", ""
    )

    payment_id = payload.get(
        "razorpay_payment_id", ""
    )

    signature = payload.get(
        "razorpay_signature", ""
    )

    plan = str(
        payload.get("plan", "growth")
    ).lower().strip()

    if plan not in PLAN_PRICES:

        return JsonResponse(
            {
                "status": "failed",
                "error": "Invalid subscription plan."
            },
            status=400
        )

    if not all([
        order_id,
        payment_id,
        signature
    ]):

        return JsonResponse(
            {
                "status": "failed",
                "error": "Missing payment fields."
            },
            status=400
        )

    expected = hmac.new(

        KEY_SECRET.encode(),

        f"{order_id}|{payment_id}".encode(),

        hashlib.sha256

    ).hexdigest()

    if not hmac.compare_digest(
        expected,
        signature
    ):

        return JsonResponse(
            {
                "status": "failed",
                "error": "Invalid signature."
            },
            status=400
        )

    try:

        order = get_razorpay_client().order.fetch(
            order_id
        )

    except Exception as exc:

        logger.exception(
            "AUTHENTICATED RAZORPAY VERIFICATION FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "status": "failed",
                "error": "Unable to verify Razorpay order."
            },
            status=502
        )

    notes = order.get("notes") or {}

    order_matches_request = (

        order.get("amount") == PLAN_PRICES[plan]

        and order.get("currency") == "INR"

        and notes.get("product") == "ai_assistant"

        and notes.get("plan") == f"{plan}_30_days"

        and notes.get("user_id") == str(request.user.id)

        and notes.get("organisation_id") == str(organisation.id)

        and notes.get("quota_id") == str(quota.id)

    )

    if not order_matches_request:

        return JsonResponse(
            {
                "status": "failed",
                "error": "Payment order does not match this plan or account."
            },
            status=400
        )

    try:

        if plan in PAID_PLANS:

            activate_paid_plan(
                quota,
                plan,
                payment_id
            )

        elif plan == "pro":

            activate_pro_plan(
                quota,
                payment_id
            )

        else:

            return JsonResponse(
                {
                    "status": "failed",
                    "error": "Invalid subscription plan."
                },
                status=400
            )

    except Exception as exc:

        logger.exception(
            "SUBSCRIPTION ACTIVATION FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "status": "failed",
                "error": "Unable to activate subscription."
            },
            status=500
        )

    return JsonResponse({

        "status": "success",

        "plan": plan,

    })


# ==================================================
# PUBLIC SUBSCRIPTION CHECKOUT
# ==================================================


# --------------------------------------------------
# PUBLIC CREATE ORDER
# --------------------------------------------------

@csrf_exempt
@require_POST
def create_public_order(request):

    if not KEY_ID or not KEY_SECRET:

        logger.error(
            "PUBLIC CHECKOUT: Razorpay credentials are missing."
        )

        return JsonResponse(
            {
                "error": "Payment gateway is not configured."
            },
            status=503
        )

    payload = parse_json_body(request)

    if payload is None:

        return JsonResponse(
            {
                "error": "Invalid request data."
            },
            status=400
        )

    email = str(
        payload.get("email", "")
    ).strip().lower()

    plan = str(
        payload.get("plan", "")
    ).lower().strip()

    try:

        validate_email(email)

    except ValidationError:

        return JsonResponse(
            {
                "error": "Please enter a valid email address."
            },
            status=400
        )

    if plan not in PAID_PLANS:

        return JsonResponse(
            {
                "error": "Invalid subscription plan."
            },
            status=400
        )

    plan_details = PAID_PLANS[plan]

    amount = plan_details["amount"]

    # ----------------------------------------------
    # STEP 1: CREATE RAZORPAY ORDER
    # ----------------------------------------------

    try:

        client = get_razorpay_client()

        order = client.order.create({

            "amount": amount,

            "currency": "INR",

            "payment_capture": 1,

            "notes": {

                "product": "auron_cfo_copilot",

                "plan": plan,

                "customer_email": email,

                "purchase_type": "public_subscription",

            }

        })

    except Exception as exc:

        logger.exception(
            "PUBLIC RAZORPAY ORDER API FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "error": "Unable to create payment order. Please try again."
            },
            status=500
        )

    # ----------------------------------------------
    # STEP 2: SAVE PURCHASE IN DATABASE
    # ----------------------------------------------

    try:

        purchase = SubscriptionPurchase.objects.create(

            customer_email=email,

            plan=plan,

            amount=amount,

            razorpay_order_id=order["id"],

            payment_status="created",

        )

    except Exception as exc:

        logger.exception(
            "PUBLIC SUBSCRIPTION DATABASE SAVE FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "error": "Unable to save subscription purchase."
            },
            status=500
        )

    return JsonResponse({

        "purchase_id": str(purchase.id),

        "order_id": order["id"],

        "amount": amount,

        "currency": "INR",

        "key_id": KEY_ID,

        "plan": plan,

        "email": email,

    })


# --------------------------------------------------
# PUBLIC PAYMENT VERIFICATION
# --------------------------------------------------

@csrf_exempt
@require_POST
def verify_public_payment(request):

    if not KEY_ID or not KEY_SECRET:

        logger.error(
            "PUBLIC PAYMENT VERIFICATION: Razorpay credentials missing."
        )

        return JsonResponse(
            {
                "error": "Payment gateway is not configured."
            },
            status=503
        )

    payload = parse_json_body(request)

    if payload is None:

        return JsonResponse(
            {
                "error": "Invalid request data."
            },
            status=400
        )

    order_id = str(
        payload.get("razorpay_order_id", "")
    ).strip()

    payment_id = str(
        payload.get("razorpay_payment_id", "")
    ).strip()

    signature = str(
        payload.get("razorpay_signature", "")
    ).strip()

    if not all([
        order_id,
        payment_id,
        signature
    ]):

        return JsonResponse(
            {
                "error": "Missing payment verification details."
            },
            status=400
        )

    expected_signature = hmac.new(

        KEY_SECRET.encode(),

        f"{order_id}|{payment_id}".encode(),

        hashlib.sha256

    ).hexdigest()

    if not hmac.compare_digest(
        expected_signature,
        signature
    ):

        return JsonResponse(
            {
                "error": "Payment signature verification failed."
            },
            status=400
        )

    purchase = get_object_or_404(
        SubscriptionPurchase,
        razorpay_order_id=order_id
    )

    try:

        client = get_razorpay_client()

        payment = client.payment.fetch(
            payment_id
        )

    except Exception as exc:

        logger.exception(
            "PUBLIC RAZORPAY PAYMENT FETCH FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "error": "Unable to verify payment with payment gateway."
            },
            status=502
        )

    if payment.get("order_id") != order_id:

        return JsonResponse(
            {
                "error": "Payment does not match the original order."
            },
            status=400
        )

    if payment.get("status") != "captured":

        return JsonResponse(
            {
                "error": "Payment has not been captured."
            },
            status=400
        )

    if payment.get("amount") != purchase.amount:

        return JsonResponse(
            {
                "error": "Payment amount does not match the order."
            },
            status=400
        )

    if payment.get("currency") != "INR":

        return JsonResponse(
            {
                "error": "Invalid payment currency."
            },
            status=400
        )

    if payment.get("id") != payment_id:

        return JsonResponse(
            {
                "error": "Invalid payment reference."
            },
            status=400
        )

    # ----------------------------------------------
    # UPDATE PURCHASE SAFELY
    # ----------------------------------------------

    try:

        with transaction.atomic():

            locked_purchase = (
                SubscriptionPurchase.objects
                .select_for_update()
                .get(id=purchase.id)
            )

            if locked_purchase.payment_status in [
                "paid",
                "registered",
            ]:

                if locked_purchase.razorpay_payment_id != payment_id:

                    return JsonResponse(
                        {
                            "error": "This order has already been processed."
                        },
                        status=409
                    )

            elif locked_purchase.payment_status != "created":

                return JsonResponse(
                    {
                        "error": "This purchase cannot be processed."
                    },
                    status=400
                )

            else:

                locked_purchase.payment_status = "paid"

                locked_purchase.razorpay_payment_id = payment_id

                locked_purchase.registration_token_expires_at = (
                    timezone.now() + timedelta(hours=24)
                )

                locked_purchase.save(
                    update_fields=[
                        "payment_status",
                        "razorpay_payment_id",
                        "registration_token_expires_at",
                        "updated_at",
                    ]
                )

    except Exception as exc:

        logger.exception(
            "PUBLIC PAYMENT DATABASE UPDATE FAILED: %s",
            type(exc).__name__
        )

        return JsonResponse(
            {
                "error": "Payment was received but could not be recorded. Contact support."
            },
            status=500
        )

    purchase.refresh_from_db()

    # ----------------------------------------------
    # REGISTRATION URL
    # ----------------------------------------------

    registration_url = (
        f"{settings.FRONTEND_URL.rstrip('/')}"
        f"/register?token={purchase.registration_token}"
    )

    email_sent = False

    # ----------------------------------------------
    # SEND REGISTRATION EMAIL USING RESEND
    # ----------------------------------------------

    try:

        email_sent = send_registration_email(
            recipient_email=purchase.customer_email,
            plan=purchase.plan,
            registration_url=registration_url,
        )

    except Exception as exc:

        logger.exception(
            "REGISTRATION EMAIL DELIVERY FAILED: %s",
            type(exc).__name__
        )

    # ----------------------------------------------
    # FINAL RESPONSE
    # ----------------------------------------------

    response_data = {

        "status": "success",

        "payment_verified": True,

        "email_sent": email_sent,

        "plan": purchase.plan,

    }

    if email_sent:

        response_data["message"] = (
            "Payment verified successfully. "
            "Registration email sent."
        )

    else:

        response_data["message"] = (
            "Payment verified successfully, but email delivery failed."
        )
        response_data["registration_url"] = registration_url
        response_data["message"] += (
            " Use the secure registration link to continue."
        )

    return JsonResponse(response_data)
