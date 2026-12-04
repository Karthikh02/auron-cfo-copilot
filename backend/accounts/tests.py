import re
import smtplib
from datetime import date, timedelta
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.core.exceptions import FieldDoesNotExist
from django.core import mail
from django.test import override_settings
from django.utils import timezone
from unittest.mock import patch
from rest_framework.test import APIClient, APITestCase

from ai_assistant.models import SubscriptionPurchase
from accounts.models import OrganisationMembership, Role
from accounts.superadmin_views import _build_registry
from organizations.models import (
    DemoAccountSetup,
    DemoRequest,
    Organization,
    OrganizationSubscription,
)
from organizations.subscriptions import get_subscription_summary


class SuperAdminModelApiTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.admin = user_model.objects.create_superuser(
            username="platform-admin",
            email="platform-admin@example.com",
            password="test-password",
        )
        self.client = APIClient()
        self.client.force_authenticate(self.admin)

    def test_catalog_uses_fields_from_registered_models(self):
        response = self.client.get("/api/accounts/superadmin/models/")

        self.assertEqual(response.status_code, 200)
        models_by_key = {
            item["key"]: item for item in response.data["models"]
        }
        self.assertIn("organizations.organizationfinancialsettings", models_by_key)
        self.assertIn("transactions.transactioncategoryhistory", models_by_key)

        opening_balance = models_by_key["organizations.openingbalance"]
        self.assertEqual(
            [field["name"] for field in opening_balance["editable_fields"]],
            ["financial_account", "opening_amount", "currency", "opening_date"],
        )
        purchase = models_by_key["ai_assistant.subscriptionpurchase"]
        self.assertEqual(purchase["status_field"], "payment_status")
        self.assertEqual(purchase["editable_fields"], [])
        subscription = models_by_key["organizations.organizationsubscription"]
        self.assertIn("organization", [field["name"] for field in subscription["editable_fields"]])

    def test_registered_model_fields_and_search_paths_exist(self):
        for model_key, config in _build_registry().items():
            model = config["model"]
            with self.subTest(model=model_key):
                for field_name in config["list_display"] + config["editable_fields"]:
                    if field_name == "organization_roles":
                        continue
                    try:
                        model._meta.get_field(field_name)
                    except FieldDoesNotExist:
                        self.assertTrue(hasattr(model, field_name), field_name)

                for search_path in config.get("search_fields", []):
                    related_model = model
                    for field_name in search_path.split("__"):
                        field = related_model._meta.get_field(field_name)
                        related_model = field.related_model
                        if related_model is None and field_name != search_path.split("__")[-1]:
                            self.fail(f"Invalid search path: {search_path}")

    def test_search_and_status_filter_return_matching_records(self):
        organization = Organization.objects.create(
            name="Northwind",
            business_type="Retail",
            industry="Commerce",
            country="US",
            base_currency="USD",
            financial_year_start=date(2026, 1, 1),
            timezone="UTC",
        )
        Organization.objects.create(
            name="Southwind",
            business_type="Retail",
            industry="Commerce",
            country="US",
            base_currency="USD",
            financial_year_start=date(2026, 1, 1),
            timezone="UTC",
            approval_status="approved",
        )

        response = self.client.get(
            "/api/accounts/superadmin/models/organizations.organization/records/",
            {"search": "North", "status": "pending", "page": "1", "page_size": "5"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(str(response.data["results"][0]["id"]), str(organization.pk))

    def test_subscription_purchase_search_uses_real_fields(self):
        purchase = SubscriptionPurchase.objects.create(
            customer_email="buyer@example.com",
            plan="starter",
            amount=1000,
            razorpay_order_id=f"order-{uuid4()}",
        )

        response = self.client.get(
            "/api/accounts/superadmin/models/ai_assistant.subscriptionpurchase/records/",
            {"search": "buyer@example.com"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["customer_email"],
            purchase.customer_email,
        )

    def test_user_records_show_and_search_organization_roles(self):
        user_model = get_user_model()
        user = user_model.objects.create_user(
            username="workspace-owner",
            email="workspace-owner@example.com",
            password="test-password",
        )
        role = Role.objects.create(
            name="Business Owner",
            code="business-owner",
            description="Workspace owner",
        )
        organization = Organization.objects.create(
            name="Role Search Workspace",
            business_type="Retail",
            industry="Commerce",
            country="US",
            base_currency="USD",
            financial_year_start=date(2026, 1, 1),
            timezone="UTC",
        )
        OrganisationMembership.objects.create(
            user=user,
            organization=organization,
            role=role,
            status="active",
        )

        response = self.client.get(
            "/api/accounts/superadmin/models/accounts.user/records/",
            {"search": "Business Owner"},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["organization_roles"],
            "Business Owner - Role Search Workspace (Active)",
        )

    def test_creating_subscription_accepts_organization_relation(self):
        organization = Organization.objects.create(
            name="Contoso",
            business_type="Retail",
            industry="Commerce",
            country="US",
            base_currency="USD",
            financial_year_start=date(2026, 1, 1),
            timezone="UTC",
        )

        response = self.client.post(
            "/api/accounts/superadmin/models/organizations.organizationsubscription/records/",
            {"organization": organization.pk, "plan": "starter", "status": "active"},
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data["organization_id"], str(organization.pk))

    def test_invalid_pagination_is_reported_as_bad_request(self):
        response = self.client.get(
            "/api/accounts/superadmin/models/organizations.organization/records/",
            {"page": "not-a-number"},
        )

        self.assertEqual(response.status_code, 400)


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="no-reply@example.com",
    FRONTEND_URL="https://app.example.com",
)
class DemoProvisioningTests(APITestCase):
    def setUp(self):
        user_model = get_user_model()
        self.admin = user_model.objects.create_superuser(
            username="demo-platform-admin",
            email="demo-platform-admin@example.com",
            password="admin-password",
        )
        self.role = Role.objects.create(
            name="Business Owner",
            code="business-owner",
            description="Workspace owner",
            is_system_role=True,
        )
        self.client = APIClient()
        self.client.force_authenticate(self.admin)
        self.demo = DemoRequest.objects.create(
            business_email="owner@example.com",
            full_name="Demo Owner",
            company_name="Example Company",
            phone_number="+1 555 0100",
            business_type="Retail",
            team_size="1 - 10 employees",
        )

    def _approve(self):
        return self.client.post(
            f"/api/organizations/demo-requests/{self.demo.pk}/approval/",
            {
                "action": "approve",
                "organization": {
                    "business_type": "Retail",
                    "industry": "Commerce",
                    "country": "US",
                    "base_currency": "USD",
                    "financial_year_start": "2026-01-01",
                    "timezone": "America/New_York",
                    "employee_count": 5,
                },
            },
            format="json",
        )

    def test_demo_records_show_workspace_setup_status(self):
        response = self.client.get(
            "/api/accounts/superadmin/models/organizations.demorequest/records/",
            {"search": self.demo.business_email},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.data["results"][0]["account_setup_status"],
            "Not provisioned",
        )

    def test_demo_workspace_model_exposes_login_email_without_password(self):
        approval = self._approve()
        self.assertEqual(approval.status_code, 200, approval.data)

        response = self.client.get(
            "/api/accounts/superadmin/models/organizations.demoaccountsetup/records/",
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["count"], 1)
        workspace = response.data["results"][0]
        self.assertEqual(workspace["login_email"], self.demo.business_email)
        self.assertEqual(workspace["access_status"], "Password setup required")
        self.assertNotIn("token", workspace)
        self.assertNotIn("password", workspace)

    def test_approval_provisions_demo_plan_and_sends_setup_link(self):
        response = self._approve()

        self.assertEqual(response.status_code, 200, response.data)
        self.demo.refresh_from_db()
        self.assertEqual(self.demo.status, "approved")

        setup = DemoAccountSetup.objects.get(demo_request=self.demo)
        self.assertTrue(setup.requires_password_setup)
        self.assertFalse(setup.user.is_active)
        self.assertFalse(setup.user.has_usable_password())
        self.assertEqual(setup.organization.approval_status, "approved")
        self.assertEqual(setup.organization.primary_administrator, setup.user)
        self.assertTrue(
            OrganizationSubscription.objects.filter(
                organization=setup.organization,
                plan="demo",
                status="active",
                expires_at__gt=timezone.now() + timedelta(days=29),
            ).exists()
        )
        subscription = get_subscription_summary(setup.organization)
        self.assertTrue(subscription["is_demo"])
        self.assertEqual(subscription["limits"]["max_users"], 3)
        self.assertEqual(subscription["limits"]["max_imports_per_month"], 10)
        self.assertEqual(subscription["limits"]["max_branches"], 1)
        self.assertEqual(subscription["limits"]["max_departments"], 3)
        self.assertEqual(subscription["limits"]["ai_question_limit"], 100)
        self.assertEqual(subscription["limits"]["max_forecast_days"], 30)
        self.assertEqual(subscription["limits"]["export_formats"], ["csv"])
        self.assertFalse(
            subscription["limits"]["owner_excluded_from_user_limit"]
        )
        self.assertEqual(
            OrganisationMembership.objects.get(
                user=setup.user,
                organization=setup.organization,
            ).status,
            "invited",
        )
        self.assertEqual(len(mail.outbox), 1)
        self.assertEqual(mail.outbox[0].to, [setup.user.email])
        self.assertIn("has been approved", mail.outbox[0].body)
        self.assertIn(
            "your 30-day auron cfo copilot demo workspace is ready",
            mail.outbox[0].body.lower(),
        )
        self.assertIn(
            f"/demo-setup/{setup.token}",
            mail.outbox[0].body,
        )
        self.assertNotIn("temporary password", mail.outbox[0].body.lower())

    def test_existing_active_demo_subscription_uses_demo_plan_limits(self):
        response = self._approve()
        self.assertEqual(response.status_code, 200, response.data)
        setup = DemoAccountSetup.objects.get(demo_request=self.demo)
        subscription = OrganizationSubscription.objects.get(
            organization=setup.organization,
        )
        for legacy_plan in ("free", "starter"):
            with self.subTest(legacy_plan=legacy_plan):
                subscription.plan = legacy_plan
                subscription.status = "active"
                subscription.save(update_fields=["plan", "status"])

                summary = get_subscription_summary(setup.organization)

                self.assertTrue(summary["is_demo"])
                self.assertEqual(summary["plan"], "demo")
                self.assertEqual(summary["limits"]["max_users"], 3)
                self.assertEqual(summary["limits"]["max_branches"], 1)
                self.assertEqual(summary["limits"]["max_departments"], 3)

    def test_setup_link_activates_password_and_membership_once(self):
        response = self._approve()
        self.assertEqual(response.status_code, 200, response.data)
        setup = DemoAccountSetup.objects.get(demo_request=self.demo)
        setup_url = f"/api/accounts/demo-setup/{setup.token}/"

        info_response = APIClient().get(setup_url)
        self.assertEqual(info_response.status_code, 200)
        self.assertTrue(info_response.data["requires_password_setup"])

        complete_response = APIClient().post(
            setup_url,
            {"password": "Strong-demo-password-2026!"},
            format="json",
        )
        self.assertEqual(complete_response.status_code, 200, complete_response.data)

        setup.user.refresh_from_db()
        setup.refresh_from_db()
        self.assertTrue(setup.user.is_active)
        self.assertTrue(setup.user.check_password("Strong-demo-password-2026!"))
        self.assertIsNotNone(setup.completed_at)
        self.assertEqual(
            OrganisationMembership.objects.get(
                user=setup.user,
                organization=setup.organization,
            ).status,
            "active",
        )

        login_client = APIClient()
        login_response = login_client.post(
            "/api/accounts/login/",
            {
                "email": setup.user.email,
                "password": "Strong-demo-password-2026!",
            },
            format="json",
        )
        self.assertEqual(login_response.status_code, 200, login_response.data)
        otp_match = re.search(r"(?m)^(\d{6})$", mail.outbox[-1].body)
        self.assertIsNotNone(otp_match)
        verify_response = login_client.post(
            "/api/accounts/login/verify-otp/",
            {
                "challenge_id": login_response.data["challenge_id"],
                "otp": otp_match.group(1),
            },
            format="json",
        )
        self.assertEqual(verify_response.status_code, 200, verify_response.data)
        self.assertEqual(
            verify_response.data["organizations"][0]["organization_id"],
            setup.organization.pk,
        )

        repeat_response = APIClient().post(
            setup_url,
            {"password": "Strong-demo-password-2026!"},
            format="json",
        )
        self.assertEqual(repeat_response.status_code, 409)

    def test_failed_setup_email_rolls_back_approval_and_workspace(self):
        with patch(
            "organizations.views.send_mail",
            side_effect=smtplib.SMTPException("mail server unavailable"),
        ):
            response = self._approve()

        self.assertEqual(response.status_code, 503)
        self.demo.refresh_from_db()
        self.assertEqual(self.demo.status, "pending")
        self.assertFalse(DemoAccountSetup.objects.filter(demo_request=self.demo).exists())
        self.assertFalse(Organization.objects.filter(name="Example Company").exists())

    def test_expired_setup_link_can_be_resent_with_a_new_token(self):
        response = self._approve()
        self.assertEqual(response.status_code, 200, response.data)
        setup = DemoAccountSetup.objects.get(demo_request=self.demo)
        expired_token = setup.token
        setup.expires_at = timezone.now() - timedelta(seconds=1)
        setup.save(update_fields=["expires_at"])

        expired_response = APIClient().post(
            f"/api/accounts/demo-setup/{expired_token}/",
            {"password": "Strong-demo-password-2026!"},
            format="json",
        )
        self.assertEqual(expired_response.status_code, 410)

        resend_response = self.client.post(
            f"/api/organizations/demo-requests/{self.demo.pk}/approval/",
            {"action": "resend_setup"},
            format="json",
        )
        self.assertEqual(resend_response.status_code, 200, resend_response.data)
        setup.refresh_from_db()
        self.assertNotEqual(setup.token, expired_token)
        self.assertEqual(len(mail.outbox), 2)

    def test_previously_approved_demo_can_be_provisioned(self):
        self.demo.status = "approved"
        self.demo.reviewed_by = self.admin
        self.demo.reviewed_at = timezone.now()
        self.demo.save(update_fields=["status", "reviewed_by", "reviewed_at"])

        response = self.client.post(
            f"/api/organizations/demo-requests/{self.demo.pk}/approval/",
            {
                "action": "provision",
                "organization": {
                    "business_type": "Retail",
                    "industry": "Commerce",
                    "country": "US",
                    "base_currency": "USD",
                    "financial_year_start": "2026-01-01",
                    "timezone": "America/New_York",
                },
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200, response.data)
        self.assertEqual(DemoRequest.objects.get(pk=self.demo.pk).status, "approved")
        self.assertTrue(DemoAccountSetup.objects.filter(demo_request=self.demo).exists())

    def test_existing_active_user_is_linked_without_resetting_password(self):
        owner = get_user_model().objects.create_user(
            username="existing-owner",
            email=self.demo.business_email,
            password="existing-password",
        )

        response = self._approve()

        self.assertEqual(response.status_code, 200, response.data)
        setup = DemoAccountSetup.objects.get(demo_request=self.demo)
        owner.refresh_from_db()
        self.assertFalse(setup.requires_password_setup)
        self.assertTrue(owner.check_password("existing-password"))
        self.assertEqual(len(mail.outbox), 1)

        complete_response = APIClient().post(
            f"/api/accounts/demo-setup/{setup.token}/",
            {},
            format="json",
        )
        self.assertEqual(complete_response.status_code, 200, complete_response.data)
        self.assertEqual(
            OrganisationMembership.objects.get(
                user=owner,
                organization=setup.organization,
            ).status,
            "active",
        )

    def test_platform_superuser_can_login_without_organization_membership(self):
        client = APIClient()
        login_response = client.post(
            "/api/accounts/login/",
            {"email": self.admin.email, "password": "admin-password"},
            format="json",
        )
        self.assertEqual(login_response.status_code, 200, login_response.data)

        otp_match = re.search(r"(?m)^(\d{6})$", mail.outbox[-1].body)
        self.assertIsNotNone(otp_match)
        verify_response = client.post(
            "/api/accounts/login/verify-otp/",
            {
                "challenge_id": login_response.data["challenge_id"],
                "otp": otp_match.group(1),
            },
            format="json",
        )
        self.assertEqual(verify_response.status_code, 200, verify_response.data)
        self.assertTrue(verify_response.data["is_superuser"])
