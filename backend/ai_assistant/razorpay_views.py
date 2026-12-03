
import os
import hmac
import hashlib
import json
import logging

from datetime import timedelta
from pathlib import Path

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

from accounts.models import OrganisationMembership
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

    _, quota, err = _get_org_and_quota(request)

    if err:
        return err

    return JsonResponse({

        "plan": quota.plan,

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
    # SEND REGISTRATION EMAIL
    # ----------------------------------------------

    try:

        email_count = send_mail(

            subject="Complete Your Auron CFO Copilot Registration",

            message=(

                f"Hello,\n\n"

                f"Your payment for the Auron CFO Copilot "

                f"{purchase.plan.title()} plan has been verified.\n\n"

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

            ),

            from_email=settings.DEFAULT_FROM_EMAIL,

            recipient_list=[
                purchase.customer_email
            ],

            fail_silently=False,

        )

        email_sent = email_count > 0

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

        # Return registration URL only in Razorpay Test Mode
        if KEY_ID.startswith("rzp_test_"):

            response_data["registration_url"] = registration_url

            response_data["message"] += (
                " Use the registration link provided for testing."
            )

    return JsonResponse(response_data)
