import { useState } from "react";
import { Link } from "react-router-dom";

const API_BASE = (
  import.meta.env.VITE_API_URL ||
  `http://${window.location.hostname}:8000/api`
).replace(/\/$/, "");

const BUSINESS_TYPES = [
  "SME / Growing Business",
  "Startup",
  "Technology / Software",
  "Retail & Wholesale",
  "Manufacturing",
  "Service / Agency / Consulting",
  "Multi-branch Business",
];

const TEAM_SIZES = [
  "1 - 10 employees",
  "11 - 50 employees",
  "51 - 200 employees",
  "200+ employees",
];

const CFO_FOCUS_OPTIONS = [
  "Full Financial Intelligence Platform",
  "7 / 30 / 60 / 90-Day Cash-Flow Forecasting",
  "Payroll Affordability & Expense Control",
  "Accounts Receivable & Payable Ageing",
  "Budget vs Actual & What-if Simulator",
  "AI CFO Assistant & Executive Reports",
];

export default function DemoRequestForm() {
  const [form, setForm] = useState({
    company_name: "",
    owner_email: "",
    full_name: "",
    business_type: "SME / Growing Business",
    team_size: "11 - 50 employees",
    primary_focus: "Full Financial Intelligence Platform",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [popupData, setPopupData] = useState(null);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const payload = {
        ...form,
        business_email: form.owner_email,
      };
      const response = await fetch(`${API_BASE}/organizations/demo-requests/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        const firstErr =
          data?.message ||
          data?.error ||
          Object.values(data || {})?.[0]?.[0] ||
          "Unable to submit demo request.";
        throw new Error(firstErr);
      }

      setPopupData({
        message:
          data?.message ||
          "Your demo request is waiting for admin approval. If approved, you will receive a secure email link to set up your workspace.",
        email: form.owner_email,
        company: form.company_name,
      });

      setForm({
        company_name: "",
        owner_email: "",
        full_name: "",
        business_type: "SME / Growing Business",
        team_size: "11 - 50 employees",
        primary_focus: "Full Financial Intelligence Platform",
        notes: "",
      });
    } catch (err) {
      setError(err?.message || "Unable to submit demo request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="lp-demo-section">
      <div className="lp-demo-grid">
        <div className="lp-demo-copy">
          <div className="lp-eyebrow">
            <i /> LIVE PRODUCT WALKTHROUGH
          </div>
          <h1>
            See Auron CFO Copilot
            <br />
            <em>in action.</em>
          </h1>
          <p>
            A 30-minute walkthrough tailored to how your finance team tracks
            cash, payroll affordability, receivables, and 7–90 day forecasts.
          </p>

          <div className="lp-demo-highlights">
            <div>
              <span>01</span>
              <b>Unified cash &amp; runway view</b>
              <small>Opening cash, expected collections, payroll &amp; bills.</small>
            </div>
            <div>
              <span>02</span>
              <b>Isolated what-if simulator</b>
              <small>Test 14-day collection delays without touching actuals.</small>
            </div>
            <div>
              <span>03</span>
              <b>Grounded AI CFO assistant</b>
              <small>Ask natural-language questions backed by ledger data.</small>
            </div>
          </div>
        </div>

        <div className="lp-demo-card">
          <h2>Request a free demo</h2>
          <p className="lp-demo-sub">
            Share your company details and our team will set up your demo
            workspace.
          </p>

          {error && (
            <div role="alert" className="lp-demo-error">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="lp-demo-form">
            <div>
              <label htmlFor="demo-company">
                Company name <span>*</span>
              </label>
              <input
                id="demo-company"
                type="text"
                required
                placeholder="Acme Pvt Ltd"
                value={form.company_name}
                onChange={(e) => updateField("company_name", e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="demo-owner-email">
                Owner email <span>*</span>
              </label>
              <input
                id="demo-owner-email"
                type="email"
                required
                placeholder="owner@company.com"
                value={form.owner_email}
                onChange={(e) => updateField("owner_email", e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="demo-full-name">
                Full name <span>*</span>
              </label>
              <input
                id="demo-full-name"
                type="text"
                required
                placeholder="Priya Sharma"
                value={form.full_name}
                onChange={(e) => updateField("full_name", e.target.value)}
              />
            </div>

            <div className="lp-demo-row">
              <div>
                <label htmlFor="demo-biz-type">Business type</label>
                <select
                  id="demo-biz-type"
                  value={form.business_type}
                  onChange={(e) => updateField("business_type", e.target.value)}
                >
                  {BUSINESS_TYPES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="demo-team-size">Team size</label>
                <select
                  id="demo-team-size"
                  value={form.team_size}
                  onChange={(e) => updateField("team_size", e.target.value)}
                >
                  {TEAM_SIZES.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="demo-focus">Primary CFO focus</label>
              <select
                id="demo-focus"
                value={form.primary_focus}
                onChange={(e) => updateField("primary_focus", e.target.value)}
              >
                {CFO_FOCUS_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="demo-notes">
                Anything specific you want to see? (optional)
              </label>
              <textarea
                id="demo-notes"
                rows={2}
                placeholder="e.g., December payroll affordability, 30-day cash forecast, CSV bank imports..."
                value={form.notes}
                onChange={(e) => updateField("notes", e.target.value)}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="lp-button primary lp-demo-submit"
            >
              {submitting ? "Submitting Request..." : "Book Demo →"}
            </button>
          </form>

          <div className="lp-demo-foot">
            Want to set up right away?{" "}
            <Link to="/pricing">View Plans &amp; Pricing →</Link>
          </div>
        </div>
      </div>

      {popupData && (
        <div role="dialog" aria-modal="true" className="lp-checkout-overlay">
          <div className="lp-checkout-modal" style={{ textAlign: "center" }}>
            <div className="lp-demo-success-icon">✓</div>
            <h2>Request Application Submitted</h2>
            <p>{popupData.message}</p>
            <div className="lp-demo-success-meta">
              <strong>{popupData.company}</strong> &middot; {popupData.email}
              <br />
              Status: <strong>Pending Admin Approval</strong>
            </div>
            <button
              type="button"
              onClick={() => setPopupData(null)}
              className="lp-button primary"
              style={{ width: "100%" }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
