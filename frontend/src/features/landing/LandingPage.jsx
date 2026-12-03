import {
  createPublicOrder,
  verifyPublicPayment,
} from "../auth/AuthService";

import { useState, useEffect } from "react";
import { Link, NavLink, Navigate, useLocation } from "react-router-dom";
import "./LandingPage.css";
import HomePage from "./HomePage";

const features = [
  ["▦", "Financial overview", "See available cash, revenue, operating expenses, receivables, payables and key financial indicators in one place."],
  ["⌁", "Cash-flow forecasting", "Explore projected cash positions across 7, 30, 60 and 90 days with visible assumptions and obligations."],
  ["⇄", "Receivables & payables", "Understand customer dues, overdue invoices, supplier bills and upcoming payment commitments."],
  ["▤", "Budget vs actual", "Compare budgets with actual spending, review variances and spot overspending earlier."],
  ["◉", "What-if simulator", "Explore possible outcomes when revenue changes, payroll increases or collections are delayed."],
  ["✧", "AI CFO assistant", "Ask questions about authorised company data and receive explanations grounded in financial calculations."],
];

const plans = [
  {
    name: "Starter",
    price: "₹1,499",
    audience: "For small businesses",
    badge: "SMALL BUSINESSES",
    items: [
      "Basic financial dashboard",
      "CSV / Excel imports",
      "Revenue and expense summaries",
      "Basic forecast and reports",
      "Limited users and AI"
    ]
  },
  {
    name: "Growth",
    price: "₹3,999",
    audience: "For growing companies",
    badge: "GROWING BUSINESSES",
    featured: true,
    items: [
      "More users and imports",
      "Receivables and payables analysis",
      "7 / 30 / 60 / 90-day forecasts",
      "Budget vs actual and simulator",
      "AI assistant, reports and alerts"
    ]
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
      "Advanced exports, audit and permissions"
    ]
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
      "Enterprise support"
    ]
  },
];

const faqs = [
  [
    "What is Auron CFO Copilot?",
    "An AI-powered financial intelligence and decision-support platform that brings business financial information together and helps teams understand cash position, performance and future cash requirements."
  ],
  [
    "Can I upload Excel and CSV files?",
    "The product specification includes CSV and Excel imports for bank statements, sales, receivables, payables, expenses, payroll summaries, budgets and opening balances."
  ],
  [
    "Does it provide cash-flow forecasts?",
    "The platform is designed to generate 7, 30, 60 and 90-day forecasts using current cash, expected collections, payroll, supplier payments and other known obligations. Forecasts depend on the data and assumptions entered."
  ],
  [
    "Can I create an account directly?",
    "No. First, choose a subscription plan and complete the payment. After successful payment verification, we will send a secure registration link to your email. Use that link to register your account and organisation. Once the administrator approves your organisation, you can log in and start using Auron CFO Copilot."
  ],
  [
    "Does the AI execute payments?",
    "No. Auron CFO Copilot is a financial analysis and decision-support tool. It does not independently execute financial transactions."
  ],
];

const contact = "https://alphaauron.com/contact";

