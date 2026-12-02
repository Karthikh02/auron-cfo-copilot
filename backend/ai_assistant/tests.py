import hashlib
import hmac
import json
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.test import RequestFactory, SimpleTestCase
from django.utils import timezone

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
        quota = SimpleNamespace(
            plan="free",
            questions_used=9,
            question_limit=10,
            free_reset_at=None,
            save=Mock(),
        )

        with patch("ai_assistant.billing.timezone.now", return_value=now):
            record_question_usage(quota)

        self.assertEqual(quota.questions_used, 10)
        self.assertEqual(quota.free_reset_at, now + FREE_QUESTION_COOLDOWN)
        self.assertFalse(can_ask_question(quota))
        quota.save.assert_called_once_with(
            update_fields=["questions_used", "free_reset_at"]
        )

    def test_expired_cooldown_resets_free_usage(self):
        now = timezone.now()
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=now - timedelta(seconds=1),
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.AIQuota.objects.get_or_create",
                return_value=(quota, False),
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            result = get_or_create_quota(user=object(), organisation=object())

        self.assertIs(result, quota)
        self.assertEqual(quota.questions_used, 0)
        self.assertEqual(quota.question_limit, 10)
        self.assertIsNone(quota.free_reset_at)
        self.assertTrue(can_ask_question(quota))
        quota.save.assert_called_once_with(
            update_fields=[
                "questions_used",
                "question_limit",
                "free_reset_at",
            ]
        )

    def test_active_cooldown_does_not_reset_usage(self):
        now = timezone.now()
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=now + FREE_QUESTION_COOLDOWN,
            save=Mock(),
        )

        with (
            patch(
                "ai_assistant.billing.AIQuota.objects.get_or_create",
                return_value=(quota, False),
            ),
            patch("ai_assistant.billing.timezone.now", return_value=now),
        ):
            get_or_create_quota(user=object(), organisation=object())

        self.assertEqual(quota.questions_used, 10)
        quota.save.assert_not_called()

    def test_existing_exhausted_quota_gets_a_cooldown(self):
        now = timezone.now()
        quota = SimpleNamespace(
            plan="free",
            questions_used=10,
            question_limit=10,
            free_reset_at=None,
            save=Mock(),
        )

        with (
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
