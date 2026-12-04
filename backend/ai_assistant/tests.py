import hashlib
import hmac
import json
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.contrib.auth import get_user_model
from django.test import RequestFactory, SimpleTestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from .models import SubscriptionPurchase
from . import razorpay_views
from .billing import (
    FREE_QUESTION_COOLDOWN,
    can_ask_question,
    get_or_create_quota,
    record_question_usage,
)


class FreeQuestionCooldownTests(SimpleTestCase):
    def test_tenth_successful_question_starts_four_hour_cooldown(self):
        now = timezone.now()
        organisation = object()
        org_subscription = SimpleNamespace(
            ai_questions_used=9,
            save=Mock(),
        )
        quota = SimpleNamespace(
            plan="free",
            questions_used=9,
            question_limit=10,
            free_reset_at=None,
            organisation=organisation,
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.get_or_create_org_subscription",
                return_value=org_subscription,
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            record_question_usage(quota)

        self.assertEqual(org_subscription.ai_questions_used, 10)
        org_subscription.save.assert_called_once_with(
            update_fields=["ai_questions_used"]
        )
        self.assertEqual(quota.questions_used, 10)
        self.assertEqual(quota.free_reset_at, now + FREE_QUESTION_COOLDOWN)
        self.assertFalse(can_ask_question(quota))
        quota.save.assert_called_once_with(
            update_fields=["questions_used", "free_reset_at"]
        )

    def test_expired_cooldown_resets_free_usage(self):
        now = timezone.now()
        org_subscription = SimpleNamespace(
            plan="free",
            ai_questions_used=10,
            expires_at=None,
            save=Mock(),
        )
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=now - timedelta(seconds=1),
            subscription_expiry=None,
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.get_or_create_org_subscription",
                return_value=org_subscription,
            ),
            patch(
                "ai_assistant.billing.AIQuota.objects.get_or_create",
                return_value=(quota, False),
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            result = get_or_create_quota(user=object(), organisation=object())

        self.assertIs(result, quota)
        self.assertEqual(org_subscription.ai_questions_used, 0)
        org_subscription.save.assert_called_once_with(
            update_fields=["ai_questions_used"]
        )
        self.assertEqual(quota.questions_used, 0)
        self.assertEqual(quota.question_limit, 10)
        self.assertIsNone(quota.free_reset_at)
        self.assertTrue(can_ask_question(quota))
        quota.save.assert_called_once_with(
            update_fields=[
                "questions_used",
                "free_reset_at",
            ]
        )

    def test_active_cooldown_does_not_reset_usage(self):
        now = timezone.now()
        org_subscription = SimpleNamespace(
            plan="free",
            ai_questions_used=10,
            expires_at=None,
            save=Mock(),
        )
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=now + FREE_QUESTION_COOLDOWN,
            subscription_expiry=None,
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.get_or_create_org_subscription",
                return_value=org_subscription,
            ),
            patch(
                "ai_assistant.billing.AIQuota.objects.get_or_create",
                return_value=(quota, False),
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            get_or_create_quota(user=object(), organisation=object())

        self.assertEqual(quota.questions_used, 10)
        org_subscription.save.assert_not_called()
        quota.save.assert_not_called()

    def test_existing_exhausted_quota_gets_a_cooldown(self):
        now = timezone.now()
        org_subscription = SimpleNamespace(
            plan="free",
            ai_questions_used=10,
            expires_at=None,
            save=Mock(),
        )
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=None,
            subscription_expiry=None,
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.get_or_create_org_subscription",
                return_value=org_subscription,
            ),
            patch(
                "ai_assistant.billing.AIQuota.objects.get_or_create",
                return_value=(quota, False),
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            get_or_create_quota(user=object(), organisation=object())

        self.assertEqual(quota.free_reset_at, now + FREE_QUESTION_COOLDOWN)
        quota.save.assert_called_once_with(update_fields=["free_reset_at"])


class ProCheckoutPriceTests(SimpleTestCase):
    def setUp(self):
        self.factory = RequestFactory()
        self.organization = SimpleNamespace(id=34)
        self.quota = SimpleNamespace(id="quota-1")
        self.user = SimpleNamespace(id=12)

    def test_create_order_uses_server_configured_pro_price(self):
        request = self.factory.post(
            "/api/ai/billing/create-order/",
            data=json.dumps({"plan": "pro", "amount": 100}),
            content_type="application/json",
        )
        request.user = self.user

        client = Mock()
        client.order.create.return_value = {
            "id": "order_1",
            "amount": razorpay_views.PLAN_PRICES["pro"],
            "currency": "INR",
        }

        with (
            patch.object(razorpay_views, "KEY_ID", "rzp_test_key"),
            patch.object(razorpay_views, "KEY_SECRET", "test_secret"),
            patch.object(
                razorpay_views,
                "_get_org_and_quota",
                return_value=(self.organization, self.quota, None),
            ),
            patch.object(
                razorpay_views,
                "get_razorpay_client",
                return_value=client,
            ),
        ):
            response = razorpay_views.create_order(request)

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            client.order.create.call_args.args[0]["amount"],
            razorpay_views.PLAN_PRICES["pro"],
        )

    def test_verify_rejects_order_with_wrong_amount(self):
        order_id = "order_1"
        payment_id = "payment_1"
        secret = "test_secret"
        signature = hmac.new(
            secret.encode(),
            f"{order_id}|{payment_id}".encode(),
            hashlib.sha256,
        ).hexdigest()
        request = self.factory.post(
            "/api/ai/billing/verify-payment/",
            data=json.dumps({
                "plan": "pro",
                "razorpay_order_id": order_id,
                "razorpay_payment_id": payment_id,
                "razorpay_signature": signature,
            }),
            content_type="application/json",
        )
        request.user = self.user

        client = Mock()
        client.order.fetch.return_value = {
            "amount": 100,
            "currency": "INR",
            "notes": {
                "plan": "pro_30_days",
                "user_id": str(self.user.id),
                "organisation_id": str(self.organization.id),
                "quota_id": str(self.quota.id),
            },
        }

        with (
            patch.object(razorpay_views, "KEY_SECRET", secret),
            patch.object(
                razorpay_views,
                "_get_org_and_quota",
                return_value=(self.organization, self.quota, None),
            ),
            patch.object(
                razorpay_views,
                "get_razorpay_client",
                return_value=client,
            ),
            patch.object(razorpay_views, "activate_pro_plan") as activate_pro,
        ):
            response = razorpay_views.verify_payment(request)

        self.assertEqual(response.status_code, 400)
        activate_pro.assert_not_called()


