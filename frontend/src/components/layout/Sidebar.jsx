import { useState } from "react";
import { NavLink } from "react-router-dom";

function Sidebar({ user }) {
  // Put auron-logo.png inside frontend/public/auron-logo.png to use "/auron-logo.png"
  const [logoFailed, setLogoFailed] = useState(false);

  const organization = user?.organizations?.[0];
  const permissions = organization?.permissions || [];
  const role = organization?.role || "";

  const hasPermission = (permission) => {
    return permissions.includes(permission);
  };

  const isBusinessOwner =
    role.toLowerCase() === "business owner";

  const navigationItems = [
    { label: "Overview", path: "/dashboard", alwaysVisible: true },
    { label: "Organization Profile", path: "/organization-profile", alwaysVisible: isBusinessOwner },
    { label: "Financial Settings", path: "/financial-settings", alwaysVisible: isBusinessOwner },
    { label: "Transactions", path: "/transactions", permission: "transactions.view_transaction" },
    { label: "Financial Imports", path: "/financial-imports", permission: "imports.view_financialimport" },
    { label: "Categories", path: "/categories", permission: "organizations.view_transactioncategory" },
    { label: "Branches", path: "/branches", alwaysVisible: isBusinessOwner },
    { label: "Departments", path: "/departments", alwaysVisible: isBusinessOwner },
    { label: "Invite Employees", path: "/invite-employees", alwaysVisible: isBusinessOwner },
    { label: "Employees", path: "/employees", alwaysVisible: isBusinessOwner },
    { label: "Financial Overview", path: "/financial-overview", alwaysVisible: true },
    { label: "Bank & Cash Accounts", path: "/bank-accounts", alwaysVisible: true },
    { label: "Revenue", path: "/revenue", alwaysVisible: true },
    { label: "Expenses", path: "/expenses", alwaysVisible: true },
    { label: "Receivables", path: "/receivables", alwaysVisible: true },
    { label: "Payables", path: "/payables", alwaysVisible: true },
    { label: "Payroll", path: "/payroll", alwaysVisible: ["business owner", "cfo / finance head", "finance manager"].includes(role.toLowerCase()) },
    { label: "Cash Flow Forecast", path: "/cash-forecast", alwaysVisible: true },
    { label: "Budgets", path: "/budgets", alwaysVisible: true },
    { label: "Financial Health", path: "/financial-health", alwaysVisible: true },
    { label: "What-if Simulator", path: "/simulator", alwaysVisible: true },
    { label: "AI CFO Assistant", path: "/ai-assistant", alwaysVisible: true },
    { label: "Alerts", path: "/alerts", alwaysVisible: true },
    { label: "Reports", path: "/reports", alwaysVisible: true },
    { label: "Subscription & Billing", path: "/subscription", alwaysVisible: isBusinessOwner },
    { label: "Organisation Onboarding", path: "/onboarding", alwaysVisible: isBusinessOwner },
    { label: "Audit Logs", path: "/audit-logs", alwaysVisible: true },
    { label: "Import Preview Guide", path: "/import-preview", alwaysVisible: true },
  ];

  const visibleItems = navigationItems.filter((item) => {
    if (item.alwaysVisible) return true;
    if (item.permission) return hasPermission(item.permission);
    return false;
  });

  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">
          {!logoFailed ? (
            <img
              src="/auron-logo.png"
              alt="Auron logo"
              className="sidebar-brand-logo-img"
              onError={() => setLogoFailed(true)}
            />
          ) : (
            <span>A</span>
          )}
        </div>

        <div>
          <h2>Auron</h2>
          <span>CFO Copilot</span>
        </div>
      </div>

      <div className="sidebar-organization">
        <span className="sidebar-section-label">WORKSPACE</span>
        <p>{organization?.organization_name || "My Organization"}</p>
        <span className="sidebar-role">{organization?.role || "User"}</span>
      </div>

      <nav className="sidebar-navigation" aria-label="Main navigation">
        <span className="sidebar-section-label">MENU</span>
        <ul>
          {visibleItems.map((item) => (
            <li key={item.path}>
              <NavLink
                to={item.path}
                state={{ user }}
                end={item.path === "/dashboard"}
                className={({ isActive }) =>
                  isActive ? "sidebar-link active" : "sidebar-link"
                }
              >
                <span>{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <span>Auron CFO Copilot</span>
        <small>Finance workspace</small>
      </div>
    </aside>
  );
}

export default Sidebar;