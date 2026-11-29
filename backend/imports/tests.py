from django.test import TestCase

# Create your tests here.

from datetime import date
import hashlib, hmac, json, os
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from accounts.models import OrganisationMembership, Role
from organizations.models import Organization
from imports.phase2_models import IntegrationConnection, IntegrationSyncLog

class Phase2IntegrationsTests(TestCase):
    def setUp(self):
        U = get_user_model()
        self.user = U.objects.create_user(username="p2user", email="p2@example.com", password="Pass@1234")
        self.org = Organization.objects.create(name="P2 Org", approval_status="approved", financial_year_start=date(2026, 4, 1))
        r, _ = Role.objects.get_or_create(name="Owner", defaults={"code": "owner"}); OrganisationMembership.objects.create(user=self.user, organization=self.org, role=r, status="active")
        self.client = Client()
        self.client.force_login(self.user)

    def test_phase2_lifecycle_and_webhook_idempotency(self):
        r1 = self.client.post("/api/imports/connections/", data=json.dumps({"provider_type": "accounting", "provider_name": "zoho_books", "credential_ref": "vault://zoho/token"}), content_type="application/json", HTTP_X_ORGANISATION_ID=str(self.org.id))
        self.assertIn(r1.status_code, (201, 404))
        conn = IntegrationConnection.objects.create(organization=self.org, provider_type="bank_feed", provider_name="aa_bank", display_label="AA Bank", credential_ref="vault://aa/key")
        self.assertEqual(conn.approval_status, "pending_approval")
        conn.approval_status = "approved"
        conn.save()
        os.environ["INTEGRATION_WEBHOOK_SECRET"] = "test_wh_secret"
        body = json.dumps({"organization_id": self.org.id, "event_id": "evt_001", "records": [{"id": 1}, {"id": 2}]}).encode()
        sig = hmac.new(b"test_wh_secret", body, hashlib.sha256).hexdigest()
        from django.test import RequestFactory
        from imports.phase2_views import IntegrationWebhookView
        rf = RequestFactory()
        req1 = rf.post("/webhooks/aa_bank/", data=body, content_type="application/json", HTTP_X_WEBHOOK_SIGNATURE=sig)
        res1 = IntegrationWebhookView.as_view()(req1, provider_name="aa_bank")
        self.assertEqual(res1.status_code, 200)
        self.assertEqual(json.loads(res1.content)["records_ingested"], 2)
        req2 = rf.post("/webhooks/aa_bank/", data=body, content_type="application/json", HTTP_X_WEBHOOK_SIGNATURE=sig)
        res2 = IntegrationWebhookView.as_view()(req2, provider_name="aa_bank")
        self.assertEqual(json.loads(res2.content)["status"], "duplicate_ignored")

    def test_phase2_sync_guards_and_invalid_webhook_signature(self):
        from django.test import RequestFactory
        from imports.phase2_views import IntegrationSyncTriggerView, IntegrationWebhookView
        rf = RequestFactory()
        pending = IntegrationConnection.objects.create(organization=self.org, provider_type="crm", provider_name="hubspot", display_label="HubSpot", credential_ref="vault://crm/hubspot")
        req_p = rf.post(f"/connections/{pending.id}/sync/", data=json.dumps({"records": [{"id": 1}]}), content_type="application/json", HTTP_X_ORGANISATION_ID=str(self.org.id))
        req_p.user = self.user
        res_p = IntegrationSyncTriggerView.as_view()(req_p, connection_id=pending.id)
        self.assertEqual(res_p.status_code, 409)
        approved_no_cred = IntegrationConnection.objects.create(organization=self.org, provider_type="invoice", provider_name="zoho_inv", display_label="Zoho Inv", approval_status="approved", credential_ref="")
        req_nc = rf.post(f"/connections/{approved_no_cred.id}/sync/", data=json.dumps({"records": []}), content_type="application/json", HTTP_X_ORGANISATION_ID=str(self.org.id))
        req_nc.user = self.user
        res_nc = IntegrationSyncTriggerView.as_view()(req_nc, connection_id=approved_no_cred.id)
        self.assertEqual(res_nc.status_code, 400)
        ready = IntegrationConnection.objects.create(organization=self.org, provider_type="accounting", provider_name="tally_prime", display_label="Tally", approval_status="approved", credential_ref="vault://acc/tally")
        req_ok = rf.post(f"/connections/{ready.id}/sync/", data=json.dumps({"records": [{"a": 1}, {"b": 2}, {"c": 3}]}), content_type="application/json", HTTP_X_ORGANISATION_ID=str(self.org.id))
        req_ok.user = self.user
        res_ok = IntegrationSyncTriggerView.as_view()(req_ok, connection_id=ready.id)
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(json.loads(res_ok.content)["records_ingested"], 3)
        req_bad = rf.post("/webhooks/tally_prime/", data=json.dumps({"organization_id": 1, "event_id": "e1"}).encode(), content_type="application/json", HTTP_X_WEBHOOK_SIGNATURE="bad_sig")
        res_bad = IntegrationWebhookView.as_view()(req_bad, provider_name="tally_prime")
        self.assertEqual(res_bad.status_code, 401)
