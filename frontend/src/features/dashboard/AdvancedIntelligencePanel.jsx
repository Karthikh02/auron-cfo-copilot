import { apiRequest } from "../auth/AuthService";
import React, { useEffect, useState } from "react";

function renderBlock(value) {
  if (!value) return <p className="text-xs text-neutral-500">No data available.</p>;
  if (Array.isArray(value)) {
    if (value.length === 0) return <p className="text-xs text-neutral-500">No items found.</p>;
    return (
      <ul className="space-y-1.5 text-xs">
        {value.map((row, idx) => (
          <li key={idx} className="rounded border border-neutral-300 bg-white px-3 py-2 text-black">
            {typeof row === "object" && row !== null ? Object.entries(row).map(([k, v]) => `${k}: ${typeof v === "object" && v !== null ? JSON.stringify(v) : v}`).join(" / ") : String(row)}
          </li>
        ))}
      </ul>
    );
  }
  if (typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length === 0) return <p className="text-xs text-neutral-500">No entries available.</p>;
    return (
      <div className="space-y-1.5 text-xs">
        {entries.map(([k, v]) => (
          <div key={k} className="rounded border border-neutral-300 bg-white px-3 py-2 text-black">
            <span className="font-semibold text-red-600">{k}:</span> {typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}
          </div>
        ))}
      </div>
    );
  }
  return <p className="text-xs text-black">{String(value)}</p>;
}

export default function AdvancedIntelligencePanel({ orgId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!orgId) return;
    let active = true;
    apiRequest(`/finance/advanced-intelligence/?organization_id=${encodeURIComponent(orgId)}`, { headers: { "X-Organisation-ID": String(orgId) } })
      .then((json) => { if (active && json) { setData(json); setError(""); } })
      .catch((err) => { if (active) setError(err.message || "Unable to load intelligence."); });
    return () => { active = false; };
  }, [orgId]);
  if (!orgId) return null;
  if (error) return <div className="rounded border border-red-600 bg-white p-3 text-xs font-medium text-red-600">{error}</div>;
  if (!data) return <div className="rounded border border-black bg-white p-3 text-xs text-black">Loading advanced intelligence...</div>;
  const blocks = [["Forecast", data.forecast], ["Payment Behaviour", data.payment_behaviour], ["Supplier Planning", data.supplier_planning], ["Profitability", data.profitability], ["Department Performance", data.department_performance], ["Anomalies", data.anomalies]];
  return (
    <div className="grid grid-cols-1 gap-4 bg-white text-black md:grid-cols-2">
      {blocks.map(([title, payload]) => (
        <section key={title} className="rounded border border-black bg-white p-4">
          <h3 className="mb-2 border-b border-red-600 pb-1 text-sm font-bold text-black">{title}</h3>
          {renderBlock(payload)}
        </section>
      ))}
    </div>
  );
}
