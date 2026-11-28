import React, { useEffect, useState } from "react";
import { apiRequest } from "../auth/AuthService";
export default function EnterprisePanel({ organizationId, money, currency, Panel, Stat, refreshKey = 0 }) {
  const [d, setD] = useState(null);
  const [err, setErr] = useState("");
  useEffect(function () {
    let ok = true; if (!organizationId) return;
    const h = { headers: { "X-Organisation-ID": String(organizationId) } };
    const q = "organization_id=" + encodeURIComponent(organizationId);
    Promise.all([apiRequest("/finance/enterprise/consolidation/?" + q, h), apiRequest("/finance/enterprise/models/?" + q, h), apiRequest("/finance/enterprise/sso/?" + q, h), apiRequest("/finance/enterprise/retention/?" + q, h)]).then(function (r) { if (ok) setD({ c: r[0], m: r[1], s: r[2] ? r[2].sso : null, r: r[3] ? r[3].retention : null }); }).catch(function (e) { if (ok) setErr((e && e.message) || "Failed to load enterprise data."); });
    return function () { ok = false; };
  }, [organizationId, refreshKey]);
  if (!organizationId || !d || !d.c) return err ? React.createElement(Panel, { title: "Enterprise Controls" }, React.createElement("p", { className: "fm-warning" }, err)) : null;
  const t = d.c.consolidated_totals || {};
  return React.createElement(Panel, { title: "Enterprise Consolidation and Governance" }, React.createElement("div", { className: "fm-kpi-grid" }, React.createElement(Stat, { label: "Consolidated Rev", value: money(t.revenue, currency), note: ((d.c.entities || []).length) + " entities" }), React.createElement(Stat, { label: "Consolidated Exp", value: money(t.expense, currency), note: "Branches: " + ((d.c.branches || []).length) }), React.createElement(Stat, { label: "SSO Status", value: d.s && d.s.enabled ? "Enabled" : "Disabled", note: (d.s && d.s.provider) || "oidc" }), React.createElement(Stat, { label: "Legal Hold", value: d.r && d.r.legal_hold ? "Active" : "Off", note: "Retention: " + ((d.r && d.r.transactions_days) || 2555) + "d" })), React.createElement("p", { className: "fm-muted" }, "Custom models active: " + ((d.m && d.m.models) ? d.m.models.length : 0)));
}
