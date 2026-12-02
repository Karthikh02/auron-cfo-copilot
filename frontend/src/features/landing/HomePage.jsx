import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./HomePage.css";

const contact = "https://alphaauron.com/contact";

const scenarios = {
  base: {
    label: "Base case",
    health: 92,
    runway: "14.4 mo",
    aiPrompt: "Show 30-day liquidity and top receivables",
    aiReply: "Net buffer remains healthy across the four-week outlook.",
    bars: [
      { label: "W1", inflow: 68, outflow: 44 },
      { label: "W2", inflow: 82, outflow: 52 },
      { label: "W3", inflow: 61, outflow: 69 },
      { label: "W4", inflow: 94, outflow: 48 },
    ],
  },
  growth: {
    label: "Growth +20%",
    health: 96,
    runway: "17.8 mo",
    aiPrompt: "Model stronger collections this cycle",
    aiReply: "Higher collections expand the projected hiring and cloud buffer.",
    bars: [
      { label: "W1", inflow: 78, outflow: 46 },
      { label: "W2", inflow: 95, outflow: 55 },
      { label: "W3", inflow: 76, outflow: 66 },
      { label: "W4", inflow: 100, outflow: 50 },
    ],
  },
  stress: {
    label: "Stress test",
    health: 74,
    runway: "9.6 mo",
    aiPrompt: "Test a 14-day invoice delay and vendor spike",
    aiReply: "A mid-period cash dip appears; review timing and non-critical spend.",
    bars: [
      { label: "W1", inflow: 52, outflow: 48 },
      { label: "W2", inflow: 45, outflow: 62 },
      { label: "W3", inflow: 39, outflow: 84 },
      { label: "W4", inflow: 72, outflow: 54 },
    ],
  },
};

const horizonFactors = {
  "07": { tag: "7D", cash: "₹5,42,000", delta: "+8.4%" },
  "30": { tag: "30D", cash: "₹6,85,000", delta: "+16.2%" },
  "60": { tag: "60D", cash: "₹8,10,000", delta: "+24.5%" },
  "90": { tag: "90D", cash: "₹10,25,000", delta: "+31.8%" },
};

const dashboardViews = {
  cashflow: {
    label: "Cash & forecast",
    summary:
      "Opening cash + expected inflows − payroll − bills = projected closing cash.",
    kpis: [
      ["OPENING CASH", "₹5,00,000", "Bank and cash accounts"],
      ["EXPECTED INFLOWS", "₹2,00,000", "Scheduled collections"],
      ["PAYROLL & BILLS", "₹4,50,000", "Known obligations"],
      ["PROJECTED CLOSING", "₹2,50,000", "Assumptions disclosed"],
    ],
    series: [
      { label: "7D", height: 52 },
      { label: "30D", height: 74 },
      { label: "60D", height: 85 },
      { label: "90D", height: 96 },
    ],
  },
  receivables: {
    label: "Receivables & payables",
    summary:
      "Review overdue invoices, collection timing, supplier bills, and ageing buckets.",
    kpis: [
      ["OPEN RECEIVABLES", "₹18,40,000", "Due in 14–30 days"],
      ["OVERDUE INVOICES", "₹3,10,000", "Ageing buckets"],
      ["UPCOMING PAYABLES", "₹6,20,000", "Bills and recurring costs"],
      ["BUDGET VARIANCE", "+₹20,000", "Actual vs budget"],
    ],
    series: [
      { label: "Current", height: 88 },
      { label: "1–30d", height: 64 },
      { label: "31–60d", height: 42 },
      { label: "60d+", height: 28 },
    ],
  },
  payroll: {
    label: "Payroll & what-if",
    summary:
      "Explore delayed collections or payroll changes without editing actual records.",
    kpis: [
      ["MONTHLY PAYROLL", "₹3,00,000", "Scoped role access"],
      ["COLLECTION DELAY", "−₹50,000", "Scenario estimate"],
      ["PAYROLL +10%", "₹3,30,000", "Simulation only"],
      ["ACTUAL RECORDS", "UNTOUCHED", "Isolated scenario"],
    ],
    series: [
      { label: "Base", height: 76 },
      { label: "50% AR", height: 44 },
      { label: "+10% pay", height: 58 },
      { label: "Delay", height: 32 },
    ],
  },
};

const roleHighlights = [
  {
    id: "owner",
    role: "Business Owner",
    scope: "Organisation-wide cash, budgets, and governance",
    detail:
      "Review liquidity, commitments, department budgets, and scenario models in one place.",
  },
  {
    id: "cfo",
    role: "CFO / Finance Head",
    scope: "Forecasts, runway, receivables, and stress tests",
    detail:
      "Model collection delays, vendor changes, and hiring plans with transparent assumptions.",
  },
  {
    id: "manager",
    role: "Finance Manager",
    scope: "Imports, categorisation, and reconciliations",
    detail:
      "Keep bank records, payables, receivables, and expense categories ready for review.",
  },
  {
    id: "auditor",
    role: "Auditor / Viewer",
    scope: "Audit logs and read-only reports",
    detail:
      "Inspect historical records and assumption trails with read-only access.",
  },
];

