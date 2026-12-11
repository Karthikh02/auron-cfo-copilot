import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import FinanceIcon from "../../components/icons/FinanceIcon";
import { apiRequest, setOrganisationId } from "../auth/AuthService";
import DemoAccessSummary from "./DemoAccessSummary";

function resolveOrganizationId(user, fallbackOrg) {
  const firstOrg = Array.isArray(user?.organizations)
    ? user.organizations[0]
    : null;

  const storedId =
    typeof window !== "undefined"
      ? localStorage.getItem("org_id") ||
        localStorage.getItem("X-Organisation-ID") ||
        localStorage.getItem("organization_id") ||
        localStorage.getItem("organisation_id")
      : null;

  return (
    fallbackOrg?.organization_id ??
    fallbackOrg?.organization?.id ??
    fallbackOrg?.id ??
    firstOrg?.organization_id ??
    firstOrg?.organization?.id ??
    firstOrg?.id ??
    user?.organization_id ??
    user?.organization?.id ??
    storedId ??
    null
  );
}

function BusinessOwnerDashboard() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const [resolvedOrg, setResolvedOrg] = useState(
    () => user?.organizations?.[0] || user?.organization || null
  );

  const [dashboardData, setDashboardData] = useState({
    accounts: [],
    openingBalances: [],
    departments: [],
    categories: [],
    cashMovement: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [trendError, setTrendError] = useState("");
  const [trendChartType, setTrendChartType] = useState("area");

  // Convert API response into a list.
  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  const resolveOrganization = async () => {
    let org = user?.organizations?.[0] || user?.organization || null;
    let orgId = resolveOrganizationId(user, org);

    if (!org || !orgId) {
      try {
        const orgResponse = await apiRequest("/organizations/");
        const orgList = getList(orgResponse);
        if (orgList.length > 0) {
          org = orgList[0];
          orgId =
            org.organization_id ??
            org.organization?.id ??
            org.id ??
            orgId;
        }
      } catch (_) {
        // Ignore if endpoint is not used or returns empty
      }
    }

    if (org) {
      setResolvedOrg((prev) => ({ ...prev, ...org }));
    }

    if (orgId) {
      setOrganisationId(orgId);
    }

    return { org, orgId };
  };

  // Fetch dashboard information.
  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");
    setTrendError("");

    try {
      const { orgId: organizationId } = await resolveOrganization();

      const trendRequest = organizationId
        ? apiRequest(
            `/transactions/analytics/?organization_id=${encodeURIComponent(
              organizationId
            )}&period=monthly&horizon_days=30`
          )
            .then((data) => ({ data }))
            .catch((requestError) => ({ error: requestError }))
        : Promise.resolve({
            error: new Error("Organization ID is not available."),
          });

      const dashboardRequest = Promise.all([
        apiRequest("/organizations/cash-accounts/"),
        apiRequest("/organizations/bank-accounts/"),
        apiRequest("/organizations/opening-balances/"),
        apiRequest("/organizations/departments/"),
        apiRequest("/organizations/categories/"),
      ])
        .then((data) => ({ data }))
        .catch((requestError) => ({ error: requestError }));

      const [dashboardResult, trendResult] = await Promise.all([
        dashboardRequest,
        trendRequest,
      ]);

      const cashMovement = Array.isArray(trendResult.data?.cash_movement)
        ? trendResult.data.cash_movement.slice(-6)
        : [];
      if (trendResult.error) {
        setTrendError(
          trendResult.error.message || "Unable to load financial trends."
        );
      }

      if (dashboardResult.error) {
        setDashboardData((current) => ({ ...current, cashMovement }));
        throw dashboardResult.error;
      }

      const [
        cashData,
        bankData,
        openingBalanceData,
        departmentData,
        categoryData,
      ] = dashboardResult.data;
      const cashAccounts = getList(cashData);
      const bankAccounts = getList(bankData);

      setDashboardData({
        accounts: [...cashAccounts, ...bankAccounts],
        openingBalances: getList(openingBalanceData),
        departments: getList(departmentData),
        categories: getList(categoryData),
        cashMovement,
      });
    } catch (err) {
      setError(err.message || "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  };

  // Check login and load dashboard data.
  useEffect(() => {
    if (!user) {
      navigate("/", { replace: true });
      return;
    }

    fetchDashboardData();
  }, [user, navigate]);

  if (!user) {
    return null;
  }

  const organization = resolvedOrg;

  // Calculate dashboard summaries.
  const activeAccounts = dashboardData.accounts.filter(
    (account) => account.is_active
  );

  const activeDepartments = dashboardData.departments.filter(
    (department) => department.is_active
  );

  const activeCategories = dashboardData.categories.filter(
    (category) => category.is_active
  );

  const revenueCategories = dashboardData.categories.filter(
    (category) => category.category_type === "revenue"
  );

  const expenseCategories = dashboardData.categories.filter(
    (category) => category.category_type === "expense"
  );

  const summaryCards = [
    {
      title: "Financial Accounts",
      value: dashboardData.accounts.length,
      description: `${activeAccounts.length} active accounts`,
      icon: "accounts",
    },
    {
      title: "Opening Balances",
      value: dashboardData.openingBalances.length,
      description: "Balance records",
      icon: "balances",
    },
    {
      title: "Departments",
      value: dashboardData.departments.length,
      description: `${activeDepartments.length} active departments`,
      icon: "departments",
    },
    {
      title: "Categories",
      value: dashboardData.categories.length,
      description: `${activeCategories.length} active categories`,
      icon: "categories",
    },
    {
      title: "Revenue Categories",
      value: revenueCategories.length,
      description: "Revenue classification",
      icon: "revenue",
    },
    {
      title: "Expense Categories",
      value: expenseCategories.length,
      description: "Expense classification",
      icon: "expenses",
    },
  ];

  const workspaceMetrics = [
    { label: "Active financial accounts", value: activeAccounts.length, path: "/financial-settings" },
    { label: "Opening balance records", value: dashboardData.openingBalances.length, path: "/financial-settings" },
    { label: "Active departments", value: activeDepartments.length, path: "/departments" },
    { label: "Revenue categories", value: revenueCategories.length, path: "/categories" },
    { label: "Expense categories", value: expenseCategories.length, path: "/categories" },
  ];
  const maxWorkspaceMetric = Math.max(
    1,
    ...workspaceMetrics.map((metric) => metric.value)
  );
  const workspaceMetricIcons = {
    "Active financial accounts": "accounts",
    "Opening balance records": "balances",
    "Active departments": "departments",
    "Revenue categories": "revenue",
    "Expense categories": "expenses",
  };
  const cashMovement = dashboardData.cashMovement;
  const maxCashMovement = Math.max(
    1,
    ...cashMovement.flatMap((item) => [
      Number(item.total_inflow) || 0,
      Number(item.total_outflow) || 0,
    ])
  );
  const currency = organization?.base_currency || "INR";
  const formatCurrency = (amount) => {
    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      }).format(Number(amount) || 0);
    } catch {
      return `${currency} ${(Number(amount) || 0).toLocaleString("en-IN")}`;
    }
  };
  const trendPoints = cashMovement.map((item, index) => {
    const x = cashMovement.length < 2
      ? 400
      : 48 + (index / (cashMovement.length - 1)) * 704;
    const revenue = Math.max(0, Number(item.total_inflow) || 0);
    const expenses = Math.max(0, Number(item.total_outflow) || 0);
    return {
      period: item.period,
      x,
      revenue,
      expenses,
      revenueY: 194 - (revenue / maxCashMovement) * 145,
      expensesY: 194 - (expenses / maxCashMovement) * 145,
    };
  });
  const trendLine = (key) =>
    trendPoints.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point[key]}`).join(" ");
  const trendArea = (key) => {
    if (!trendPoints.length) return "";
    const first = trendPoints[0];
    const last = trendPoints[trendPoints.length - 1];
    return `M ${first.x} 204 ${trendPoints.map((point) => `L ${point.x} ${point[key]}`).join(" ")} L ${last.x} 204 Z`;
  };
  const trendTotals = cashMovement.reduce(
    (totals, item) => ({
      revenue: totals.revenue + (Number(item.total_inflow) || 0),
      expenses: totals.expenses + (Number(item.total_outflow) || 0),
    }),
    { revenue: 0, expenses: 0 },
  );

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="business-dashboard">

        {/* PAGE HEADER */}
        <section className="dashboard-welcome">
          <div>
            <span className="dashboard-eyebrow">
              BUSINESS OWNER WORKSPACE
            </span>

            <h1>
              Welcome, {user.full_name || "Business Owner"}
            </h1>

            <p>
              Manage your organization's financial information
              from one place.
            </p>
          </div>

          <button
            type="button"
            className="dashboard-refresh-button"
            onClick={fetchDashboardData}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "↻ Refresh Dashboard"}
          </button>
        </section>

        {/* DASHBOARD SUMMARY */}
        <section className="dashboard-overview">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                FINANCIAL SUMMARY
              </span>
              <h2>Dashboard Overview</h2>
            </div>
          </div>

          {loading ? (
            <div className="dashboard-loading">
              Loading dashboard information...
            </div>
          ) : (
            <div className="dashboard-summary-grid">
              {summaryCards.map((card) => (
                <div
                  className="dashboard-stat-card"
                  key={card.title}
                >
                  <div className="dashboard-stat-top">
                    <span>{card.title}</span>
                    <span className="dashboard-stat-icon">
                      <FinanceIcon name={card.icon} />
                    </span>
                  </div>

                  <h3>{card.value}</h3>
                  <p>{card.description}</p>
                </div>
              ))}
            </div>
          )}
        </section>

        <DemoAccessSummary user={user} />

        {/* ERROR MESSAGE */}
        {error && (
          <div className="dashboard-error">
            <strong>Unable to load dashboard data:</strong> {error}
          </div>
        )}

        {/* ORGANIZATION INFORMATION */}
        <section className="dashboard-organization-card">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                YOUR WORKSPACE
              </span>
              <h2>Organization Information</h2>
            </div>
          </div>

          <div className="organization-details-grid">
            <div className="organization-detail">
              <span>Company Name</span>
              <strong>
                {organization?.organization_name ||
                  organization?.name ||
                  "Not available"}
              </strong>
            </div>

            <div className="organization-detail">
              <span>Your Role</span>
              <strong>
                {organization?.role || "Business Owner"}
              </strong>
            </div>

            <div className="organization-detail">
              <span>Your Name</span>
              <strong>{user.full_name || "Not available"}</strong>
            </div>

            <div className="organization-detail">
              <span>Email Address</span>
              <strong>{user.email || "Not available"}</strong>
            </div>
          </div>
        </section>

        {/* LIVE WORKSPACE CHART */}
        <section className="dashboard-chart-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">WORKSPACE SNAPSHOT</span>
              <h2>Organization setup</h2>
              <p>Current counts from your organization records</p>
            </div>
          </div>

          {loading ? (
            <p className="dashboard-loading">Loading chart data...</p>
          ) : workspaceMetrics.some((metric) => metric.value > 0) ? (
            <div className="dashboard-setup-grid">
              {workspaceMetrics.map((metric, index) => (
                <button
                  className="dashboard-setup-card"
                  key={metric.label}
                  type="button"
                  aria-label={`Open ${metric.label}`}
                  onClick={() => navigate(metric.path, { state: { user } })}
                  style={{ "--setup-delay": `${index * 65}ms` }}
                >
                  <div className="dashboard-setup-card-top">
                    <span className="dashboard-setup-icon">
                      <FinanceIcon name={workspaceMetricIcons[metric.label]} />
                    </span>
                    <strong>{String(metric.value).padStart(2, "0")}</strong>
                  </div>
                  <span className="dashboard-setup-label">{metric.label}</span>
                  <div className="dashboard-setup-track" aria-hidden="true">
                    <span
                      className="dashboard-setup-fill"
                      style={{ width: metric.value ? `${Math.max(6, (metric.value / maxWorkspaceMetric) * 100)}%` : "0%" }}
                    />
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <p className="dashboard-empty">
              Add accounts, balances, departments, or categories to see your workspace chart.
            </p>
          )}
        </section>

        <section className="dashboard-trend-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">FINANCIAL PERFORMANCE</span>
              <h2>Revenue and expense trend</h2>
              <p>Monthly transaction totals from the last six available periods</p>
            </div>
            <div className="dashboard-chart-toggle" role="group" aria-label="Trend chart type">
              <button
                type="button"
                className={trendChartType === "area" ? "active" : ""}
                aria-pressed={trendChartType === "area"}
                onClick={() => setTrendChartType("area")}
              >
                Area
              </button>
              <button
                type="button"
                className={trendChartType === "bar" ? "active" : ""}
                aria-pressed={trendChartType === "bar"}
                onClick={() => setTrendChartType("bar")}
              >
                Bars
              </button>
            </div>
          </div>

          {loading ? (
            <p className="dashboard-loading">Loading financial trends...</p>
          ) : trendError ? (
            <p className="dashboard-empty">{trendError}</p>
          ) : cashMovement.length > 0 ? (
            <>
              <div className="dashboard-trend-summary">
                <div className="dashboard-trend-total revenue">
                  <span><i /> Revenue</span>
                  <strong>{formatCurrency(trendTotals.revenue)}</strong>
                </div>
                <div className="dashboard-trend-total expenses">
                  <span><i /> Expenses</span>
                  <strong>{formatCurrency(trendTotals.expenses)}</strong>
                </div>
                <small>Last six periods · {currency}</small>
              </div>
              <div className="dashboard-trend-chart-wrap">
                <svg
                  className="dashboard-trend-area-chart"
                  viewBox="0 0 800 250"
                  role="img"
                  aria-label={`Monthly revenue and expenses: ${cashMovement.map((item) => `${item.period}, revenue ${formatCurrency(item.total_inflow)}, expenses ${formatCurrency(item.total_outflow)}`).join("; ")}`}
                >
                  <defs>
                    <linearGradient id="dashboardRevenueFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e53935" stopOpacity="0.24" />
                      <stop offset="100%" stopColor="#e53935" stopOpacity="0.01" />
                    </linearGradient>
                    <linearGradient id="dashboardExpenseFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#353741" stopOpacity="0.16" />
                      <stop offset="100%" stopColor="#353741" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>
                  {[50, 95, 140, 185].map((y) => (
                    <line key={y} x1="40" x2="760" y1={y} y2={y} className="dashboard-chart-gridline" />
                  ))}
                  {trendChartType === "area" ? (
                    <>
                      <path d={trendArea("expensesY")} fill="url(#dashboardExpenseFill)" />
                      <path d={trendArea("revenueY")} fill="url(#dashboardRevenueFill)" />
                      <path d={trendLine("expensesY")} className="dashboard-trend-line expenses" />
                      <path d={trendLine("revenueY")} className="dashboard-trend-line revenue" />
                    </>
                  ) : trendPoints.map((point) => (
                    <g key={`bars-${point.period}`}>
                      <rect x={point.x - 10} y={point.revenueY} width="8" height={204 - point.revenueY} rx="4" className="dashboard-trend-bar revenue" />
                      <rect x={point.x + 2} y={point.expensesY} width="8" height={204 - point.expensesY} rx="4" className="dashboard-trend-bar expenses" />
                    </g>
                  ))}
                  {trendPoints.map((point) => (
                    <g key={point.period}>
                      {trendChartType === "area" && (
                        <>
                          <circle cx={point.x} cy={point.expensesY} r="4" className="dashboard-trend-point expenses" />
                          <circle cx={point.x} cy={point.revenueY} r="4" className="dashboard-trend-point revenue" />
                        </>
                      )}
                      <text x={point.x} y="232" textAnchor="middle" className="dashboard-chart-period">{point.period}</text>
                    </g>
                  ))}
                </svg>
              </div>
            </>
          ) : (
            <p className="dashboard-empty">
              No transaction trend data is available yet. Add revenue or
              expense transactions to see this chart.
            </p>
          )}
        </section>

        {/* FINANCIAL ACCOUNTS */}
        <section className="dashboard-data-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                ACCOUNT MANAGEMENT
              </span>
              <h2>Financial Accounts</h2>
            </div>

            <button
              type="button"
              className="dashboard-secondary-button"
              onClick={() =>
                navigate("/financial-settings", { state: { user } })
              }
            >
              Manage Accounts
            </button>
          </div>

          {loading ? (
            <p className="dashboard-empty">Loading accounts...</p>
          ) : dashboardData.accounts.length === 0 ? (
            <p className="dashboard-empty">
              No financial accounts available.
            </p>
          ) : (
            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Account Name</th>
                    <th>Account Type</th>
                    <th>Currency</th>
                    <th>Status</th>
                  </tr>
                </thead>

                <tbody>
                  {dashboardData.accounts.map((account) => (
                    <tr key={account.id}>
                      <td>{account.account_name || "—"}</td>
                      <td>{account.account_type || "—"}</td>
                      <td>{account.currency || "—"}</td>
                      <td>
                        <span
                          className={
                            account.is_active
                              ? "dashboard-status active"
                              : "dashboard-status inactive"
                          }
                        >
                          {account.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* OPENING BALANCES */}
        <section className="dashboard-data-section">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                FINANCIAL RECORDS
              </span>
              <h2>Opening Balance Records</h2>
            </div>

            <button
              type="button"
              className="dashboard-secondary-button"
              onClick={() =>
                navigate("/financial-settings", { state: { user } })
              }
            >
              Manage Balances
            </button>
          </div>

          {loading ? (
            <p className="dashboard-empty">
              Loading opening balances...
            </p>
          ) : dashboardData.openingBalances.length === 0 ? (
            <p className="dashboard-empty">
              No opening balance records available.
            </p>
          ) : (
            <div className="dashboard-table-wrapper">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Financial Account ID</th>
                    <th>Opening Amount</th>
                    <th>Currency</th>
                    <th>Opening Date</th>
                  </tr>
                </thead>

                <tbody>
                  {dashboardData.openingBalances.map((balance) => (
                    <tr key={balance.id}>
                      <td>{balance.financial_account}</td>
                      <td>{balance.opening_amount}</td>
                      <td>{balance.currency || "—"}</td>
                      <td>{balance.opening_date || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* QUICK ACTIONS */}
        <section className="dashboard-quick-actions">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                SHORTCUTS
              </span>
              <h2>Quick Actions</h2>
            </div>
          </div>

          <div className="dashboard-actions-grid">
            <button
              type="button"
              className="dashboard-action-card"
              onClick={() =>
                navigate("/organization-profile", { state: { user } })
              }
            >
              <span className="dashboard-action-icon"><FinanceIcon name="profile" /></span>

              <span className="dashboard-action-content">
                <strong>Organization Profile</strong>
                <small>View your company information</small>
              </span>

              <span className="dashboard-action-arrow">→</span>
            </button>

            <button
              type="button"
              className="dashboard-action-card"
              onClick={() =>
                navigate("/financial-settings", { state: { user } })
              }
            >
              <span className="dashboard-action-icon"><FinanceIcon name="settings" /></span>

              <span className="dashboard-action-content">
                <strong>Financial Settings</strong>
                <small>Manage accounts and balances</small>
              </span>

              <span className="dashboard-action-arrow">→</span>
            </button>

            <button
              type="button"
              className="dashboard-action-card"
              onClick={() =>
                navigate("/transactions", { state: { user } })
              }
            >
              <span className="dashboard-action-icon"><FinanceIcon name="transactions" /></span>

              <span className="dashboard-action-content">
                <strong>Transactions</strong>
                <small>View and manage transactions</small>
              </span>

              <span className="dashboard-action-arrow">→</span>
            </button>
          </div>
        </section>

        {/* FOOTER */}
        <footer className="dashboard-footer">
          Auron CFO Copilot · Business Owner Workspace
        </footer>

      </div>
    </MainLayout>
  );
}

export default BusinessOwnerDashboard;