function Check() {
  return <span className="lp-check">✓</span>;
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

  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [checkoutEmail, setCheckoutEmail] = useState("");
  const [selectedPlan, setSelectedPlan] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);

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
          color: "#f43f5e",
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

      alert(
        error?.message ||
          "Unable to start payment. Please try again."
      );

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
    <div className="landing-page">

      {/* NAVBAR */}

      <header className="lp-header">

        <Link className="lp-brand" to="/" onClick={close}>
          <span className="lp-brand-symbol">
            <AuronLogo />
          </span>

          <span>
            <b>AURON</b>
            <small>CFO COPILOT</small>
          </span>
        </Link>

        <button
          className="lp-menu-toggle"
          onClick={() => setMenu(!menu)}
          aria-label="Toggle navigation"
        >
          {menu ? "✕" : "☰"}
        </button>

        <nav className={menu ? "lp-nav open" : "lp-nav"}>
          <NavLink to="/" end onClick={close}>Home</NavLink>
          <NavLink to="/about" onClick={close}>About</NavLink>
          <NavLink to="/features" onClick={close}>Features</NavLink>
          <NavLink to="/how-it-works" onClick={close}>How it works</NavLink>
          <NavLink to="/pricing" onClick={close}>Plans &amp; Pricing</NavLink>
          <NavLink to="/faq" onClick={close}>FAQ</NavLink>

          <Link
            className="lp-get-started"
            to="/pricing"
            onClick={handleGetStarted}
          >
            Get Started <span>→</span>
          </Link>

          <Link className="lp-login" to="/login" onClick={close}>
            Login <span>↗</span>
          </Link>
        </nav>

      </header>

      <main>
        {page === "home" && <HomePage />}

        {page === "about" && (

        <section className="lp-section lp-problem lp-about-hero">
          <div className="lp-about-glow" aria-hidden="true" />

          <div className="lp-section-intro">
            <div className="lp-eyebrow"><i /> THE CHALLENGE</div>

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

              <article className="lp-about-card" style={{ "--about-delay": "0.12s" }}>
                <span>01</span>
                <b>Disconnected information</b>
                <small>Financial records live in different files and systems.</small>
              </article>

              <article className="lp-about-card" style={{ "--about-delay": "0.24s" }}>
                <span>02</span>
                <b>Unclear commitments</b>
                <small>Upcoming payroll and supplier payments affect available cash.</small>
              </article>

              <article className="lp-about-card" style={{ "--about-delay": "0.36s" }}>
                <span>03</span>
                <b>Uncertain collections</b>
                <small>Late customer payments can change the cash outlook.</small>
              </article>

            </div>
          </div>

        </section>
        )}

        {page === "features" && (

        <section className="lp-section lp-features lp-features-page" id="features">

          <div className="lp-section-heading lp-feature-heading">

            <div>
              <div className="lp-eyebrow">ONE CONNECTED FINANCE VIEW</div>

              <h2>
                Clarity across your
                <br />
                <em>financial operations.</em>
              </h2>
            </div>

            <p>
              Bring important financial information together, understand
              what is happening and explore what may happen next.
            </p>

          </div>

          <div className="lp-feature-grid">

            {features.map(([icon, title, text], i) => (
              <article
                className="lp-feature-card lp-feature-animate"
                key={title}
                style={{ "--feature-delay": `${i * 0.09}s` }}
              >

                <div className="lp-feature-icon">{icon}</div>

                <span className="lp-feature-index">0{i + 1}</span>

                <h3>{title}</h3>

                <p>{text}</p>

                <Link to="/how-it-works">Explore capability ↗</Link>

              </article>
            ))}

          </div>

          <div className="lp-feature-foot lp-feature-foot-animate">
            Also includes transaction categorisation, payroll cost analysis,
            financial health indicators, alerts and downloadable reports.
          </div>

        </section>
        )}

        {page === "how-it-works" && (

        <section className="lp-forecast-band lp-how-forecast">

          <div className="lp-forecast-copy">
            <div className="lp-eyebrow">LOOK AHEAD WITH CONTEXT</div>

            <h2>
              See the cash story
              <br />
              <em>before it unfolds.</em>
            </h2>

            <p>
              Explore future cash positions using current balances,
              expected collections, payroll, supplier payments and other
              known obligations.
            </p>

            <a
              className="lp-button light"
              href={contact}
              target="_blank"
              rel="noreferrer"
            >
              Discuss access ↗
            </a>
          </div>

          <div className="lp-forecast-steps lp-how-forecast-steps">

            {[
              ["07", "Near-term commitments"],
              ["30", "Monthly cash planning"],
              ["60", "Upcoming obligations"],
              ["90", "Forward visibility"],
            ].map(([n, t], i) => (
              <div key={n} style={{ "--step-delay": `${i * 0.1}s` }}>
                <b>{n}</b>
                <span>DAY OUTLOOK</span>
                <small>{t}</small>
              </div>
            ))}

          </div>

          <small className="lp-forecast-disclaimer">
            Forecasts are estimates based on available data and stated
            assumptions, not guaranteed outcomes.
          </small>

        </section>
        )}

        {page === "how-it-works" && (

        <section className="lp-section lp-how lp-how-page" id="how-it-works">

          <div className="lp-section-heading lp-how-heading">

            <div>
              <div className="lp-eyebrow">A CLEARER WORKFLOW</div>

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
                "Configure company details, currency, financial year and accounts."
              ],
              [
                "Import financial data",
                "Upload CSV or Excel files, map columns and review validation results."
              ],
              [
                "Review your position",
                "Explore dashboards, transactions, receivables, payables and budgets."
              ],
              [
                "Plan with insight",
                "Review forecasts, compare scenarios and investigate areas needing attention."
              ],
            ].map(([title, desc], i) => (
              <article
                key={title}
                style={{ "--step-delay": `${i * 0.12}s` }}
              >
                <span>0{i + 1}</span>
                <div className="lp-step-line" />
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}

          </div>

        </section>
        )}

        {page === "about" && (

        <section className="lp-audience lp-about-audience">

          <div className="lp-audience-copy">

            <div className="lp-eyebrow">DESIGNED FOR BUSINESS FINANCE</div>

            <h2>
              Useful visibility for
              <br />
              <em>the people behind the numbers.</em>
            </h2>

            <p>
              Built for organisations that need a clearer understanding
              of cash, commitments and business performance.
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
        )}

        {page === "pricing" && (

        <section className="lp-section lp-pricing lp-pricing-page" id="pricing">

          <div className="lp-section-heading lp-pricing-heading">

            <div>
              <div className="lp-eyebrow">SUBSCRIPTION OPTIONS</div>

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
                  className={billing === "monthly" ? "active" : ""}
                  onClick={() => setBilling("monthly")}
                >
                  Monthly
                </button>

                <button
                  className={billing === "annual" ? "active" : ""}
                  onClick={() => setBilling("annual")}
                >
                  Annual
                </button>

              </div>

              {billing === "annual" && (
                <small>
                  Annual plan pricing is available on enquiry; the
                  specification does not list annual amounts.
                </small>
              )}

            </div>

          </div>

          <div className="lp-plan-grid">

            {plans.map((p, index) => (
              <article
                className={`lp-plan lp-plan-animate${p.featured ? " featured" : ""}`}
                key={p.name}
                style={{ "--pricing-delay": `${index * 0.1}s` }}
              >

                {p.badge && (
                  <div className="lp-popular">
                    {p.badge}
                  </div>
                )}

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
                      {item}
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
                    {checkoutLoading ? "Please wait..." : "Select Plans →"}
                  </button>
                )}

              </article>
            ))}

          </div>

          <p className="lp-pricing-note lp-pricing-note-animate">
            Prices shown in INR, as listed in the product specification.
            Confirm current availability, taxes, billing terms and plan
            limits with Alpha Auron.
          </p>

        </section>
        )}

        {page === "pricing" && (
        <section className="lp-pricing-capabilities">
          <div className="lp-pricing-capabilities-heading">
            <div className="lp-eyebrow"><i /> PLATFORM CAPABILITIES</div>
            <h2>Explore what your finance team can <em>see more clearly.</em></h2>
            <p>Capabilities and usage limits vary by subscription plan.</p>
          </div>
          <div className="lp-pricing-capability-grid">
            {features.map(([icon, title, text], index) => (
              <Link
                className="lp-pricing-capability"
                to="/features"
                key={title}
                style={{ "--capability-delay": `${index * 0.08}s` }}
              >
                <span className="lp-pricing-capability-icon">{icon}</span>
                <strong>{title}</strong>
                <small>{text}</small>
                <b>Explore feature <span aria-hidden="true">→</span></b>
              </Link>
            ))}
          </div>
        </section>
        )}

        {page === "about" && (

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
              Actuals, estimates, forecasts and assumptions are distinguished.
            </b>
          </div>

          <div>
            <span>03 / HUMAN CONTROL</span>
            <b>
              Decision support for management — not autonomous financial execution.
            </b>
          </div>

        </section>
        )}

        {page === "faq" && (

        <section className="lp-section lp-faq lp-faq-page" id="faq">

          <div className="lp-faq-title">

            <div className="lp-eyebrow">NEED TO KNOW MORE?</div>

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
              <article
                className={faq === i ? "open lp-faq-animate" : "lp-faq-animate"}
                key={q}
                style={{ "--faq-delay": `${i * 0.1}s` }}
              >

                <button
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
        )}

        {page === "faq" && (
        <section className="lp-faq-cta">
          <div>
            <span className="lp-eyebrow"><i /> STILL HAVE QUESTIONS?</span>
            <h2>Let’s find the right <em>starting point.</em></h2>
            <p>Explore the plans or talk with the Alpha Auron team about product access.</p>
          </div>
          <div className="lp-faq-cta-actions">
            <Link className="lp-button primary" to="/pricing">Plans &amp; Pricing <span>→</span></Link>
            <a className="lp-button dark-outline" href={contact} target="_blank" rel="noreferrer">
              Contact the team ↗
            </a>
          </div>
        </section>
        )}

        {page === "pricing" && (

        <section className="lp-final-cta">

          <div className="lp-eyebrow">
            AURON CFO COPILOT · ALPHA AURON
          </div>

          <h2>
            Make your next financial
            <br />
            <em>decision with more clarity.</em>
          </h2>

          <p>
            Connect with our team to discuss product access and
            subscription options.
          </p>

          <div className="lp-actions">

            <Link className="lp-button primary" to="/pricing" onClick={handleGetStarted}>
              Get Started →
            </Link>

            <a
              className="lp-button dark-outline"
              href={contact}
              target="_blank"
              rel="noreferrer"
            >
              Contact Sales ↗
            </a>

            <Link className="lp-button dark-outline" to="/login">
              Existing customer? Login
            </Link>

          </div>

        </section>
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

            <div className="lp-eyebrow">SECURE CHECKOUT</div>

            <h2 id="checkout-title">
              Start your {selectedPlan} plan
            </h2>

            <p>
              Enter your email address. After successful payment,
              we'll send your registration link to this email.
            </p>

            <form onSubmit={handlePublicCheckout}>
              <label htmlFor="checkout-email">
                Email address
              </label>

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
              Your account registration will happen after payment
              verification. Login access is subject to organisation approval.
            </small>
          </div>
        </div>
      )}

      {/* FOOTER */}

      <footer className="lp-footer">

        <div className="lp-footer-main">

          <Link className="lp-brand" to="/">

            <span className="lp-brand-symbol">
              <AuronLogo />
            </span>

            <span>
              <b>AURON</b>
              <small>CFO COPILOT</small>
            </span>

          </Link>

          <p>
            Know your numbers. Forecast your future.
            <br />
            Make smarter financial decisions.
          </p>

          <div className="lp-footer-links">
            <Link to="/features">Features</Link>
            <Link to="/pricing">Plans &amp; Pricing</Link>
            <Link to="/faq">FAQ</Link>
            <Link to="/login">Login</Link>
          </div>

        </div>

        <div className="lp-footer-bottom">
          <span>© {new Date().getFullYear()} Alpha Auron. All rights reserved.</span>
          <div>
            <a href={contact} target="_blank" rel="noreferrer">Contact</a>
          </div>
        </div>

      </footer>

    </div>
  );
}