function Check() {
  return <span className="lp-home-check" aria-hidden="true">✓</span>;
}

export default function HomePage() {
  const [startupVisible, setStartupVisible] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
  const [activeHorizon, setActiveHorizon] = useState("30");
  const [activeScenario, setActiveScenario] = useState("base");
  const [activeDashTab, setActiveDashTab] = useState("cashflow");
  const [activeRoleId, setActiveRoleId] = useState("owner");

  const scenario = scenarios[activeScenario];
  const horizon = horizonFactors[activeHorizon];
  const dashboard = dashboardViews[activeDashTab];
  const activeRole =
    roleHighlights.find((role) => role.id === activeRoleId) || roleHighlights[0];

  useEffect(() => {
    if (!startupVisible) return undefined;

    const timer = window.setTimeout(() => setStartupVisible(false), 1900);
    return () => window.clearTimeout(timer);
  }, [startupVisible]);

  return (
    <>
      {startupVisible && (
        <div className="lp-startup-intro" aria-hidden="true">
          <div className="lp-startup-grid" />
          <div className="lp-startup-orbit lp-startup-orbit-one" />
          <div className="lp-startup-orbit lp-startup-orbit-two" />
          <div className="lp-startup-lockup">
            <img className="lp-startup-logo" src="/auron-dragon-logo.png" alt="" />
            <div className="lp-startup-wordmark">
              <b>AURON</b>
              <span>CFO COPILOT</span>
            </div>
          </div>
          <p className="lp-startup-tagline">FINANCIAL CLARITY, IN MOTION</p>
          <div className="lp-startup-progress"><span /></div>
        </div>
      )}

      <section className="lp-home-hero">
        <div className="lp-home-grid" aria-hidden="true" />
        <div className="lp-home-copy">
          <div className="lp-home-eyebrow">
            <span /> AURON CFO COPILOT · FINANCIAL INTELLIGENCE
          </div>
          <h1>
            Know your numbers.
            <br />
            <em>Forecast your future.</em>
          </h1>
          <p>
            Make smarter financial decisions with a clearer view of business
            cash, commitments, and performance.
          </p>
          <div className="lp-home-actions">
            <Link className="lp-home-button primary" to="/pricing">
              Explore plans <span>→</span>
            </Link>
            <a className="lp-home-contact" href={contact} target="_blank" rel="noreferrer">
              Talk to our team ↗
            </a>
          </div>
          <div className="lp-home-proof">
            <span><Check /> Financial visibility</span>
            <span><Check /> 7–90 day forecasts</span>
            <span><Check /> Decision support</span>
          </div>
        </div>

        <div className="lp-home-console">
          <div className="lp-console-top">
            <div className="lp-console-brand">
              <img className="lp-console-mark" src="/auron-dragon-logo.png" alt="" />
              <div><b>AURON CFO TERMINAL</b><small>ILLUSTRATIVE PREVIEW</small></div>
            </div>
            <span className="lp-console-live"><i /> DEMO MODEL</span>
          </div>

          <div className="lp-console-controls">
            <div className="lp-scenario-tabs" aria-label="Choose a forecast scenario">
              {Object.entries(scenarios).map(([key, item]) => (
                <button
                  type="button"
                  key={key}
                  className={activeScenario === key ? "active" : ""}
                  aria-pressed={activeScenario === key}
                  onClick={() => setActiveScenario(key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="lp-horizon-tabs" aria-label="Choose forecast period">
              {["07", "30", "60", "90"].map((days) => (
                <button
                  type="button"
                  key={days}
                  className={activeHorizon === days ? "active" : ""}
                  aria-pressed={activeHorizon === days}
                  onClick={() => setActiveHorizon(days)}
                >
                  {days}d
                </button>
              ))}
            </div>
          </div>

          <div className="lp-console-kpis">
            <article>
              <small>PROJECTED CASH · {horizon.tag}</small>
              <strong>{horizon.cash}</strong>
              <span className="lp-kpi-positive">{horizon.delta} vs baseline</span>
            </article>
            <article>
              <small>ESTIMATED RUNWAY</small>
              <strong>{scenario.runway}</strong>
              <span>At current burn</span>
            </article>
            <article className="lp-health-card">
              <div className="lp-health-ring" style={{ "--health": `${scenario.health}%` }}>
                <span>{scenario.health}</span>
              </div>
              <small>HEALTH INDEX</small>
            </article>
          </div>

          <div className="lp-console-chart">
            <div className="lp-console-chart-head">
              <b>Weekly inflows vs outflows</b>
              <span><i /> Inflows <i className="outflow-dot" /> Outflows</span>
            </div>
            <div className="lp-console-bars" role="img" aria-label={`Illustrative weekly inflow and outflow scenario: ${scenario.label}`}>
              {scenario.bars.map((bar) => (
                <div className="lp-console-bar-group" key={bar.label}>
                  <div className="lp-console-bar-pair">
                    <i className="inflow" style={{ height: `${bar.inflow}%` }} title={`Inflow index ${bar.inflow}`} />
                    <i className="outflow" style={{ height: `${bar.outflow}%` }} title={`Outflow index ${bar.outflow}`} />
                  </div>
                  <small>{bar.label}</small>
                </div>
              ))}
            </div>
          </div>

          <div className="lp-console-insight">
            <span>✧ CFO COPILOT</span>
            <p>“{scenario.aiPrompt}”</p>
            <small>{scenario.aiReply}</small>
          </div>
          <p className="lp-console-disclaimer">
            Illustrative figures only · Forecasts depend on the data and assumptions provided.
          </p>
        </div>
      </section>

      <section className="lp-home-trust">
        <span>BUILT AROUND THE REAL QUESTIONS OF BUSINESS FINANCE</span>
        <div>
          <b>Cash position</b>
          <b>Expected collections</b>
          <b>Upcoming payments</b>
          <b>Budget performance</b>
          <b>Cash runway &amp; burn</b>
        </div>
      </section>

      <section className="lp-home-dashboard">
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow"><span /> INTERACTIVE DASHBOARD PREVIEW</span>
            <h2>One view for <em>cash, dues, and scenarios.</em></h2>
          </div>
          <p>
            Explore how key finance information can be brought together to
            support clearer planning.
          </p>
        </div>
        <div className="lp-preview-shell">
          <div className="lp-preview-tabs" role="tablist" aria-label="Dashboard preview">
            {Object.entries(dashboardViews).map(([key, item]) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeDashTab === key}
                className={activeDashTab === key ? "active" : ""}
                key={key}
                onClick={() => setActiveDashTab(key)}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="lp-preview-content" key={activeDashTab}>
            <div className="lp-preview-kpis">
              {dashboard.kpis.map(([label, value, note]) => (
                <article key={label}>
                  <small>{label}</small>
                  <strong>{value}</strong>
                  <span>{note}</span>
                </article>
              ))}
            </div>
            <div className="lp-preview-chart">
              <div className="lp-preview-chart-copy">
                <span className="lp-preview-tag">SCENARIO VIEW</span>
                <p>{dashboard.summary}</p>
                <small>Preview figures are illustrative, not live company data.</small>
              </div>
              <div className="lp-preview-bars" role="img" aria-label={`${dashboard.label} illustrative chart`}>
                {dashboard.series.map((bar) => (
                  <div className="lp-preview-bar-wrap" key={bar.label}>
                    <i style={{ height: `${bar.height}%` }} />
                    <small>{bar.label}</small>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="lp-home-roles">
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow"><span /> ROLE-BASED ACCESS</span>
            <h2>Clear insight for <em>every finance role.</em></h2>
          </div>
          <p>
            Keep financial visibility useful and appropriately scoped for the
            people who need it.
          </p>
        </div>
        <div className="lp-role-showcase">
          <div className="lp-role-detail" key={activeRole.id}>
            <small>ACCESS PROFILE</small>
            <h3>{activeRole.role}</h3>
            <b>{activeRole.scope}</b>
            <p>{activeRole.detail}</p>
          </div>
          <div className="lp-role-list" role="group" aria-label="Select a finance role">
            {roleHighlights.map((role, index) => (
              <button
                type="button"
                className={activeRoleId === role.id ? "active" : ""}
                aria-pressed={activeRoleId === role.id}
                key={role.id}
                onClick={() => setActiveRoleId(role.id)}
              >
                <span>0{index + 1}</span>
                <strong>{role.role}</strong>
                <small>{role.scope}</small>
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="lp-home-cta">
        <span className="lp-home-eyebrow"><span /> AURON CFO COPILOT</span>
        <h2>Bring clarity to <em>your numbers.</em></h2>
        <p>Explore subscription options or talk with our team about access.</p>
        <div className="lp-home-actions">
          <Link className="lp-home-button primary" to="/pricing">View plans <span>→</span></Link>
          <a className="lp-home-button secondary" href={contact} target="_blank" rel="noreferrer">
            Contact team ↗
          </a>
        </div>
      </section>
    </>
  );
}