class RegistrationEmailRecoveryTests(APITestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_superuser(
            username="billing-admin",
            email="billing-admin@example.com",
            password="test-password",
        )
        self.client.force_authenticate(self.admin)
        self.purchase = SubscriptionPurchase.objects.create(
            customer_email="paid-customer@example.com",
            plan="growth",
            amount=399900,
            razorpay_order_id="order-resend-registration",
            payment_status="paid",
        )

    def test_admin_can_resend_paid_registration_email_using_smtp_fallback(self):
        original_token = self.purchase.registration_token
        with (
            patch.object(razorpay_views, "RESEND_API_KEY", ""),
            patch.object(
                razorpay_views,
                "DEFAULT_FROM_EMAIL",
                "billing@example.com",
            ),
            patch.object(razorpay_views, "send_mail", return_value=1) as send_mail,
        ):
            response = self.client.post(
                f"/api/ai/billing/purchases/{self.purchase.pk}/resend-registration/",
            )

        self.assertEqual(response.status_code, 200, response.data)
        self.purchase.refresh_from_db()
        self.assertNotEqual(self.purchase.registration_token, original_token)
        self.assertEqual(self.purchase.payment_status, "paid")
        self.assertIsNotNone(self.purchase.registration_token_expires_at)
        self.assertEqual(send_mail.call_args.args[3], [self.purchase.customer_email])
        self.assertIn(
            f"/register?token={self.purchase.registration_token}",
            send_mail.call_args.args[1],
        )
