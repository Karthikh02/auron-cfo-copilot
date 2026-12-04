import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { apiRequest } from "../auth/AuthService";
import { useSubscription } from "./useSubscription";

const PLAN_CARDS = [
  {
    key: "starter",
    name: "Starter",
    priceLabel: "₹1,499 / month",
    amountPaise: 149900,
    audience: "Small businesses — Core Essentials",
    items: [
      "Up to 7 additional team members (owner excluded)",
      "10 CSV/Excel imports per month",
      "Up to 3 branches & 4 departments",
      "Basic financial dashboard & summaries",
      "7-day & 30-day cash-flow forecasts",
      "CSV report exports & 100 AI questions/mo",
    ],
  },
  {
    key: "growth",
    name: "Growth",
    priceLabel: "₹3,999 / month",
    amountPaise: 399900,
    audience: "Growing companies — Full Forecasting & AR/AP",
    featured: true,
    items: [
      "Up to 10 team users & 50 imports/month",
      "Up to 3 branches & 10 departments",
      "AR & AP intelligence + ageing buckets",
      "7 / 30 / 60 / 90-day cash-flow forecasts",
      "Budget vs Actual & What-if Simulator",
      "Alerts, PDF/Excel exports & 500 AI questions/mo",
    ],
  },
  {
    key: "business",
    name: "Business",
    priceLabel: "₹9,999 / month",
    amountPaise: 999900,
    audience: "Established businesses — Full Intelligence",
    items: [
      "Up to 50 team users & 500 imports/month",
      "25 branches & 50 departments",
      "Unlimited AI CFO Assistant questions",
      "Advanced What-if scenarios & Cash Runway",
      "Custom categories & Audit Logs",
      "Advanced & Management Intelligence panels",
    ],
  },
  {
    key: "enterprise",
    name: "Enterprise",
    priceLabel: "Custom pricing",
    amountPaise: null,
    audience: "Larger organisations — Dedicated Platform",
    items: [
      "Custom unlimited users, imports & AI",
      "Direct bank/accounting integrations & webhooks",
      "Multi-entity consolidation & custom models",
      "SSO, configurable retention & enterprise audit",
      "Dedicated onboarding & SLA support",
    ],
  },
];

