
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function BusinessOwnerDashboard() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organization = user?.organizations?.[0];

  const [dashboardData, setDashboardData] = useState({
    accounts: [],
    openingBalances: [],
    departments: [],
    categories: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Convert API response into a list.
  const getList = (data) => {
    return Array.isArray(data) ? data : data?.results || [];
  };

  // Fetch dashboard information.
  const fetchDashboardData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        cashData,
        bankData,
        openingBalanceData,
        departmentData,
        categoryData,
      ] = await Promise.all([
        apiRequest("/organizations/cash-accounts/"),
        apiRequest("/organizations/bank-accounts/"),
        apiRequest("/organizations/opening-balances/"),
        apiRequest("/organizations/departments/"),
        apiRequest("/organizations/categories/"),
      ]);

      const cashAccounts = getList(cashData);
      const bankAccounts = getList(bankData);

      setDashboardData({
        accounts: [...cashAccounts, ...bankAccounts],
        openingBalances: getList(openingBalanceData),
        departments: getList(departmentData),
        categories: getList(categoryData),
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
      icon: "🏦",
    },
    {
      title: "Opening Balances",
      value: dashboardData.openingBalances.length,
      description: "Balance records",
      icon: "💰",
    },
    {
      title: "Departments",
      value: dashboardData.departments.length,
      description: `${activeDepartments.length} active departments`,
      icon: "🏢",
    },
    {
      title: "Categories",
      value: dashboardData.categories.length,
      description: `${activeCategories.length} active categories`,
      icon: "📂",
    },
    {
      title: "Revenue Categories",
      value: revenueCategories.length,
      description: "Revenue classification",
      icon: "📈",
    },
    {
      title: "Expense Categories",
      value: expenseCategories.length,
      description: "Expense classification",
      icon: "📉",
    },
  ];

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
                {organization?.organization_name || "Not available"}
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
                      {card.icon}
                    </span>
                  </div>

                  <h3>{card.value}</h3>
                  <p>{card.description}</p>
                </div>
              ))}
            </div>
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
              <span className="dashboard-action-icon">🏢</span>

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
              <span className="dashboard-action-icon">⚙️</span>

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
              <span className="dashboard-action-icon">📊</span>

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
