import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSubscription } from "./useSubscription";

function getOrganizationId(user) {
  const organization = user?.organizations?.[0];
  return (
    organization?.organization_id ??
    organization?.organization?.id ??
    organization?.id ??
    user?.organization_id ??
    user?.organization?.id ??
    null
  );
}

function formatRemainingTime(milliseconds) {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value) => String(value).padStart(2, "0");

  return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

function DemoLimit({ label, value }) {
  return (
    <div className="demo-access-limit">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function DemoAccessSummary({ user }) {
  const navigate = useNavigate();
  const organizationId = getOrganizationId(user);
  const { subscription, loading, error } = useSubscription(organizationId);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!subscription?.is_demo || !subscription.expires_at) return undefined;

    const timerId = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timerId);
  }, [subscription?.is_demo, subscription?.expires_at]);

  if (loading) return null;

  if (error) {
    return (
      <section className="demo-access-card" role="alert">
        <strong>Demo access details are unavailable.</strong>
        <p>{error}</p>
      </section>
    );
  }

  if (!subscription?.is_demo) return null;

  const expiresAt = subscription.expires_at
    ? Date.parse(subscription.expires_at)
    : Number.NaN;
  const hasExpiry = Number.isFinite(expiresAt);
  const remaining = hasExpiry && now ? Math.max(0, expiresAt - now) : null;
  const expired = remaining !== null && remaining === 0;
  const limits = subscription.limits || {};
  const usage = subscription.usage || {};
  const starterPlan = subscription.available_plans?.find(
    (plan) => plan.key === "starter",
  );
  const starterPrice =
    starterPlan?.monthly_price_inr?.toLocaleString("en-IN") || "1,499";
  const forecastAccess =
    limits.max_forecast_days >= 30
      ? "7-day and 30-day"
      : `Up to ${limits.max_forecast_days || 0} days`;
  const exportAccess = (limits.export_formats || [])
    .map((format) => format.toUpperCase())
    .join(", ") || "None";

  return (
    <section className="demo-access-card">
      <div className="demo-access-heading">
        <div>
          <span className="dashboard-eyebrow">DEMO WORKSPACE</span>
          <h2>{expired ? "Your demo period has ended" : "Your demo access"}</h2>
          <p>
            {expired
              ? "Your demo period has ended. Choose a paid plan to continue using Auron CFO Copilot."
              : `Demo limits remain separate from paid Starter. Afterward, Starter is ₹${starterPrice} per month.`}
          </p>
        </div>
        <div className={`demo-access-countdown${expired ? " expired" : ""}`}>
          <span>{expired ? "DEMO ENDED" : "TIME REMAINING"}</span>
          <strong>
            {expired
              ? "Expired"
              : remaining !== null
                ? formatRemainingTime(remaining)
                : hasExpiry
                  ? "Calculating..."
                  : "Expiry unavailable"}
          </strong>
        </div>
      </div>

      <div className="demo-access-limits">
        <DemoLimit
          label="Team users"
          value={`${usage.users || 0} / ${limits.max_users ?? "—"}`}
        />
        <DemoLimit
          label="Imports per month"
          value={`${usage.monthly_imports || 0} / ${limits.max_imports_per_month ?? "—"}`}
        />
        <DemoLimit
          label="Branches"
          value={`${usage.branches || 0} / ${limits.max_branches ?? "—"}`}
        />
        <DemoLimit
          label="Departments"
          value={`${usage.departments || 0} / ${limits.max_departments ?? "—"}`}
        />
        <DemoLimit
          label="AI questions per month"
          value={`${usage.ai_questions || 0} / ${limits.ai_question_limit ?? "—"}`}
        />
        <DemoLimit label="Forecasts" value={forecastAccess} />
        <DemoLimit label="Exports" value={`${exportAccess} only`} />
      </div>

      <button
        type="button"
        className="dashboard-secondary-button demo-access-upgrade"
        onClick={() => navigate("/subscription", { state: { user } })}
      >
        {expired ? "Choose a paid plan" : "View paid plans"}
      </button>
    </section>
  );
}
