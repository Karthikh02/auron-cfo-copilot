import {
  createPublicOrder,
  verifyPublicPayment,
} from "../auth/AuthService";

import { useState, useEffect } from "react";
import { Link, NavLink, Navigate, useLocation } from "react-router-dom";
import "./LandingPage.css";
import HomePage from "./HomePage";
import DemoRequestForm from "./DemoRequestForm";

const features = [
  {
    num: "01",
    tag: "UNIFIED LIQUIDITY",
    title: "Financial overview",
    text: "See available cash, revenue, operating expenses, receivables, payables and key financial indicators in one place.",
    kpis: [
      ["AVAILABLE CASH", "₹24,80,000", "+12.4%"],
      ["MONTHLY REVENUE", "₹14,20,000", "+8.1%"],
      ["OPERATING BURN", "₹6,40,000", "Controlled"],
    ],
    bars: [64, 78, 72, 92, 85, 96],
    insight: "Cash reserves cover 14.4 months of current operating burn.",
  },
  {
    num: "02",
    tag: "7–90 DAY OUTLOOK",
    title: "Cash-flow forecasting",
    text: "Explore projected cash positions across 7, 30, 60 and 90 days with visible assumptions and obligations.",
    kpis: [
      ["7-DAY OUTLOOK", "₹5,42,000", "+8.4%"],
      ["30-DAY OUTLOOK", "₹6,85,000", "+16.2%"],
      ["90-DAY OUTLOOK", "₹10,25,000", "+31.8%"],
    ],
    bars: [48, 60, 74, 82, 90, 98],
    insight: "Projected closing cash remains positive across all 4 horizons.",
  },
  {
    num: "03",
    tag: "WORKING CAPITAL",
    title: "Receivables & payables",
    text: "Understand customer dues, overdue invoices, supplier bills and upcoming payment commitments.",
    kpis: [
      ["OPEN RECEIVABLES", "₹18,40,000", "24 invoices"],
      ["OVERDUE > 30D", "₹3,10,000", "Follow-up"],
      ["UPCOMING PAYABLES", "₹6,20,000", "Due in 14d"],
    ],
    bars: [88, 64, 42, 28, 52, 70],
    insight: "Collecting top 3 overdue invoices adds ₹2.4L to 30-day liquidity.",
  },
  {
    num: "04",
    tag: "VARIANCE CONTROL",
    title: "Budget vs actual",
    text: "Compare budgets with actual spending, review variances and spot overspending earlier.",
    kpis: [
      ["PLANNED BUDGET", "₹12,00,000", "Q4 Target"],
      ["ACTUAL SPEND", "₹11,80,000", "98.3% used"],
      ["NET VARIANCE", "+₹20,000", "Under budget"],
    ],
    bars: [76, 72, 80, 74, 68, 70],
    insight: "Engineering & Cloud spend is 4.2% below monthly allocation.",
  },
  {
    num: "05",
    tag: "SCENARIO ENGINE",
    title: "What-if simulator",
    text: "Explore possible outcomes when revenue changes, payroll increases or collections are delayed.",
    kpis: [
      ["BASE RUNWAY", "14.4 mo", "Current"],
      ["GROWTH +20%", "17.8 mo", "+3.4 mo"],
      ["14D AR DELAY", "9.6 mo", "Stress test"],
    ],
    bars: [70, 88, 54, 92, 62, 78],
    insight: "Simulations run in isolation without altering live ledger data.",
  },
  {
    num: "06",
    tag: "GROUNDED AI",
    title: "AI CFO assistant",
    text: "Ask questions about authorised company data and receive explanations grounded in financial calculations.",
    kpis: [
      ["DATA SCOPE", "Role-based", "Governed"],
      ["CALCULATIONS", "100%", "Ledger-backed"],
      ["EXECUTION", "Advisory", "Human control"],
    ],
    bars: [60, 74, 82, 88, 92, 96],
    insight: "Every AI answer cites underlying cash, AR/AP, and budget figures.",
  },
];

