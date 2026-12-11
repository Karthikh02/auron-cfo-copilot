
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import FinanceIcon from "../../components/icons/FinanceIcon";
import DemoAccessSummary from "./DemoAccessSummary";

const ROLE_DESCRIPTIONS = {
  "cfo / finance head":
    "Review the finance modules and permissions assigned to your leadership role.",
  "finance manager":
    "Use your assigned finance access to coordinate day-to-day operations.",
  accountant:
    "Open the financial records and tools assigned to your account.",
  "department manager":
    "Review the finance access available for your department responsibilities.",
  "auditor / viewer":
    "Review the financial information and read-only tools assigned to you.",
};

function RoleBasedDashboard() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;
  const organization = user?.organizations?.[0];

  const role = organization?.role || "User";
  const roleKey = role.trim().toLowerCase();
  const permissions = Array.isArray(organization?.permissions)
    ? organization.permissions
    : [];
  const roleDescription =
    ROLE_DESCRIPTIONS[roleKey] ||
    "Review your organization's finance workspace and assigned access.";

  const modules = [
    {
      title: "Transactions",
      description: "View and manage financial transactions.",
      path: "/transactions",
      permission: "transactions.view_transaction",
      icon: "transactions",
    },
    {
      title: "Categories",
      description: "View and manage transaction categories.",
      path: "/categories",
      permission: "organizations.view_transactioncategory",
      icon: "categories",
    },
    {
      title: "Financial Accounts",
      description: "View your organization's financial accounts.",
      path: "/financial-settings",
      permission: "organizations.view_financialaccount",
      icon: "accounts",
    },
    {
      title: "Opening Balances",
      description: "View financial opening balances.",
      path: "/financial-settings",
      permission: "organizations.view_openingbalance",
      icon: "balances",
    },
  ];

  const availableModules = modules.filter((module) =>
    permissions.includes(module.permission)
  );

  const permissionPrefixes = [
    "transactions.",
    "organizations.",
    "imports.",
  ];
  const permissionMetrics = [
    {
      label: "Transactions",
      value: permissions.filter(
        (permission) =>
          typeof permission === "string" &&
          permission.toLowerCase().startsWith("transactions.")
      ).length,
    },
    {
      label: "Organization records",
      value: permissions.filter(
        (permission) =>
          typeof permission === "string" &&
          permission.toLowerCase().startsWith("organizations.")
      ).length,
    },
    {
      label: "Imports",
      value: permissions.filter(
        (permission) =>
          typeof permission === "string" &&
          permission.toLowerCase().startsWith("imports.")
      ).length,
    },
    {
      label: "Other access",
      value: permissions.filter((permission) => {
        if (typeof permission !== "string") return false;
        const permissionName = permission.toLowerCase();
        return !permissionPrefixes.some((prefix) =>
          permissionName.startsWith(prefix)
        );
      }).length,
    },
  ];
  const maxPermissionCount = Math.max(
    1,
    ...permissionMetrics.map((metric) => metric.value)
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
              {roleDescription}
            </p>
          </div>

          <div className="role-dashboard-welcome-badge">
            <span className="role-dashboard-status-dot"></span>
            Active Workspace
          </div>
        </section>

        <DemoAccessSummary user={user} />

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
                <span className="dashboard-stat-icon"><FinanceIcon name="profile" /></span>
              </div>

              <h3 className="role-stat-text">{role}</h3>
              <p>Assigned organization role</p>
            </div>

            <div className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Available Modules</span>
                <span className="dashboard-stat-icon"><FinanceIcon name="folder" /></span>
              </div>

              <h3>{availableModules.length}</h3>
              <p>Modules accessible to your account</p>
            </div>

            <div className="dashboard-stat-card">
              <div className="dashboard-stat-top">
                <span>Permissions</span>
                <span className="dashboard-stat-icon"><FinanceIcon name="security" /></span>
              </div>

              <h3>{permissions.length}</h3>
              <p>Permissions assigned to your account</p>
            </div>

          </div>
        </section>

        {/* ROLE PERMISSION CHART */}
        <section className="role-access-chart">
          <div className="dashboard-section-heading">
            <div>
              <span className="dashboard-eyebrow">ROLE ACCESS</span>
              <h2>Permission overview</h2>
              <p>
                Number of access permissions assigned by workspace area.
              </p>
            </div>
          </div>

          {permissionMetrics.some((metric) => metric.value > 0) ? (
            <div
              className="role-access-chart-list"
              role="list"
              aria-label="Assigned permissions by category"
            >
              {permissionMetrics.map((metric) => (
                <div
                  className="role-access-chart-row"
                  key={metric.label}
                  role="listitem"
                >
                  <div className="role-access-chart-label">
                    <span>{metric.label}</span>
                    <strong>{metric.value}</strong>
                  </div>
                  <div className="role-access-chart-track" aria-hidden="true">
                    <span
                      className="role-access-chart-bar"
                      style={{
                        width: metric.value
                          ? `${Math.max(
                              5,
                              (metric.value / maxPermissionCount) * 100
                            )}%`
                          : "0%",
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="role-access-chart-empty">
              No permission details have been assigned to this account yet.
            </p>
          )}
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
                      <FinanceIcon name={module.icon} />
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
              <span className="role-no-modules-icon"><FinanceIcon name="folder" /></span>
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
