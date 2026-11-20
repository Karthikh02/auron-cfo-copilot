
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";

function RoleBasedDashboard() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organization = user?.organizations?.[0];

  const role = organization?.role || "User";
  const permissions = organization?.permissions || [];

  const modules = [
    {
      title: "Transactions",
      description: "View and manage financial transactions.",
      path: "/transactions",
      permission: "transactions.view_transaction",
      icon: "📊",
    },
    {
      title: "Categories",
      description: "View and manage transaction categories.",
      path: "/categories",
      permission: "organizations.view_transactioncategory",
      icon: "📂",
    },
    {
      title: "Financial Accounts",
      description: "View your organization's financial accounts.",
      path: "/financial-settings",
      permission: "organizations.view_financialaccount",
      icon: "🏦",
    },
    {
      title: "Opening Balances",
      description: "View financial opening balances.",
      path: "/financial-settings",
      permission: "organizations.view_openingbalance",
      icon: "💰",
    },
  ];

  const availableModules = modules.filter((module) =>
    permissions.includes(module.permission)
  );

  const handleLogout = async () => {
    const apiBaseUrl = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");
    try {
      await fetch(`${apiBaseUrl}/accounts/logout/`, {
        method: "POST",
        credentials: "include",
      });
    } catch (error) {
      console.error("Logout failed:", error);
    } finally {
      navigate("/", { replace: true });
    }
  };

  return (
    <MainLayout user={user} onLogout={handleLogout}>
      <div className="role-dashboard">

        {/* Welcome Header */}

        <section className="role-dashboard-welcome">
          <div>
            <span className="dashboard-eyebrow">
              {role.toUpperCase()} WORKSPACE
            </span>

            <h1>
              Welcome, {user?.full_name || "User"}
            </h1>

            <p>
              Here's an overview of your organization and assigned modules.
            </p>
          </div>

          <div className="role-dashboard-welcome-badge">
            <span className="role-dashboard-status-dot"></span>
            Active Workspace
          </div>
        </section>

        {/* Organization Information */}

        <section className="role-dashboard-info">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                WORKSPACE DETAILS
              </span>
              <h2>Organization Information</h2>
            </div>
          </div>

          <div className="role-dashboard-info-grid">
            <div className="role-info-item">
              <span>Organization</span>
              <strong>
                {organization?.organization_name || "Not available"}
              </strong>
            </div>

            <div className="role-info-item">
              <span>Your Role</span>
              <strong>{role}</strong>
            </div>

            <div className="role-info-item">
              <span>Employee Name</span>
              <strong>{user?.full_name || "Not available"}</strong>
            </div>

            <div className="role-info-item">
              <span>Email Address</span>
              <strong>{user?.email || "Not available"}</strong>
            </div>
          </div>
        </section>

        {/* Account Summary */}

        <section className="role-dashboard-overview">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                ACCOUNT SUMMARY
              </span>
              <h2>Your Dashboard</h2>
            </div>
          </div>

          <div className="dashboard-summary-grid">

            <div className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Your Role</span>
                <span className="dashboard-stat-icon">👤</span>
              </div>

              <h3 className="role-stat-text">{role}</h3>
              <p>Assigned organization role</p>
            </div>

            <div className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Available Modules</span>
                <span className="dashboard-stat-icon">📁</span>
              </div>

              <h3>{availableModules.length}</h3>
              <p>Modules accessible to your account</p>
            </div>

            <div className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Permissions</span>
                <span className="dashboard-stat-icon">🔐</span>
              </div>

              <h3>{permissions.length}</h3>
              <p>Permissions assigned to your account</p>
            </div>

          </div>
        </section>

        {/* Available Modules */}

        <section className="role-dashboard-modules">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">
                YOUR ACCESS
              </span>
              <h2>Available Modules</h2>
              <p className="role-module-subtitle">
                Open a module to access your assigned activities.
              </p>
            </div>

            <span className="role-module-count">
              {availableModules.length} Available
            </span>
          </div>

          {availableModules.length > 0 ? (
            <div className="role-module-grid">
              {availableModules.map((module) => (
                <article className="role-module-card" key={module.title}>
                  <div className="role-module-card-top">
                    <div className="role-module-icon">
                      {module.icon}
                    </div>
                    <span className="role-module-access">
                      Available
                    </span>
                  </div>

                  <h3>{module.title}</h3>
                  <p>{module.description}</p>

                  <button
                    type="button"
                    onClick={() =>
                      navigate(module.path, { state: { user } })
                    }
                  >
                    Open Module
                    <span>→</span>
                  </button>
                </article>
              ))}
            </div>
          ) : (
            <div className="role-no-modules">
              <span>📁</span>
              <h3>No modules available</h3>
              <p>
                No additional modules are currently available
                for your account.
              </p>
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          Auron CFO Copilot · {role} Workspace
        </footer>

      </div>
    </MainLayout>
  );
}

export default RoleBasedDashboard;
