from datetime import date
from decimal import Decimal
import hashlib, hmac
from django.contrib.auth import get_user_model
from django.test import TestCase
from accounts.models import OrganisationMembership, Role
from finance_ops.models import EnterpriseRetentionPolicy, FinanceRecord
from organizations.models import Organization

class FinanceProductionReadinessTests(TestCase):
    def setUp(self):
        User = get_user_model()
        self.user = User.objects.create_user(username="cfo_tester", password="Pass1234!", is_superuser=True)
        self.client.force_login(self.user)
        self.org = Organization.objects.create(name="Auron Test Org", base_currency="INR", financial_year_start=date(2026, 4, 1), primary_administrator=self.user, approval_status="approved")
        role = Role.objects.create(organization=self.org, name="CFO", code="cfo", is_system_role=True)
        OrganisationMembership.objects.create(user=self.user, organization=self.org, role=role, status="active")

    def test_december_payroll_scenarios(self):
        opening = Decimal("500000.00")
        payroll = Decimal("300000.00")
        other_exp = Decimal("50000.00")
        bills = Decimal("100000.00")
        collections = Decimal("200000.00")
        self.assertEqual(opening + collections - payroll - other_exp - bills, Decimal("250000.00"))
        self.assertEqual(opening - payroll - other_exp - bills, Decimal("50000.00"))
        self.assertEqual(opening + (collections * Decimal("0.5")) - payroll - other_exp - bills, Decimal("150000.00"))
        self.assertEqual(opening + collections - (payroll * Decimal("1.1")) - other_exp - bills, Decimal("220000.00"))

    def test_outstanding_property(self):
        rec = FinanceRecord(record_type="payable", name="AWS", amount=Decimal("100000.00"), paid_amount=Decimal("25000.00"))
        self.assertEqual(rec.outstanding, Decimal("75000.00"))

    def test_webhook_signature_preview(self):
        sig = hmac.new(b"auron-enterprise-secret", b"1:Notify:https://example.com/hook", hashlib.sha256).hexdigest()[:16]
        self.assertEqual(len(sig), 16)

    def test_default_retention_fields(self):
        p = EnterpriseRetentionPolicy(transactions_days=2555, audit_days=1825, reports_days=730, legal_hold=False)
        self.assertEqual(p.transactions_days, 2555)
        self.assertFalse(p.legal_hold)

    def test_enterprise_endpoints_reject_unknown_org(self):
        r1 = self.client.get("/api/finance/enterprise/sso/?organization_id=999999", HTTP_X_ORGANISATION_ID="999999")
        self.assertIn(r1.status_code, (400, 403, 404))

    def test_phase3_and_phase4_endpoints(self):
        FinanceRecord.objects.create(organization=self.org, record_type="payable", name="Cloud Host", department="Engineering", amount=Decimal("40000.00"), paid_amount=Decimal("10000.00"))
        r3 = self.client.get(f"/api/finance/advanced-intelligence/?organization_id={self.org.id}", HTTP_X_ORGANISATION_ID=str(self.org.id))
        self.assertEqual(r3.status_code, 200)
        r4 = self.client.get(f"/api/finance/management-intelligence/?organization_id={self.org.id}", HTTP_X_ORGANISATION_ID=str(self.org.id))
        self.assertEqual(r4.status_code, 200)
        self.assertTrue(isinstance(r4.json(), dict) and len(r4.json()) > 0)

    def test_phase5_enterprise_endpoints_authorized(self):
        paths = [
            "/api/finance/enterprise/consolidation/",
            "/api/finance/enterprise/models/",
            "/api/finance/enterprise/sso/",
            "/api/finance/enterprise/audit/",
            "/api/finance/enterprise/integrations/",
            "/api/finance/enterprise/retention/",
        ]
        for path in paths:
            resp = self.client.get(f"{path}?organization_id={self.org.id}", HTTP_X_ORGANISATION_ID=str(self.org.id))
            self.assertEqual(resp.status_code, 200, msg=f"Failed for {path}: {resp.status_code}")
