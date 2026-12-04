from datetime import date, timedelta
from types import SimpleNamespace
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase, override_settings

from accounts.models import OrganisationMembership, Role
from organizations.models import Organization
from organizations.subscriptions import (
    SUBSCRIPTION_PLANS,
    SubscriptionLimitError,
    check_resource_limit,
    get_plan_config,
    get_org_usage,
    get_next_plan_for_limit,
    get_subscription_summary,
    require_feature,
)
from finance_ops.export_utils import render_finance_report
from organizations.views import _send_organization_approval_email


class SubscriptionPlanUnitTests(SimpleTestCase):
    def test_plan_pricing_and_hierarchy(self):
        self.assertEqual(SUBSCRIPTION_PLANS["starter"]["monthly_price_inr"], 1499)
        self.assertEqual(SUBSCRIPTION_PLANS["growth"]["monthly_price_inr"], 3999)
        self.assertEqual(SUBSCRIPTION_PLANS["business"]["monthly_price_inr"], 9999)
        self.assertIsNone(SUBSCRIPTION_PLANS["enterprise"]["monthly_price_inr"])

        self.assertLess(
            SUBSCRIPTION_PLANS["starter"]["max_users"],
            SUBSCRIPTION_PLANS["growth"]["max_users"],
        )
        self.assertLess(
            SUBSCRIPTION_PLANS["growth"]["max_users"],
            SUBSCRIPTION_PLANS["business"]["max_users"],
        )
        self.assertEqual(SUBSCRIPTION_PLANS["starter"]["max_forecast_days"], 30)
        self.assertEqual(SUBSCRIPTION_PLANS["starter"]["max_users"], 7)
        self.assertTrue(
            SUBSCRIPTION_PLANS["starter"]["owner_excluded_from_user_limit"]
        )
        self.assertEqual(SUBSCRIPTION_PLANS["starter"]["max_branches"], 3)
        self.assertEqual(SUBSCRIPTION_PLANS["starter"]["max_departments"], 4)
        self.assertEqual(SUBSCRIPTION_PLANS["demo"]["max_users"], 3)
        self.assertFalse(
            SUBSCRIPTION_PLANS["demo"]["owner_excluded_from_user_limit"]
        )
        self.assertEqual(SUBSCRIPTION_PLANS["growth"]["max_forecast_days"], 90)
        self.assertEqual(SUBSCRIPTION_PLANS["business"]["max_forecast_days"], 365)

    def test_pro_alias_maps_to_growth(self):
        self.assertEqual(get_plan_config("pro")["key"], "growth")

    def test_limit_upgrade_recommends_first_plan_with_higher_cap(self):
        self.assertEqual(get_next_plan_for_limit("demo", "branches"), "starter")
        self.assertEqual(get_next_plan_for_limit("starter", "branches"), "business")
        self.assertEqual(get_next_plan_for_limit("starter", "imports"), "growth")

    @patch("organizations.subscriptions.get_org_usage")
    @patch("organizations.subscriptions.get_or_create_org_subscription")
    def test_demo_branch_limit_error_recommends_starter(
        self,
        mock_get_sub,
        mock_usage,
    ):
        mock_get_sub.return_value = SimpleNamespace(plan="demo", status="active")
        mock_usage.return_value = {
            "users": 1,
            "monthly_imports": 0,
            "branches": 1,
            "departments": 0,
        }

        with self.assertRaises(SubscriptionLimitError) as context:
            check_resource_limit(SimpleNamespace(id=1), "branches")

        self.assertEqual(context.exception.detail["required_plan"], "starter")
        self.assertIn("Starter", context.exception.detail["error"])

    @patch("organizations.subscriptions.get_or_create_org_subscription")
    def test_starter_blocks_growth_and_business_features(self, mock_get_sub):
        mock_get_sub.return_value = SimpleNamespace(plan="starter", status="active")
        org = SimpleNamespace(id=1, name="Starter Org")

        require_feature(org, "basic_dashboard")
        with self.assertRaises(SubscriptionLimitError) as ctx:
            require_feature(org, "simulator")
        self.assertEqual(ctx.exception.detail["required_plan"], "growth")

        with self.assertRaises(SubscriptionLimitError) as ctx2:
            require_feature(org, "custom_categories")
        self.assertEqual(ctx2.exception.detail["required_plan"], "business")

    @patch("organizations.subscriptions.get_or_create_org_subscription")
    def test_growth_allows_simulator_but_blocks_business_features(self, mock_get_sub):
        mock_get_sub.return_value = SimpleNamespace(plan="growth", status="active")
        org = SimpleNamespace(id=2, name="Growth Org")

        require_feature(org, "simulator")
        require_feature(org, "forecast_60_90")
        require_feature(org, "pdf_excel_export")

        with self.assertRaises(SubscriptionLimitError):
            require_feature(org, "advanced_intelligence")

    @patch("organizations.subscriptions.get_or_create_org_subscription")
    def test_business_allows_all_non_enterprise_features(self, mock_get_sub):
        mock_get_sub.return_value = SimpleNamespace(plan="business", status="active")
        org = SimpleNamespace(id=3, name="Business Org")

        require_feature(org, "custom_categories")
        require_feature(org, "advanced_intelligence")
        require_feature(org, "cash_runway")

        with self.assertRaises(SubscriptionLimitError):
            require_feature(org, "enterprise_features")

    @patch("organizations.subscriptions.get_org_usage")
    @patch("organizations.subscriptions.get_or_create_org_subscription")
    def test_resource_limits_enforced(self, mock_get_sub, mock_usage):
        mock_get_sub.return_value = SimpleNamespace(plan="starter", status="active")
        mock_usage.return_value = {
            "users": 7,
            "monthly_imports": 10,
            "branches": 3,
            "departments": 4,
        }
        org = SimpleNamespace(id=1, name="Starter Org")

        for limit_type in ("users", "imports", "branches", "departments"):
            with self.assertRaises(SubscriptionLimitError):
                check_resource_limit(org, limit_type)

    def test_report_exports_csv_xlsx_pdf(self):
        org = SimpleNamespace(name="Alpha Test", base_currency="INR")
        records = [
            SimpleNamespace(
                record_type="receivable",
                name="Aster Tech",
                reference="INV-1",
                document_date="2026-12-01",
                due_date="2026-12-15",
                period="2026-12",
                department="Sales",
                amount="200000.00",
                paid_amount="0.00",
                outstanding="200000.00",
                status="open",
            )
        ]

        csv_resp = render_finance_report(org, "receivable", "2026-12", "csv", records)
        self.assertEqual(csv_resp["Content-Type"], "text/csv")
        self.assertIn(b"Aster Tech", csv_resp.content)

        xlsx_resp = render_finance_report(org, "receivable", "2026-12", "xlsx", records)
        self.assertIn("spreadsheetml", xlsx_resp["Content-Type"])
        self.assertTrue(xlsx_resp.content.startswith(b"PK"))

        pdf_resp = render_finance_report(org, "receivable", "2026-12", "pdf", records)
        self.assertEqual(pdf_resp["Content-Type"], "application/pdf")
        self.assertTrue(pdf_resp.content.startswith(b"%PDF-1.4"))