function UsageChart({ metrics }) {
  const nearLimitCount = metrics.filter((metric) => {
    const limit = Number(metric.limit) || 0;
    const used = Number(metric.used) || 0;
    return limit < 999999 && limit > 0 && used / limit >= 0.85;
  }).length;

  return (
    <section className="billing-usage-chart" aria-labelledby="billing-usage-title">
      <header className="billing-usage-header">
        <div>
          <span className="billing-section-eyebrow">USAGE ANALYTICS</span>
          <h2 id="billing-usage-title">Plan usage overview</h2>
          <p>See how your organisation is using its included limits.</p>
        </div>
        <span
          className={`billing-usage-status${nearLimitCount ? " is-warning" : ""}`}
        >
          {nearLimitCount
            ? `${nearLimitCount} ${nearLimitCount === 1 ? "limit" : "limits"} nearly reached`
            : "Within plan limits"}
        </span>
      </header>

      <div className="billing-usage-plot-scroll">
        <div className="billing-usage-plot" role="list">
          {metrics.map((metric) => {
            const used = Number(metric.used) || 0;
            const limit = Number(metric.limit) || 0;
            const isUnlimited = limit >= 999999;
            const percentage =
              isUnlimited || limit === 0
                ? 0
                : Math.min(100, Math.round((used / limit) * 100));
            const isNearLimit =
              !isUnlimited && limit > 0 && percentage >= 85;
            const limitLabel = isUnlimited ? "Unlimited" : limit;
            const usageLabel = isUnlimited
              ? `${used} used, no limit`
              : `${used} of ${limit}`;

            return (
              <div
                className={`billing-usage-column${isNearLimit ? " is-near-limit" : ""}${isUnlimited ? " is-unlimited" : ""}`}
                key={metric.label}
                role="listitem"
              >
                <div className="billing-usage-column-meta">
                  <strong>{isUnlimited ? "∞" : `${percentage}%`}</strong>
                  <span>
                    {used} / {limitLabel}
                  </span>
                </div>
                <div
                  className="billing-usage-column-track"
                  role="progressbar"
                  aria-label={`${metric.label} usage`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percentage}
                  aria-valuetext={usageLabel}
                >
                  <span style={{ height: `${percentage}%` }} />
                </div>
                <span className="billing-usage-column-label">
                  {metric.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export function PlanGateBanner({
  user,
  requiredPlan = "growth",
  featureName = "This feature",
  compact = false,
}) {
  const navigate = useNavigate();
  const planTitle =
    requiredPlan === "business"
      ? "Business (₹9,999/month)"
      : requiredPlan === "enterprise"
      ? "Enterprise"
      : "Growth (₹3,999/month)";

  return (
    <div
      role="status"
      style={{
        padding: compact ? "10px 14px" : "16px 18px",
        borderRadius: "10px",
        border: "1px solid #f59e0b",
        background: "#fffbeb",
        color: "#78350f",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
        flexWrap: "wrap",
        marginBottom: "14px",
      }}
    >
      <div>
        <strong style={{ display: "block", fontSize: "14px" }}>
          {featureName} requires the {planTitle} plan
        </strong>
        <span style={{ fontSize: "13px" }}>
          Your organisation is currently on a lower tier. Upgrade in Subscription &amp; Billing to unlock this capability.
        </span>
      </div>
      <button
        type="button"
        className="fm-button"
        onClick={() => navigate("/subscription", { state: { user } })}
      >
        View &amp; Upgrade Plan
      </button>
    </div>
  );
}

export default function SubscriptionBilling({ user, orgId }) {
  const { subscription, loading, error, refreshSubscription } = useSubscription(orgId);
  const [selectedPlan, setSelectedPlan] = useState("growth");
  const [paying, setPaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const currentPlanKey = subscription?.plan || "starter";
  const starterCard = PLAN_CARDS.find((p) => p.key === "starter");
  const currentCard =
    PLAN_CARDS.find((p) => p.key === currentPlanKey) ||
    (subscription?.is_demo ? starterCard : null);
  const daysRemaining = subscription?.days_remaining;
  const planDurationDays = subscription?.plan === "enterprise" ? 365 : 30;
  const remainingPercentage = Number.isFinite(daysRemaining)
    ? Math.min(100, Math.max(0, (daysRemaining / planDurationDays) * 100))
    : 100;
  const usageMetrics = [
    {
      label: subscription?.limits?.owner_excluded_from_user_limit
        ? "Team members (owner excluded)"
        : "Team users",
      used: subscription?.usage?.users,
      limit: subscription?.limits?.max_users,
    },
    {
      label: "Monthly imports",
      used: subscription?.usage?.monthly_imports,
      limit: subscription?.limits?.max_imports_per_month,
    },
    {
      label: "AI CFO questions",
      used: subscription?.usage?.ai_questions,
      limit: subscription?.limits?.ai_question_limit,
    },
    {
      label: "Branches",
      used: subscription?.usage?.branches,
      limit: subscription?.limits?.max_branches,
    },
    {
      label: "Departments",
      used: subscription?.usage?.departments,
      limit: subscription?.limits?.max_departments,
    },
  ];

  const startRazorpay = async (targetPlanKey) => {
    const card = PLAN_CARDS.find((p) => p.key === targetPlanKey);
    if (!card || !card.amountPaise) {
      setStatusMsg("Enterprise plans use custom pricing. Please contact Alpha Auron sales.");
      return;
    }
    if (paying) return;
    if (!window.Razorpay) {
      setStatusMsg("Razorpay checkout script failed to load.");
      return;
    }

    setPaying(true);
    setStatusMsg("");
    try {
      const order = await apiRequest("/ai/billing/create-order/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Organisation-ID": String(orgId),
        },
        body: JSON.stringify({
          plan: card.key,
          amount: card.amountPaise,
          email: user?.email || "",
        }),
      });

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Auron CFO Copilot",
        description: `${card.name} Plan (30 Days)`,
        order_id: order.order_id,
        prefill: { email: user?.email || "" },
        theme: { color: "#ed3448" },
        handler: async (response) => {
          try {
            const verified = await apiRequest("/ai/billing/verify-payment/", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "X-Organisation-ID": String(orgId),
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
                plan: card.key,
              }),
            });
            if (verified?.status === "success") {
              setStatusMsg(`${card.name} plan activated for your organisation!`);
              await refreshSubscription();
            } else {
              setStatusMsg(verified?.error || "Payment verification failed.");
            }
          } catch (verifyErr) {
            setStatusMsg(verifyErr?.message || "Payment verification failed.");
          }
        },
      });
      rzp.open();
    } catch (err) {
      setStatusMsg(err?.message || "Unable to open Razorpay checkout.");
    } finally {
      setPaying(false);
    }
  };

  return (
    <div style={{ display: "grid", gap: "18px" }}>
      {loading && <p className="fm-muted">Loading organisation subscription...</p>}
      {error && <p className="fm-muted" style={{ color: "#dc2626" }}>{error}</p>}

      {subscription && (
        <>
          <section className="billing-plan-summary">
            <div className="billing-plan-heading">
              <div className="billing-plan-copy">
                <span className="billing-section-eyebrow">
                  Active Organisation Plan
                </span>
                <div className="billing-plan-title-line">
                  <h2>{subscription.plan_name}</h2>
                  <span
                    className={`billing-plan-status${subscription.is_demo ? " is-demo" : ""}`}
                  >
                    {subscription.is_demo
                      ? "DEMO ACCESS"
                      : subscription.status?.toUpperCase()}
                  </span>
                </div>
                <p>
                  {subscription.is_demo && starterCard
                    ? `Demo access · ${starterCard.priceLabel} after demo`
                    : currentCard
                      ? currentCard.priceLabel
                      : "Custom pricing"}
                </p>
              </div>
              <div
                className="billing-plan-countdown"
                style={{ "--billing-remaining": `${remainingPercentage}%` }}
                role="img"
                aria-label={
                  daysRemaining === null || daysRemaining === undefined
                    ? "This plan has no expiration date"
                    : `${daysRemaining} days remaining on this plan`
                }
              >
                <div className="billing-plan-countdown-content">
                  <strong>
                    {daysRemaining === null || daysRemaining === undefined
                      ? "∞"
                      : daysRemaining}
                  </strong>
                  <span>
                    {daysRemaining === null || daysRemaining === undefined
                      ? "No expiry"
                      : "days left"}
                  </span>
                </div>
              </div>
            </div>
            <div className="billing-plan-facts">
              <div>
                <span>Time remaining</span>
                <strong>
                  {subscription.days_remaining === null
                    ? "No expiry"
                    : `${subscription.days_remaining} days`}
                </strong>
              </div>
              <div>
                <span>Export formats</span>
                <strong>
                  {subscription.limits?.export_formats?.join(", ").toUpperCase() || "—"}
                </strong>
              </div>
              <div>
                <span>Forecast range</span>
                <strong>
                  Up to {subscription.limits?.max_forecast_days || "—"} days
                </strong>
              </div>
            </div>
          </section>
          <UsageChart metrics={usageMetrics} />
        </>
      )}

      <div className="billing-plan-grid">
        {PLAN_CARDS.map((card) => {
          const isCurrent =
            currentPlanKey === card.key && !subscription?.is_demo;
          const isSelected = selectedPlan === card.key;
          return (
            <div
              key={card.key}
              onClick={() => setSelectedPlan(card.key)}
              className={[
                "billing-plan-card",
                isCurrent ? "is-current" : "",
                isSelected ? "is-selected" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              <div>
                <div className="billing-plan-card-heading">
                  <strong>{card.name}</strong>
                  {isCurrent && (
                    <span className="billing-plan-tag is-current">CURRENT</span>
                  )}
                  {!isCurrent && card.featured && (
                    <span className="billing-plan-tag is-recommended">
                      RECOMMENDED
                    </span>
                  )}
                </div>
                <div className="billing-plan-price">
                  {card.priceLabel}
                </div>
                <div className="billing-plan-audience">
                  {card.audience}
                </div>
                <ul className="billing-plan-features">
                  {card.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                className="fm-button"
                disabled={paying || isCurrent}
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPlan(card.key);
                  startRazorpay(card.key);
                }}
              >
                {isCurrent
                  ? "Current Plan"
                  : card.amountPaise
                  ? paying && isSelected
                    ? "Opening Razorpay..."
                    : `Upgrade to ${card.name}`
                  : "Contact Sales"}
              </button>
            </div>
          );
        })}
      </div>

      {statusMsg && (
        <p className="fm-muted" style={{ fontWeight: 600 }}>
          {statusMsg}
        </p>
      )}
    </div>
  );
}
