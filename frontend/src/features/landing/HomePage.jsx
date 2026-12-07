import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./HomePage.css";
import StartupIntro from "./StartupIntro";

const scenarios = {
  base: {
    label: "Base case",
    health: 92,
    runway: "14.4 mo",
    aiPrompt: "Show 30-day liquidity and top receivables",
    aiReply: "Net buffer remains healthy across the four-week outlook.",
    curvePath: "M 0 68 C 45 64, 70 46, 115 48 C 155 50, 185 28, 230 32 C 265 35, 295 16, 330 14",
    areaPath:
      "M 0 68 C 45 64, 70 46, 115 48 C 155 50, 185 28, 230 32 C 265 35, 295 16, 330 14 L 330 88 L 0 88 Z",
  },
  growth: {
    label: "Growth +20%",
    health: 96,
    runway: "17.8 mo",
    aiPrompt: "Model stronger collections this cycle",
    aiReply: "Higher collections expand the projected hiring and cloud buffer.",
    curvePath: "M 0 74 C 45 58, 80 38, 120 34 C 165 30, 195 18, 240 16 C 275 14, 305 8, 330 6",
    areaPath:
      "M 0 74 C 45 58, 80 38, 120 34 C 165 30, 195 18, 240 16 C 275 14, 305 8, 330 6 L 330 88 L 0 88 Z",
  },
  stress: {
    label: "Stress test",
    health: 74,
    runway: "9.6 mo",
    aiPrompt: "Test a 14-day invoice delay and vendor spike",
    aiReply:
      "A mid-period cash dip appears; review timing and non-critical spend.",
    curvePath: "M 0 42 C 45 48, 80 62, 120 66 C 165 70, 195 76, 235 64 C 270 54, 300 46, 330 42",
    areaPath:
      "M 0 42 C 45 48, 80 62, 120 66 C 165 70, 195 76, 235 64 C 270 54, 300 46, 330 42 L 330 88 L 0 88 Z",
  },
};

const horizonFactors = {
  "07": { tag: "7D", cash: "₹5,42,000", delta: "+8.4%" },
  "30": { tag: "30D", cash: "₹6,85,000", delta: "+16.2%" },
  "60": { tag: "60D", cash: "₹8,10,000", delta: "+24.5%" },
  "90": { tag: "90D", cash: "₹10,25,000", delta: "+31.8%" },
};

const coreCapabilities = [
  {
    num: "01",
    tag: "UNIFIED LIQUIDITY",
    title: "Financial overview",
    desc: "See available cash, revenue, operating expenses, receivables, payables and key indicators in one place.",
    bullets: [
      "Real-time cash & bank position",
      "Revenue vs operating expense split",
      "Executive-ready KPI summary",
    ],
    metricLabel: "NET CASH POSITION",
    metricValue: "₹24,80,000",
    metricDelta: "+12.4% vs last month",
    bars: [72, 86, 64, 94],
  },
  {
    num: "02",
    tag: "7–90 DAY OUTLOOK",
    title: "Cash-flow forecasting",
    desc: "Explore projected cash positions across 7, 30, 60 and 90 days with transparent assumptions.",
    bullets: [
      "Rolling 7, 30, 60 & 90-day horizons",
      "Payroll & supplier obligations included",
      "Clear opening-to-closing cash bridge",
    ],
    metricLabel: "90-DAY PROJECTED CASH",
    metricValue: "₹10,25,000",
    metricDelta: "+31.8% vs baseline",
    bars: [54, 68, 82, 96],
  },
  {
    num: "03",
    tag: "WORKING CAPITAL",
    title: "Receivables & payables",
    desc: "Track customer dues, overdue ageing buckets, supplier bills and upcoming payment commitments.",
    bullets: [
      "Customer ageing buckets (0–30, 31–60, 60d+)",
      "Overdue invoice concentration alerts",
      "Upcoming vendor bill schedule",
    ],
    metricLabel: "OPEN RECEIVABLES",
    metricValue: "₹18,40,000",
    metricDelta: "₹3.1L overdue > 30d",
    bars: [88, 64, 42, 26],
  },
  {
    num: "04",
    tag: "VARIANCE CONTROL",
    title: "Budget vs actual",
    desc: "Compare departmental budgets with actual spending, review variances and spot overspending earlier.",
    bullets: [
      "Department & branch-level budgets",
      "Instant variance percentage tracking",
      "Early overspend warning signals",
    ],
    metricLabel: "BUDGET VARIANCE",
    metricValue: "+₹20,000",
    metricDelta: "97.2% within target",
    bars: [78, 74, 85, 81],
  },
  {
    num: "05",
    tag: "SCENARIO ENGINE",
    title: "What-if simulator",
    desc: "Model revenue shifts, payroll changes or delayed collections without touching actual records.",
    bullets: [
      "Isolated sandbox — zero live data edits",
      "Stress-test 14–30 day collection delays",
      "Hiring & payroll affordability checks",
    ],
    metricLabel: "STRESS TEST RUNWAY",
    metricValue: "9.6 Months",
    metricDelta: "With 14d AR delay",
    bars: [65, 52, 40, 74],
  },
  {
    num: "06",
    tag: "GROUNDED INTELLIGENCE",
    title: "AI CFO assistant",
    desc: "Ask questions about authorised company data and get explanations grounded in real calculations.",
    bullets: [
      "Role-scoped access to company data",
      "Explains assumptions behind every figure",
      "Zero autonomous payment execution",
    ],
    metricLabel: "COPILOT RESPONSE",
    metricValue: "Grounded",
    metricDelta: "100% tied to ledger records",
    bars: [60, 78, 90, 95],
  },
];