const forecastHorizons = {
  "07": {
    label: "Near-term commitments",
    opening: "₹5,00,000",
    inflows: "+₹1,42,000",
    outflows: "−₹1,00,000",
    closing: "₹5,42,000",
    bars: [58, 64, 61, 72],
  },
  "30": {
    label: "Monthly cash planning",
    opening: "₹5,00,000",
    inflows: "+₹4,85,000",
    outflows: "−₹3,00,000",
    closing: "₹6,85,000",
    bars: [62, 70, 68, 82],
  },
  "60": {
    label: "Upcoming obligations",
    opening: "₹5,00,000",
    inflows: "+₹8,90,000",
    outflows: "−₹5,80,000",
    closing: "₹8,10,000",
    bars: [66, 74, 80, 88],
  },
  "90": {
    label: "Forward visibility",
    opening: "₹5,00,000",
    inflows: "+₹14,25,000",
    outflows: "−₹9,00,000",
    closing: "₹10,25,000",
    bars: [70, 78, 88, 96],
  },
};

const plans = [
  {
    name: "Starter",
    price: "₹1,499",
    audience: "For small businesses",
    badge: "SMALL BUSINESSES",
    items: [
      "Up to 7 additional team members (owner excluded)",
      "10 imports per month",
      "Up to 3 branches and 4 departments",
      "7-day and 30-day forecasts",
      "100 AI questions/month and CSV-only exports",
    ],
  },
  {
    name: "Growth",
    price: "₹3,999",
    audience: "For growing companies",
    badge: "MOST POPULAR",
    featured: true,
    items: [
      "More users and imports",
      "Receivables and payables analysis",
      "7 / 30 / 60 / 90-day forecasts",
      "Budget vs actual and simulator",
      "AI assistant, reports and alerts",
    ],
  },
  {
    name: "Business",
    price: "₹9,999",
    audience: "For established businesses",
    badge: "ESTABLISHED BUSINESSES",
    items: [
      "Advanced dashboards",
      "Multiple departments and branches",
      "Advanced scenarios and cash runway",
      "Extended history and custom categories",
      "Advanced exports, audit and permissions",
    ],
  },
  {
    name: "Enterprise",
    price: "Custom",
    audience: "For larger organisations",
    badge: "ENTERPRISE",
    items: [
      "Custom limits and integrations",
      "API and custom reports",
      "Advanced security",
      "Dedicated onboarding",
      "Enterprise support",
    ],
  },
];

const faqs = [
  [
    "What is Auron CFO Copilot?",
    "An AI-powered financial intelligence and decision-support platform that brings business financial information together and helps teams understand cash position, performance and future cash requirements.",
  ],
  [
    "Can I upload Excel and CSV files?",
    "The product specification includes CSV and Excel imports for bank statements, sales, receivables, payables, expenses, payroll summaries, budgets and opening balances.",
  ],
  [
    "Does it provide cash-flow forecasts?",
    "The platform is designed to generate 7, 30, 60 and 90-day forecasts using current cash, expected collections, payroll, supplier payments and other known obligations. Forecasts depend on the data and assumptions entered.",
  ],
  [
    "Can I create an account directly?",
    "No. First, choose a subscription plan and complete the payment. After successful payment verification, we will send a secure registration link to your email. Use that link to register your account and organisation. Once the administrator approves your organisation, you can log in and start using Auron CFO Copilot.",
  ],
  [
    "Does the AI execute payments?",
    "No. Auron CFO Copilot is a financial analysis and decision-support tool. It does not independently execute financial transactions.",
  ],
];

const contact = "https://alphaauron.com/contact";

function Check() {
  return (
    <span className="lp-check" aria-hidden="true">
      ✓
    </span>
  );
}

function AuronLogo() {
  return (
    <img
      className="lp-brand-image"
      src="/auron-dragon-logo.png"
      alt="Auron logo"
    />
  );
}

