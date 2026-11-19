
import { useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import MainLayout from "../../components/layout/MainLayout";
import { apiRequest } from "../auth/AuthService";

function BusinessOwnerDashboard() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  const [dashboardData, setDashboardData] = useState({
    accounts: [],
    openingBalances: [],
    departments: [],
    categories: [],
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const getList = (data) => {
    return Array.isArray(data) ? data : data.results || [];
  };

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

  const organization = user.organizations?.[0];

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

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div>
        <h1>Business Owner Dashboard</h1>

        <p>
          Welcome to your company financial management dashboard.
        </p>

        <button
          type="button"
          onClick={fetchDashboardData}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh Dashboard"}
        </button>

        <hr />

        {/* Organization Information */}

        <h2>Organization Information</h2>

        <p>
          <strong>Company Name:</strong>{" "}
          {organization?.organization_name || "Not available"}
        </p>

        <p>
          <strong>Account Role:</strong>{" "}
          {organization?.role || "Business Owner"}
        </p>

        <hr />

        {/* Dashboard Overview */}

        <h2>Dashboard Overview</h2>

        {error && (
          <p>
            <strong>Error:</strong> {error}
          </p>
        )}

        {loading ? (
          <p>Loading dashboard information...</p>
        ) : (
          <>
            <div>
              <h3>Total Financial Accounts</h3>
              <h2>{dashboardData.accounts.length}</h2>
              <p>Active Accounts: {activeAccounts.length}</p>
            </div>

            <div>
              <h3>Opening Balance Records</h3>
              <h2>{dashboardData.openingBalances.length}</h2>
            </div>

            <div>
              <h3>Total Departments</h3>
              <h2>{dashboardData.departments.length}</h2>
              <p>Active Departments: {activeDepartments.length}</p>
            </div>

            <div>
              <h3>Total Categories</h3>
              <h2>{dashboardData.categories.length}</h2>
              <p>Active Categories: {activeCategories.length}</p>
            </div>

            <div>
              <h3>Revenue Categories</h3>
              <h2>{revenueCategories.length}</h2>
            </div>

            <div>
              <h3>Expense Categories</h3>
              <h2>{expenseCategories.length}</h2>
            </div>
          </>
        )}

        <hr />

        {/* Financial Accounts */}

        <h2>Financial Accounts</h2>

        {dashboardData.accounts.length === 0 ? (
          <p>No financial accounts available.</p>
        ) : (
          <table>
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
                  <td>{account.account_name}</td>
                  <td>{account.account_type}</td>
                  <td>{account.currency}</td>
                  <td>
                    {account.is_active ? "Active" : "Inactive"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        {/* Opening Balance Records */}

        <h2>Opening Balance Records</h2>

        {dashboardData.openingBalances.length === 0 ? (
          <p>No opening balance records available.</p>
        ) : (
          <table>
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
                  <td>{balance.currency}</td>
                  <td>{balance.opening_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <hr />

        {/* Quick Actions */}

        <h2>Quick Actions</h2>

        <ul>
          <li>
            <button
              type="button"
              onClick={() =>
                navigate("/organization-profile", {
                  state: { user },
                })
              }
            >
              Manage Organization Profile
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() =>
                navigate("/financial-settings", {
                  state: { user },
                })
              }
            >
              Configure Financial Settings
            </button>
          </li>

          <li>
            <button
              type="button"
              onClick={() =>
                navigate("/transactions", {
                  state: { user },
                })
              }
            >
              Manage Transactions
            </button>
          </li>
        </ul>

        <hr />

        <h2>Dashboard Information</h2>

        <p>
          Dashboard information is loaded from your organization's
          existing financial settings APIs.
        </p>
      </div>
    </MainLayout>
  );
}

export default BusinessOwnerDashboard;