const workflowSteps = [
  [
    "01",
    "Set up your organisation",
    "Configure company details, currency, financial year, branches and departments.",
  ],
  [
    "02",
    "Import financial data",
    "Upload CSV or Excel files, map columns and review automated validation results.",
  ],
  [
    "03",
    "Review your position",
    "Explore unified dashboards for cash, transactions, receivables, payables and budgets.",
  ],
  [
    "04",
    "Plan with insight",
    "Run 7–90 day forecasts, compare scenarios and act on early alerts.",
  ],
];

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
  return (
    <span className="lp-home-check" aria-hidden="true">
      ✓
    </span>
  );
}

export default function HomePage() {
  const [activeHorizon, setActiveHorizon] = useState("30");
  const [activeScenario, setActiveScenario] = useState("base");
  const [activeCapIndex, setActiveCapIndex] = useState(0);
  const [capPaused, setCapPaused] = useState(false);
  const [activeDashTab, setActiveDashTab] = useState("cashflow");
  const [activeRoleId, setActiveRoleId] = useState("owner");

  useEffect(() => {
    if (capPaused) return undefined;
    const id = window.setInterval(() => {
      setActiveCapIndex((prev) => (prev + 1) % coreCapabilities.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [capPaused]);

  const activeCap = coreCapabilities[activeCapIndex];

  const scenario = scenarios[activeScenario];
  const horizon = horizonFactors[activeHorizon];
  const dashboard = dashboardViews[activeDashTab];
  const activeRole =
    roleHighlights.find((role) => role.id === activeRoleId) ||
    roleHighlights[0];

  return (
    <>
      <StartupIntro />
      {/* HERO SECTION */}
      <section className="lp-home-hero">
        <div className="lp-home-glow" aria-hidden="true" />
        <div className="lp-home-inner">
          <div className="lp-home-copy">
            <div className="lp-home-eyebrow">
              <span /> AI FINANCIAL INTELLIGENCE · AURON CFO COPILOT
            </div>

            <h1>
              Know your numbers.
              <br />
              Forecast your <em>future.</em>
            </h1>

            <p>
              Auron CFO Copilot helps finance teams track cash, forecast 7–90
              day runway, model what-if scenarios, and manage commitments from
              one organized workspace.
            </p>

            <div className="lp-home-actions">
              <Link className="lp-home-button primary" to="/pricing">
                Explore plans <span aria-hidden="true">↗</span>
              </Link>
              <Link className="lp-home-button secondary" to="/demo-request">
                Request a free demo <span aria-hidden="true">→</span>
              </Link>
            </div>

            <div className="lp-home-proof">
              <span>
                <Check /> Financial visibility
              </span>
              <span>
                <Check /> 7–90 day forecasts
              </span>
              <span>
                <Check /> Decision support
              </span>
            </div>
          </div>

          <div className="lp-home-visual">
            <div className="lp-home-console">
              <div className="lp-console-top">
                <div className="lp-console-brand">
                  <img
                    className="lp-console-mark"
                    src="/auron-dragon-logo.png"
                    alt=""
                  />
                  <div>
                    <b>AURON</b>
                    <small>CFO COPILOT</small>
                  </div>
                </div>
                <div className="lp-console-top-right">
                  <span className="lp-console-pill">Workspace overview</span>
                  <span className="lp-console-avatar">A</span>
                </div>
              </div>

              <div className="lp-console-greeting">
                <div>
                  <small>YOUR FINANCE WORKSPACE</small>
                  <h3>Good morning, CFO</h3>
                </div>
                <span className="lp-console-live">
                  <i /> LIVE MODEL
                </span>
              </div>

              <div className="lp-console-controls">
                <div
                  className="lp-scenario-tabs"
                  aria-label="Choose a forecast scenario"
                >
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
                <div
                  className="lp-horizon-tabs"
                  aria-label="Choose forecast period"
                >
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
                  <span className="lp-kpi-positive">
                    {horizon.delta} vs baseline
                  </span>
                </article>
                <article>
                  <small>ESTIMATED RUNWAY</small>
                  <strong>{scenario.runway}</strong>
                  <span>At current burn</span>
                </article>
                <article className="lp-health-card">
                  <div
                    className="lp-health-ring"
                    style={{ "--health": `${scenario.health}%` }}
                  >
                    <span>{scenario.health}</span>
                  </div>
                  <small>HEALTH INDEX</small>
                </article>
              </div>

              <div className="lp-console-bottom-grid">
                <div className="lp-console-chart">
                  <div className="lp-console-chart-head">
                    <b>Cash-flow trajectory</b>
                    <span>{horizon.tag} outlook</span>
                  </div>
                  <svg
                    className="lp-console-svg"
                    viewBox="0 0 330 92"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label={`Illustrative cash trajectory for ${scenario.label}`}
                  >
                    <defs>
                      <linearGradient
                        id="auronAreaGrad"
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
                        <stop
                          offset="0%"
                          stopColor="#e53935"
                          stopOpacity="0.42"
                        />
                        <stop
                          offset="100%"
                          stopColor="#e53935"
                          stopOpacity="0.0"
                        />
                      </linearGradient>
                    </defs>
                    <path d={scenario.areaPath} fill="url(#auronAreaGrad)" />
                    <path
                      d={scenario.curvePath}
                      fill="none"
                      stroke="#ff5c57"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="lp-console-svg-labels">
                    <span>W1</span>
                    <span>W2</span>
                    <span>W3</span>
                    <span>W4</span>
                  </div>
                </div>

                <div className="lp-console-insight">
                  <span>✧ CFO COPILOT</span>
                  <p>“{scenario.aiPrompt}”</p>
                  <small>{scenario.aiReply}</small>
                </div>
              </div>

              <p className="lp-console-disclaimer">
                Illustrative figures only · Forecasts depend on data and
                assumptions provided.
              </p>
            </div>

            {/* FLOATING GLASS STAT CARDS */}
            <div className="lp-float-stat lp-float-left" aria-hidden="true">
              <span className="lp-float-icon">⏱</span>
              <div>
                <small>ESTIMATED RUNWAY</small>
                <b>{scenario.runway}</b>
              </div>
            </div>

            <div className="lp-float-stat lp-float-right" aria-hidden="true">
              <span className="lp-float-icon">₹</span>
              <div>
                <small>PROJECTED CASH · {horizon.tag}</small>
                <b>{horizon.cash}</b>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* METRICS / HIGHLIGHTS STRIP */}
      <section className="lp-home-metrics">
        <div className="lp-home-metrics-inner">
          <div>
            <strong>7–90 Days</strong>
            <span>Rolling cash-flow &amp; runway horizons</span>
          </div>
          <div>
            <strong>4 Role Scopes</strong>
            <span>Owner, CFO, Finance Manager &amp; Auditor</span>
          </div>
          <div>
            <strong>CSV &amp; Excel</strong>
            <span>Mapped imports with validation checks</span>
          </div>
          <div>
            <strong>100% Grounded</strong>
            <span>AI explanations tied to underlying records</span>
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES — INTERACTIVE ANIMATED SHOWCASE */}
      <section
        className="lp-home-capabilities"
        onMouseEnter={() => setCapPaused(true)}
        onMouseLeave={() => setCapPaused(false)}
      >
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow">
              <span /> ONE CONNECTED FINANCE VIEW
            </span>
            <h2>
              Clarity across your <em>financial operations.</em>
            </h2>
          </div>
          <p>
            Bring cash, obligations, budgets and forecasts together so your team
            can act early with confidence.
          </p>
        </div>

        <div className="lp-cap-showcase">
          <div className="lp-cap-rail" role="tablist" aria-label="Core capabilities">
            {coreCapabilities.map((item, idx) => {
              const isActive = idx === activeCapIndex;
              return (
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  key={item.num}
                  className={`lp-cap-tab${isActive ? " active" : ""}`}
                  style={{ "--cap-delay": `${idx * 0.06}s` }}
                  onMouseEnter={() => setActiveCapIndex(idx)}
                  onClick={() => setActiveCapIndex(idx)}
                >
                  <span className="lp-cap-tab-num">{item.num}</span>
                  <div className="lp-cap-tab-text">
                    <strong>{item.title}</strong>
                    <small>{item.tag}</small>
                  </div>
                  <span className="lp-cap-tab-arrow" aria-hidden="true">
                    →
                  </span>
                  {isActive && !capPaused && <i className="lp-cap-progress" />}
                </button>
              );
            })}
          </div>

          <div className="lp-cap-stage" key={activeCap.num}>
            <div className="lp-cap-stage-glow" aria-hidden="true" />
            <div className="lp-cap-stage-top">
              <span className="lp-cap-stage-badge">
                {activeCap.num} · {activeCap.tag}
              </span>
              <span className="lp-cap-stage-live">
                <i /> INTERACTIVE MODULE
              </span>
            </div>

            <h3>{activeCap.title}</h3>
            <p className="lp-cap-stage-desc">{activeCap.desc}</p>

            <ul className="lp-cap-stage-bullets">
              {activeCap.bullets.map((b, bIdx) => (
                <li key={b} style={{ "--b-delay": `${bIdx * 0.08}s` }}>
                  <Check />
                  <span>{b}</span>
                </li>
              ))}
            </ul>

            <div className="lp-cap-stage-visual">
              <div className="lp-cap-metric">
                <small>{activeCap.metricLabel}</small>
                <strong>{activeCap.metricValue}</strong>
                <span>{activeCap.metricDelta}</span>
              </div>
              <div className="lp-cap-mini-bars" aria-hidden="true">
                {activeCap.bars.map((h, i) => (
                  <div key={i} className="lp-cap-mini-bar-col">
                    <i
                      style={{
                        height: `${h}%`,
                        "--bar-delay": `${i * 0.07}s`,
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="lp-cap-stage-actions">
              <Link className="lp-home-button primary" to="/features">
                Explore all features <span aria-hidden="true">→</span>
              </Link>
              <Link className="lp-cap-stage-link" to="/demo-request">
                Request live walkthrough ↗
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* INTERACTIVE DASHBOARD PREVIEW */}
      <section className="lp-home-dashboard">
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow">
              <span /> INTERACTIVE DASHBOARD PREVIEW
            </span>
            <h2>
              One view for <em>cash, dues, and scenarios.</em>
            </h2>
          </div>
          <p>
            Explore how key finance information can be brought together to
            support clearer planning.
          </p>
        </div>

        <div className="lp-preview-shell">
          <div
            className="lp-preview-tabs"
            role="tablist"
            aria-label="Dashboard preview"
          >
            {Object.entries(dashboardViews).map(([key, item]) => (
              <button
                type="button"
                role="tab"
                aria-selected={activeDashTab === key}
                className={activeDashTab === key ? "active" : ""}
                key={key}
                onMouseEnter={() => setActiveDashTab(key)}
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
                <small>
                  Preview figures are illustrative, not live company data.
                </small>
              </div>
              <div
                className="lp-preview-bars"
                role="img"
                aria-label={`${dashboard.label} illustrative chart`}
              >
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

      {/* 4-STEP WORKFLOW */}
      <section className="lp-home-workflow">
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow">
              <span /> A CLEARER WORKFLOW
            </span>
            <h2>
              From raw records to <em>informed decisions.</em>
            </h2>
          </div>
          <p>
            A structured four-step process helps teams validate data quality
            before relying on the numbers.
          </p>
        </div>

        <div className="lp-workflow-grid">
          {workflowSteps.map(([num, title, desc]) => (
            <article className="lp-workflow-card" key={num}>
              <span>{num}</span>
              <div className="lp-workflow-line" />
              <h3>{title}</h3>
              <p>{desc}</p>
            </article>
          ))}
        </div>
      </section>

      {/* ROLE-BASED ACCESS */}
      <section className="lp-home-roles">
        <div className="lp-home-section-head">
          <div>
            <span className="lp-home-eyebrow">
              <span /> ROLE-BASED ACCESS
            </span>
            <h2>
              Clear insight for <em>every finance role.</em>
            </h2>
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
          <div
            className="lp-role-list"
            role="group"
            aria-label="Select a finance role"
          >
            {roleHighlights.map((role, index) => (
              <button
                type="button"
                className={activeRoleId === role.id ? "active" : ""}
                aria-pressed={activeRoleId === role.id}
                key={role.id}
                onMouseEnter={() => setActiveRoleId(role.id)}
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

      {/* FINAL CTA */}
      <section className="lp-home-cta">
        <span className="lp-home-eyebrow">
          <span /> AURON CFO COPILOT
        </span>
        <h2>
          Bring clarity to <em>your numbers.</em>
        </h2>
        <p>Explore subscription options or request a live walkthrough.</p>
        <div className="lp-home-actions">
          <Link className="lp-home-button primary" to="/pricing">
            View plans <span aria-hidden="true">↗</span>
          </Link>
          <Link className="lp-home-button dark-outline" to="/demo-request">
            Request free demo <span aria-hidden="true">→</span>
          </Link>
        </div>
      </section>
    </>
  );
}