export default function LandingPage() {
  const [menu, setMenu] = useState(false);
  const [faq, setFaq] = useState(0);
  const [billing, setBilling] = useState("monthly");
  const [activeFeatureIdx, setActiveFeatureIdx] = useState(0);
  const [activeForecastKey, setActiveForecastKey] = useState("30");
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("auron_lp_theme") || "light";
    } catch {
      return "light";
    }
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      try {
        localStorage.setItem("auron_lp_theme", next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [registrationFallback, setRegistrationFallback] = useState(null);

  const location = useLocation();
  const page = location.pathname === "/" ? "home" : location.pathname.slice(1);

  const close = () => setMenu(false);

  const handleGetStarted = (event) => {
    close();
    if (location.pathname === "/pricing") {
      event.preventDefault();
      document.getElementById("pricing")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  // Open the email popup after the customer selects a plan.
  const openLandingRazorpay = (e, planName = "growth") => {
    e?.preventDefault();
    if (checkoutLoading) return;

    setSelectedPlan(planName);
    setCheckoutEmail("");
    setCheckoutOpen(true);
  };

  // Create a public Razorpay order and start payment.
  const handlePublicCheckout = async (e) => {
    e.preventDefault();
    if (checkoutLoading) return;

    const email = checkoutEmail.trim();

    if (!email) {
      alert("Please enter your email address.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      alert("Please enter a valid email address.");
      return;
    }

    if (!window.Razorpay) {
      alert("Razorpay checkout failed to load. Please refresh the page.");
      return;
    }

    try {
      setCheckoutLoading(true);

      // The backend determines the actual plan price.
      const order = await createPublicOrder(email, selectedPlan);

      if (!order?.key_id || !order?.order_id || !order?.amount) {
        throw new Error("Invalid Razorpay order response.");
      }

      const razorpay = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Auron CFO Copilot",
        description: `${selectedPlan.toUpperCase()} Plan (30 Days)`,
        order_id: order.order_id,

        prefill: {
          email: email,
        },

        theme: {
          color: "#E53935",
        },

        handler: async (response) => {
          try {
            setCheckoutLoading(true);

            // Backend verifies payment before sending registration email.
            const verification = await verifyPublicPayment(response);

            setCheckoutOpen(false);
            setCheckoutEmail("");

            if (verification?.email_sent) {
              alert(
                "Payment verified successfully! Please check your email for the registration link."
              );
            } else if (verification?.registration_url) {
              setRegistrationFallback({
                url: verification.registration_url,
                message: verification.message,
              });
            } else {
              alert(
                verification?.message ||
                  "Payment verified successfully, but the registration email could not be sent. Please contact support."
              );
            }
          } catch (error) {
            console.error("Payment verification error:", error);
            alert(
              error?.message ||
                "Payment verification failed. Please contact support."
            );
          } finally {
            setCheckoutLoading(false);
          }
        },

        modal: {
          ondismiss: () => {
            console.log("Razorpay checkout closed.");
          },
        },
      });

      razorpay.open();
    } catch (error) {
      console.error("Public checkout error:", error);
      alert(error?.message || "Unable to start payment. Please try again.");
    } finally {
      setCheckoutLoading(false);
    }
  };

  // Start each standalone marketing page at the top after navigation.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (location.pathname === "/" && location.hash === "#pricing") {
    return <Navigate to="/pricing" replace />;
  }

  return (
    <div className="landing-page" data-theme={theme}>
      {/* FLOATING PILL NAVBAR */}
      <div className="lp-header-shell">
        <header className="lp-header">
          <Link className="lp-brand" to="/" onClick={close}>
            <span className="lp-brand-symbol">
              <AuronLogo />
            </span>
            <span className="lp-brand-text">
              <b>AURON</b>
              <small>CFO COPILOT</small>
            </span>
          </Link>

          <nav className="lp-nav-pill" aria-label="Primary navigation">
            <NavLink to="/" end onClick={close}>
              Home
            </NavLink>
            <NavLink to="/features" onClick={close}>
              Features
            </NavLink>
            <NavLink to="/how-it-works" onClick={close}>
              How it works
            </NavLink>
            <NavLink to="/pricing" onClick={close}>
              Plans
            </NavLink>
            <NavLink to="/about" onClick={close}>
              About
            </NavLink>
            <NavLink to="/faq" onClick={close}>
              FAQ
            </NavLink>
          </nav>

          <div className="lp-header-actions">
            <button
              type="button"
              className="lp-theme-toggle"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
              title={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? (
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>
            <Link className="lp-login" to="/login" onClick={close}>
              Sign in
            </Link>
            <Link
              className="lp-get-started"
              to="/demo-request"
              onClick={close}
            >
              Request free demo <span aria-hidden="true">↗</span>
            </Link>
          </div>

          <button
            type="button"
            className="lp-menu-toggle"
            onClick={() => setMenu(!menu)}
            aria-label="Toggle navigation"
            aria-expanded={menu}
          >
            {menu ? "✕" : "☰"}
          </button>
        </header>

        {menu && (
          <div className="lp-mobile-drawer">
            <NavLink to="/" end onClick={close}>
              Home
            </NavLink>
            <NavLink to="/features" onClick={close}>
              Features
            </NavLink>
            <NavLink to="/how-it-works" onClick={close}>
              How it works
            </NavLink>
            <NavLink to="/pricing" onClick={close}>
              Plans &amp; Pricing
            </NavLink>
            <NavLink to="/about" onClick={close}>
              About
            </NavLink>
            <NavLink to="/faq" onClick={close}>
              FAQ
            </NavLink>
            <div className="lp-mobile-actions">
              <button
                type="button"
                className="lp-theme-toggle mobile"
                onClick={toggleTheme}
              >
                {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
              </button>
              <Link className="lp-login" to="/login" onClick={close}>
                Sign in
              </Link>
              <Link className="lp-get-started" to="/demo-request" onClick={close}>
                Request free demo ↗
              </Link>
            </div>
          </div>
        )}
      </div>

      <main className="lp-main">
        {page === "home" && <HomePage />}

        {page === "demo-request" && <DemoRequestForm />}

        {page === "about" && (
          <>
            <section className="lp-section lp-problem lp-about-hero">
              <div className="lp-about-glow" aria-hidden="true" />
              <div className="lp-section-intro">
                <div className="lp-eyebrow">
                  <i /> THE CHALLENGE
                </div>
                <h2>
                  A bank balance is
                  <br />
                  <em>not the whole picture.</em>
                </h2>
              </div>

              <div className="lp-problem-content">
                <p>
                  Money is spread across bank statements, sales reports,
                  invoices, payroll and spreadsheets. The challenge is
                  understanding how it all comes together — today and in the
                  weeks ahead.
                </p>

                <div
                  className="lp-about-flow"
                  role="img"
                  aria-label="Scattered records lead to a clear cash view and better decisions"
                >
                  <span>Scattered records</span>
                  <b aria-hidden="true">→</b>
                  <span>Clear cash view</span>
                  <b aria-hidden="true">→</b>
                  <span>Better decisions</span>
                </div>

                <div className="lp-problem-grid lp-about-problem-grid">
                  <article className="lp-about-card">
                    <span>01</span>
                    <b>Disconnected information</b>
                    <small>
                      Financial records live in different files and systems.
                    </small>
                  </article>

                  <article className="lp-about-card">
                    <span>02</span>
                    <b>Unclear commitments</b>
                    <small>
                      Upcoming payroll and supplier payments affect available
                      cash.
                    </small>
                  </article>

                  <article className="lp-about-card">
                    <span>03</span>
                    <b>Uncertain collections</b>
                    <small>
                      Late customer payments can change the cash outlook.
                    </small>
                  </article>
                </div>
              </div>
            </section>

            <section className="lp-about-questions">
              <div className="lp-section-heading">
                <div>
                  <div className="lp-eyebrow">
                    <i /> QUESTIONS WE ANSWER
                  </div>
                  <h2>
                    Built around the real questions
                    <br />
                    <em>of business finance.</em>
                  </h2>
                </div>
                <p>
                  Auron CFO Copilot connects bank statements, sales, receivables,
                  payables, payroll, and budgets into one decision-support view.
                </p>
              </div>
              <div className="lp-about-q-grid">
                {[
                  "How much cash does the business currently have, and what is expected in/out?",
                  "Can the company afford next month’s payroll under current collections?",
                  "What will the cash balance look like in 7, 30, 60, and 90 days?",
                  "Which customers owe money, and which supplier bills are approaching?",
                  "What happens if revenue falls by 20% or collections are delayed?",
                  "Which departments are over budget, and what risks need attention?",
                ].map((q, i) => (
                  <article className="lp-about-q-card" key={q}>
                    <span>0{i + 1}</span>
                    <p>{q}</p>
                  </article>
                ))}
              </div>
            </section>

            <section className="lp-audience lp-about-audience">
              <div className="lp-audience-copy">
                <div className="lp-eyebrow">
                  <i /> DESIGNED FOR BUSINESS FINANCE
                </div>
                <h2>
                  Useful visibility for
                  <br />
                  <em>the people behind the numbers.</em>
                </h2>
                <p>
                  Built for organisations that need a clearer understanding of
                  cash, commitments and business performance.
                </p>
              </div>

              <div className="lp-audience-tags">
                {[
                  "SMEs",
                  "Startups",
                  "Technology companies",
                  "Retail & wholesale",
                  "Manufacturing",
                  "Service businesses",
                  "Agencies & consulting",
                  "Multi-branch businesses",
                  "Finance teams",
                ].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </section>

            <section className="lp-principles lp-about-principles">
              <div>
                <span>01 / ACCURACY</span>
                <b>
                  Financial calculations remain grounded in underlying records.
                </b>
              </div>
              <div>
                <span>02 / TRANSPARENCY</span>
                <b>
                  Actuals, estimates, forecasts and assumptions are
                  distinguished.
                </b>
              </div>
              <div>
                <span>03 / HUMAN CONTROL</span>
                <b>
                  Decision support for management — not autonomous financial
                  execution.
                </b>
              </div>
            </section>
          </>
        )}

        {page === "features" && (
          <section
            className="lp-section lp-features lp-features-page"
            id="features"
          >
            <div className="lp-section-heading lp-feature-heading">
              <div>
                <div className="lp-eyebrow">
                  <i /> ONE CONNECTED FINANCE VIEW
                </div>
                <h2>
                  Clarity across your
                  <br />
                  <em>financial operations.</em>
                </h2>
              </div>

              <p>
                Bring important financial information together, understand what
                is happening and explore what may happen next.
              </p>
            </div>

            {/* ANIMATED FEATURE DASHBOARD PREVIEW */}
            <div className="lp-feat-dash">
              <div className="lp-feat-dash-tabs" role="tablist" aria-label="Feature dashboard preview">
                {features.map((f, idx) => (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeFeatureIdx === idx}
                    key={f.num}
                    className={activeFeatureIdx === idx ? "active" : ""}
                    onMouseEnter={() => setActiveFeatureIdx(idx)}
                    onClick={() => setActiveFeatureIdx(idx)}
                  >
                    <span>{f.num}</span> {f.title}
                  </button>
                ))}
              </div>

              <div className="lp-feat-dash-body" key={features[activeFeatureIdx].num}>
                <div className="lp-feat-dash-info">
                  <span className="lp-feat-dash-tag">
                    {features[activeFeatureIdx].tag}
                  </span>
                  <h3>{features[activeFeatureIdx].title}</h3>
                  <p>{features[activeFeatureIdx].text}</p>
                  <div className="lp-feat-dash-insight">
                    <i>✧</i> {features[activeFeatureIdx].insight}
                  </div>
                </div>

                <div className="lp-feat-dash-visual">
                  <div className="lp-feat-dash-kpis">
                    {features[activeFeatureIdx].kpis.map(([label, val, delta]) => (
                      <article key={label}>
                        <small>{label}</small>
                        <strong>{val}</strong>
                        <span>{delta}</span>
                      </article>
                    ))}
                  </div>
                  <div className="lp-feat-dash-bars" aria-hidden="true">
                    {features[activeFeatureIdx].bars.map((h, i) => (
                      <div key={i} className="lp-feat-dash-bar-col">
                        <i style={{ height: `${h}%`, "--b-delay": `${i * 0.05}s` }} />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="lp-feature-grid">
              {features.map((f, idx) => (
                <article
                  className={`lp-feature-card${activeFeatureIdx === idx ? " active" : ""}`}
                  key={f.title}
                  onMouseEnter={() => setActiveFeatureIdx(idx)}
                  onClick={() => setActiveFeatureIdx(idx)}
                >
                  <div className="lp-feature-top">
                    <span className="lp-feature-index">{f.num}</span>
                    <span className="lp-feature-dot" aria-hidden="true" />
                  </div>
                  <h3>{f.title}</h3>
                  <p>{f.text}</p>
                  <Link to="/how-it-works">Explore capability →</Link>
                </article>
              ))}
            </div>

            <div className="lp-feature-foot">
              Also includes transaction categorisation, payroll cost analysis,
              financial health indicators, alerts and downloadable reports.
            </div>
          </section>
        )}

        {page === "how-it-works" && (
          <>
            <section className="lp-forecast-band lp-how-forecast">
              <div className="lp-forecast-copy">
                <div className="lp-eyebrow">
                  <i /> LOOK AHEAD WITH CONTEXT
                </div>
                <h2>
                  See the cash story
                  <br />
                  <em>before it unfolds.</em>
                </h2>
                <p>
                  Explore future cash positions using current balances, expected
                  collections, payroll, supplier payments and other known
                  obligations.
                </p>
                <div className="lp-actions">
                  <Link className="lp-button primary" to="/pricing">
                    Explore plans ↗
                  </Link>
                  <Link className="lp-button dark-ghost" to="/demo-request">
                    Request a free demo →
                  </Link>
                </div>
              </div>

              <div className="lp-how-dash">
                <div className="lp-forecast-steps lp-how-forecast-steps">
                  {Object.entries(forecastHorizons).map(([n, item]) => (
                    <button
                      type="button"
                      key={n}
                      className={activeForecastKey === n ? "active" : ""}
                      onMouseEnter={() => setActiveForecastKey(n)}
                      onClick={() => setActiveForecastKey(n)}
                    >
                      <b>{n}</b>
                      <span>DAY OUTLOOK</span>
                      <small>{item.label}</small>
                    </button>
                  ))}
                </div>

                <div className="lp-how-live-card" key={activeForecastKey}>
                  <div className="lp-how-live-head">
                    <span>{activeForecastKey}-DAY CASH BRIDGE</span>
                    <b>{forecastHorizons[activeForecastKey].closing}</b>
                  </div>
                  <div className="lp-how-live-rows">
                    <div>
                      <small>Opening</small>
                      <strong>{forecastHorizons[activeForecastKey].opening}</strong>
                    </div>
                    <div>
                      <small>Inflows</small>
                      <strong className="pos">{forecastHorizons[activeForecastKey].inflows}</strong>
                    </div>
                    <div>
                      <small>Outflows</small>
                      <strong className="neg">{forecastHorizons[activeForecastKey].outflows}</strong>
                    </div>
                  </div>
                  <div className="lp-how-live-bars" aria-hidden="true">
                    {forecastHorizons[activeForecastKey].bars.map((h, i) => (
                      <i key={i} style={{ height: `${h}%`, "--b-delay": `${i * 0.06}s` }} />
                    ))}
                  </div>
                </div>
              </div>

              <small className="lp-forecast-disclaimer">
                Forecasts are estimates based on available data and stated
                assumptions, not guaranteed outcomes.
              </small>
            </section>

            <section className="lp-section lp-how lp-how-page" id="how-it-works">
              <div className="lp-section-heading lp-how-heading">
                <div>
                  <div className="lp-eyebrow">
                    <i /> A CLEARER WORKFLOW
                  </div>
                  <h2>
                    From raw records
                    <br />
                    <em>to informed decisions.</em>
                  </h2>
                </div>

                <p>
                  A structured workflow helps teams bring data together and
                  understand its quality before relying on the results.
                </p>
              </div>

              <div className="lp-steps lp-how-steps">
                {[
                  [
                    "Set up your organisation",
                    "Configure company details, currency, financial year and accounts.",
                  ],
                  [
                    "Import financial data",
                    "Upload CSV or Excel files, map columns and review validation results.",
                  ],
                  [
                    "Review your position",
                    "Explore dashboards, transactions, receivables, payables and budgets.",
                  ],
                  [
                    "Plan with insight",
                    "Review forecasts, compare scenarios and investigate areas needing attention.",
                  ],
                ].map(([title, desc], i) => (
                  <article key={title}>
                    <span>0{i + 1}</span>
                    <div className="lp-step-line" />
                    <h3>{title}</h3>
                    <p>{desc}</p>
                  </article>
                ))}
              </div>
            </section>
          </>
        )}

        {page === "pricing" && (
          <>
            <section className="lp-section lp-pricing lp-pricing-page" id="pricing">
              <div className="lp-section-heading lp-pricing-heading">
                <div>
                  <div className="lp-eyebrow">
                    <i /> SUBSCRIPTION OPTIONS
                  </div>
                  <h2>
                    Choose the level
                    <br />
                    <em>that fits your business.</em>
                  </h2>
                </div>

                <div className="lp-pricing-side">
                  <p>
                    Plan structure and monthly prices listed in the Auron CFO
                    Copilot product specification.
                  </p>

                  <div className="lp-billing-toggle">
                    <button
                      type="button"
                      className={billing === "monthly" ? "active" : ""}
                      onClick={() => setBilling("monthly")}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      className={billing === "annual" ? "active" : ""}
                      onClick={() => setBilling("annual")}
                    >
                      Annual
                    </button>
                  </div>

                  {billing === "annual" && (
                    <small className="lp-billing-note">
                      Annual plan pricing is available on enquiry; the
                      specification does not list annual amounts.
                    </small>
                  )}
                </div>
              </div>

              <div className="lp-plan-grid">
                {plans.map((p) => (
                  <article
                    className={`lp-plan${p.featured ? " featured" : ""}`}
                    key={p.name}
                  >
                    {p.badge && <div className="lp-popular">{p.badge}</div>}

                    <h3>{p.name}</h3>
                    <p>{p.audience}</p>

                    <div className="lp-price">
                      {p.price}
                      {p.price !== "Custom" && <small> / month</small>}
                    </div>

                    <ul>
                      {p.items.map((item) => (
                        <li key={item}>
                          <Check />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>

                    {p.name === "Enterprise" ? (
                      <a
                        href={contact}
                        target="_blank"
                        rel="noreferrer"
                        className="lp-button outline"
                      >
                        Contact Sales ↗
                      </a>
                    ) : (
                      <button
                        type="button"
                        disabled={checkoutLoading}
                        onClick={(e) =>
                          openLandingRazorpay(e, p.name.toLowerCase())
                        }
                        className="lp-button outline"
                      >
                        {checkoutLoading ? "Please wait..." : "Select Plan →"}
                      </button>
                    )}
                  </article>
                ))}
              </div>

              <p className="lp-pricing-note">
                Prices shown in INR, as listed in the product specification.
                Confirm current availability, taxes, billing terms and plan
                limits with Alpha Auron.
              </p>
            </section>

            <section className="lp-pricing-capabilities">
              <div className="lp-pricing-capabilities-heading">
                <div className="lp-eyebrow">
                  <i /> PLATFORM CAPABILITIES
                </div>
                <h2>
                  Explore what your finance team can <em>see more clearly.</em>
                </h2>
                <p>Capabilities and usage limits vary by subscription plan.</p>
              </div>
              <div className="lp-pricing-capability-grid">
                {features.map((f) => (
                  <Link
                    className="lp-pricing-capability"
                    to="/features"
                    key={f.title}
                  >
                    <span className="lp-pricing-capability-icon">{f.num}</span>
                    <strong>{f.title}</strong>
                    <small>{f.text}</small>
                    <b>
                      Explore feature <span aria-hidden="true">→</span>
                    </b>
                  </Link>
                ))}
              </div>
            </section>

            <section className="lp-final-cta">
              <div className="lp-eyebrow">
                <i /> AURON CFO COPILOT · ALPHA AURON
              </div>
              <h2>
                Make your next financial
                <br />
                <em>decision with more clarity.</em>
              </h2>
              <p>
                Connect with our team to discuss product access and subscription
                options.
              </p>
              <div className="lp-actions">
                <Link
                  className="lp-button primary"
                  to="/pricing"
                  onClick={handleGetStarted}
                >
                  Get Started ↗
                </Link>
                <Link className="lp-button dark-ghost" to="/demo-request">
                  Request a free demo →
                </Link>
                <Link className="lp-button dark-ghost" to="/login">
                  Existing customer? Sign in
                </Link>
              </div>
            </section>
          </>
        )}

        {page === "faq" && (
          <>
            <section className="lp-section lp-faq lp-faq-page" id="faq">
              <div className="lp-faq-title">
                <div className="lp-eyebrow">
                  <i /> NEED TO KNOW MORE?
                </div>
                <h2>
                  Questions,
                  <br />
                  <em>answered clearly.</em>
                </h2>
                <p>
                  Want to understand whether the platform fits your
                  organisation? Talk to the Alpha Auron team.
                </p>
                <a
                  className="lp-text-link"
                  href={contact}
                  target="_blank"
                  rel="noreferrer"
                >
                  Contact Alpha Auron ↗
                </a>
              </div>

              <div className="lp-faq-list">
                {faqs.map(([q, a], i) => (
                  <article className={faq === i ? "open" : ""} key={q}>
                    <button
                      type="button"
                      onClick={() => setFaq(faq === i ? -1 : i)}
                      aria-expanded={faq === i}
                    >
                      <span>{q}</span>
                      <b>{faq === i ? "−" : "+"}</b>
                    </button>
                    {faq === i && <p>{a}</p>}
                  </article>
                ))}
              </div>
            </section>

            <section className="lp-faq-cta">
              <div>
                <span className="lp-eyebrow">
                  <i /> STILL HAVE QUESTIONS?
                </span>
                <h2>
                  Let’s find the right <em>starting point.</em>
                </h2>
                <p>
                  Explore the plans or talk with the Alpha Auron team about
                  product access.
                </p>
              </div>
              <div className="lp-faq-cta-actions">
                <Link className="lp-button primary" to="/pricing">
                  Plans &amp; Pricing ↗
                </Link>
                <Link className="lp-button outline" to="/demo-request">
                  Request free demo →
                </Link>
              </div>
            </section>
          </>
        )}
      </main>

      {/* PUBLIC CHECKOUT EMAIL POPUP */}
      {checkoutOpen && (
        <div
          className="lp-checkout-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget && !checkoutLoading) {
              setCheckoutOpen(false);
            }
          }}
        >
          <div
            className="lp-checkout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkout-title"
          >
            <button
              type="button"
              className="lp-checkout-close"
              onClick={() => setCheckoutOpen(false)}
              disabled={checkoutLoading}
              aria-label="Close checkout"
            >
              ×
            </button>

            <div className="lp-eyebrow">
              <i /> SECURE CHECKOUT
            </div>

            <h2 id="checkout-title">Start your {selectedPlan} plan</h2>

            <p>
              Enter your email address. After successful payment, we'll send
              your registration link to this email.
            </p>

            <form onSubmit={handlePublicCheckout}>
              <label htmlFor="checkout-email">Email address</label>
              <input
                id="checkout-email"
                type="email"
                value={checkoutEmail}
                onChange={(e) => setCheckoutEmail(e.target.value)}
                placeholder="you@example.com"
                required
                disabled={checkoutLoading}
                autoComplete="email"
              />

              <button
                type="submit"
                className="lp-button primary"
                disabled={checkoutLoading}
              >
                {checkoutLoading
                  ? "Please wait..."
                  : "Continue to payment →"}
              </button>
            </form>

            <small>
              Your account registration will happen after payment verification.
              Login access is subject to organisation approval.
            </small>
          </div>
        </div>
      )}

      {registrationFallback && (
        <div className="lp-checkout-overlay">
          <section
            className="lp-checkout-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="registration-fallback-title"
          >
            <h2 id="registration-fallback-title">Payment verified</h2>
            <p>{registrationFallback.message}</p>
            <p>
              Email delivery failed, but your payment is recorded. Continue
              registration using this secure link:
            </p>
            <a
              className="lp-button primary"
              href={registrationFallback.url}
              style={{
                display: "block",
                textAlign: "center",
                textDecoration: "none",
              }}
            >
              Continue to registration
            </a>
            <button
              type="button"
              className="lp-checkout-close"
              onClick={() => setRegistrationFallback(null)}
              aria-label="Close registration link"
            >
              ×
            </button>
          </section>
        </div>
      )}

      {/* MODERN ENTERPRISE FOOTER */}
      <footer className="lp-footer">
        <div className="lp-footer-inner">
          <div className="lp-footer-main">
            <div className="lp-footer-brand-col">
              <Link className="lp-brand" to="/">
                <span className="lp-brand-symbol">
                  <AuronLogo />
                </span>
                <span className="lp-brand-text">
                  <b>AURON</b>
                  <small>CFO COPILOT</small>
                </span>
              </Link>
              <p>
                Know your numbers. Forecast your future. Make smarter financial
                decisions with clarity across cash, commitments, and runway.
              </p>
            </div>

            <div className="lp-footer-cols">
              <div>
                <h4>Product</h4>
                <Link to="/features">Features</Link>
                <Link to="/how-it-works">How it works</Link>
                <Link to="/pricing">Plans &amp; Pricing</Link>
                <Link to="/demo-request">Request free demo</Link>
              </div>
              <div>
                <h4>Company</h4>
                <Link to="/about">About</Link>
                <Link to="/faq">FAQ</Link>
                <a href={contact} target="_blank" rel="noreferrer">
                  Contact Sales ↗
                </a>
              </div>
              <div>
                <h4>Workspace</h4>
                <Link to="/login">Sign in</Link>
                <Link to="/pricing">Get started</Link>
              </div>
            </div>
          </div>

          <div className="lp-footer-bottom">
            <span>
              © {new Date().getFullYear()} Alpha Auron. All rights reserved.
            </span>
            <div>
              <a href={contact} target="_blank" rel="noreferrer">
                alphaauron.com
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