class OrganizationApprovalEmailTests(SimpleTestCase):
    @override_settings(
        FRONTEND_URL="https://app.example.com/",
        DEFAULT_FROM_EMAIL="no-reply@example.com",
    )
    @patch("organizations.views.send_mail", return_value=1)
    def test_approval_email_includes_login_url_and_instructions(self, mock_send_mail):
        owner = SimpleNamespace(
            get_full_name=lambda: "Auron Owner",
            username="auron-owner",
            email="owner@example.com",
        )
        organization = SimpleNamespace(name="Auron Finance")

        sent = _send_organization_approval_email(owner, organization)

        self.assertTrue(sent)
        subject, body, from_email, recipients = mock_send_mail.call_args[0]
        self.assertEqual(subject, "Your Organization Was Approved - Auron CFO Copilot")
        self.assertEqual(from_email, "no-reply@example.com")
        self.assertEqual(recipients, ["owner@example.com"])
        self.assertIn("approved successfully", body)
        self.assertIn("Login page: https://app.example.com/login", body)
        self.assertIn("Login email: owner@example.com", body)
        self.assertIn("verification code sent to your email address", body)
        self.assertIn("password is not included", body)


class StarterTeamLimitTests(TestCase):
    def setUp(self):
        user_model = get_user_model()
        self.owner = user_model.objects.create_user(
            username="starter-owner",
            email="starter-owner@example.com",
            password="test-password",
        )
        self.organization = Organization.objects.create(
            name="Starter Team",
            business_type="Technology",
            industry="Software",
            country="US",
            base_currency="USD",
            financial_year_start=date(2026, 1, 1),
            timezone="UTC",
            primary_administrator=self.owner,
            approval_status="approved",
        )
        self.role = Role.objects.create(
            name="Starter Team Member",
            code="starter-team-member",
            is_system_role=True,
        )
        OrganisationMembership.objects.create(
            user=self.owner,
            organization=self.organization,
            role=self.role,
            status="active",
        )
        for index in range(6):
            user = user_model.objects.create_user(
                username=f"starter-member-{index}",
                email=f"starter-member-{index}@example.com",
                password="test-password",
            )
            OrganisationMembership.objects.create(
                user=user,
                organization=self.organization,
                role=self.role,
                status="active",
            )

    def test_owner_is_not_counted_against_seven_starter_team_members(self):
        summary = get_subscription_summary(self.organization)
        self.assertEqual(summary["limits"]["max_users"], 7)
        self.assertTrue(summary["limits"]["owner_excluded_from_user_limit"])
        self.assertEqual(summary["usage"]["users"], 6)
        self.assertEqual(
            get_org_usage(self.organization, exclude_owner=True)["users"],
            6,
        )
        check_resource_limit(self.organization, "users")

        user_model = get_user_model()
        seventh_member = user_model.objects.create_user(
            username="starter-member-6",
            email="starter-member-6@example.com",
            password="test-password",
        )
        OrganisationMembership.objects.create(
            user=seventh_member,
            organization=self.organization,
            role=self.role,
            status="active",
        )

        with self.assertRaises(SubscriptionLimitError) as context:
            check_resource_limit(self.organization, "users")

        self.assertEqual(int(context.exception.detail["used"]), 7)
        self.assertEqual(int(context.exception.detail["limit"]), 7)
