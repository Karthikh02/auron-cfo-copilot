import React, { useEffect, useState } from "react";
import { apiRequest } from "../auth/AuthService";

export default function ManagementIntelligencePanel({ organizationId, money, currency, Panel, Stat, refreshKey = 0 }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => {
    let active = true;
    if (!organizationId) return;
    setLoading(true); setErr("");
    apiRequest(`/finance/management-intelligence/?organization_id=${encodeURIComponent(organizationId)}`, { headers: { "X-Organisation-ID": String(organizationId) } })
      .then((res) => { if (active) setData(res || null); })
      .catch((e) => { if (active) setErr(e?.message || "Failed to load."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [organizationId, refreshKey]);
  if (!organizationId) return null;
  if (!data) return React.createElement(Panel, { title: "AI Management Intelligence" }, loading ? React.createElement("p", { className: "fm-muted" }, "Loading management intelligence...") : React.createElement("p", { className: "fm-warning" }, err || "No management intelligence available."));
  const s = data.management_summary || {}, c = data.monthly_commentary || {}, sc = data.assumption_comparisons || {};
  return React.createElement(Panel, { title: "AI Management Intelligence" }, React.createElement("p", { className: "fm-muted" }, React.createElement("strong", null, "Summary: "), s.headline), React.createElement("p", { className: "fm-muted" }, React.createElement("strong", null, "Commentary: "), c.narrative), React.createElement("div", { className: "fm-kpi-grid" }, React.createElement(Stat, { label: "Base Net", value: money(sc?.base?.net, currency), note: "Baseline" }), React.createElement(Stat, { label: "Conservative Net", value: money(sc?.conservative?.net, currency), note: "Downside" }), React.createElement(Stat, { label: "Growth Net", value: money(sc?.growth?.net, currency), note: "Upside" })), data.nl_report && React.createElement("pre", { className: "fm-muted", style: { whiteSpace: "pre-wrap" } }, data.nl_report));
}
