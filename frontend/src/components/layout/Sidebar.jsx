import { useState } from "react";
import { NavLink } from "react-router-dom";

const sidebarIconPaths = {
  overview: "M3 3h8v8H3zM13 3h8v5h-8zM13 10h8v11h-8zM3 13h8v8H3z",
  organization: "M3 21h18M5 21V7l7-4 7 4v14M9 10h.01M15 10h.01M9 14h.01M15 14h.01M10 21v-4h4v4",
  settings: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-1.6 2.77-.08-.02a1.7 1.7 0 0 0-1.76.52l-.05.07h-3.2l-.04-.07a1.7 1.7 0 0 0-1.77-.52l-.08.02-1.6-2.77.06-.06A1.7 1.7 0 0 0 10 15l-.09-.03v-3.2L10 11.7a1.7 1.7 0 0 0-.34-1.88L9.6 9.76l1.6-2.77.08.02a1.7 1.7 0 0 0 1.76-.52l.05-.07h3.2l.04.07a1.7 1.7 0 0 0 1.77.52l.08-.02 1.6 2.77-.06.06A1.7 1.7 0 0 0 19.4 12l.09.03v3.2l-.09-.23Z",
  transactions: "M4 7h15m0 0-4-4m4 4-4 4M20 17H5m0 0 4 4m-4-4 4-4",
  imports: "M12 16V4m0 0L8 8m4-4 4 4M5 14v5h14v-5",
  categories: "m20 13-7 7-10-10V3h7l10 10ZM7.5 7.5h.01",
  branches: "M6 4v12m0 0a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm0-6h.01M6 10h8a4 4 0 0 0 4-4V4m0 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  departments: "M3 7h18v13H3zM8 7V4h8v3M3 12h18M10 12v2h4v-2",
  invite: "M15 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2m5-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm11-3v6m-3-3h6",
  employees: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-7.5a4 4 0 0 1 0 7.75M22 21v-2a4 4 0 0 0-3-3.87",
  chart: "M3 3v18h18M8 16v-5m5 5V6m5 10v-8",
  bank: "M3 10h18L12 4 3 10Zm2 0v9m5-9v9m4-9v9m5-9v9M3 21h18",
  revenue: "M3 17 9 11l4 4 8-9m0 0h-6m6 0v6",
  expenses: "m3 7 6 6 4-4 8 9m0 0v-6m0 6h-6",
  receivables: "M7 3h10l4 4v14H3V3h4Zm10 0v5h4m-9 3v7m0 0-3-3m3 3 3-3",
  payables: "M7 3h10l4 4v14H3V3h4Zm10 0v5h4m-5 9V10m0 0-3 3m3-3 3 3",
  payroll: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m7-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm7-2h6m-3-3v6",
  forecast: "M3 17 8 12l4 3 8-9m0 0h-6m6 0v6M3 21h18",
  budgets: "M3 6h18v14H3zM3 10h18m-5 5h2M7 6V4h10v2",
  health: "M3 12h4l3-8 4 16 3-8h4",
  simulator: "M4 6h16M4 12h16M4 18h16m-10-2v4m4-10v4m-6-10v4",
  assistant: "m12 3 1.9 5.8L20 11l-6.1 2.2L12 19l-1.9-5.8L4 11l6.1-2.2L12 3Zm7 12 .9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15Z",
  alerts: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9m-8 13h4",
  reports: "M6 3h9l5 5v13H4V3h2Zm8 0v6h6m-10 4h6m-6 4h6",
  subscription: "M3 5h18v14H3zM3 10h18m-14 5h4",
  onboarding: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Zm-4-10 3 3 6-6",
  audit: "M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5",
  preview: "M4 3h11l5 5v13H4zM14 3v6h6m-10 3h4m-4 4h4m4 3 3 3m-1-6a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
};

const OWNER_ROLES = new Set([
  "business owner",
  "owner",
  "business_owner",
  "business-owner",
  "admin",
  "administrator",
  "organization owner",
  "organisation owner",
]);

function Sidebar({ user }) {
  const [logoFailed, setLogoFailed] = useState(false);

  const organization = user?.organizations?.[0] || user?.organization || null;
  const organizationLogo = organization?.logo_url || organization?.logo;
  const permissions = organization?.permissions || user?.permissions || [];
  const role = String(organization?.role || user?.role || "").trim();
  const roleCode = String(organization?.role_code || "").trim();
  const normalizedRole = role.toLowerCase();
  const normalizedRoleCode = roleCode.toLowerCase();

  const hasPermission = (permission) => {
    return Array.isArray(permissions) && permissions.includes(permission);
  };

  const isBusinessOwner =
    OWNER_ROLES.has(normalizedRole) ||
    OWNER_ROLES.has(normalizedRoleCode) ||
    Boolean(user?.is_owner || organization?.is_owner || user?.is_superuser);

  const navigationItems = [
    { label: "Overview", path: "/dashboard", icon: "overview", alwaysVisible: true },
    { label: "Organization Profile", path: "/organization-profile", icon: "organization", alwaysVisible: isBusinessOwner },
    { label: "Financial Settings", path: "/financial-settings", icon: "settings", alwaysVisible: isBusinessOwner },
    { label: "Transactions", path: "/transactions", icon: "transactions", permission: "transactions.view_transaction" },
    { label: "Financial Imports", path: "/financial-imports", icon: "imports", permission: "imports.view_financialimport" },
    { label: "Categories", path: "/categories", icon: "categories", permission: "organizations.view_transactioncategory" },
    { label: "Branches", path: "/branches", icon: "branches", alwaysVisible: isBusinessOwner },
    { label: "Departments", path: "/departments", icon: "departments", alwaysVisible: isBusinessOwner },
    { label: "Invite Employees", path: "/invite-employees", icon: "invite", alwaysVisible: isBusinessOwner },
    { label: "Employees", path: "/employees", icon: "employees", alwaysVisible: isBusinessOwner },
    { label: "Financial Overview", path: "/financial-overview", icon: "chart", alwaysVisible: true },
    { label: "Bank & Cash Accounts", path: "/bank-accounts", icon: "bank", alwaysVisible: true },
    { label: "Revenue", path: "/revenue", icon: "revenue", alwaysVisible: true },
    { label: "Expenses", path: "/expenses", icon: "expenses", alwaysVisible: true },
    { label: "Receivables", path: "/receivables", icon: "receivables", alwaysVisible: true },
    { label: "Payables", path: "/payables", icon: "payables", alwaysVisible: true },
    {
      label: "Payroll",
      path: "/payroll",
      icon: "payroll",
      alwaysVisible:
        isBusinessOwner ||
        ["cfo / finance head", "finance manager"].includes(normalizedRole),
    },
    { label: "Cash Flow Forecast", path: "/cash-forecast", icon: "forecast", alwaysVisible: true },
    { label: "Budgets", path: "/budgets", icon: "budgets", alwaysVisible: true },
    { label: "Financial Health", path: "/financial-health", icon: "health", alwaysVisible: true },
    { label: "What-if Simulator", path: "/simulator", icon: "simulator", alwaysVisible: true },
    { label: "AI CFO Assistant", path: "/ai-assistant", icon: "assistant", alwaysVisible: true },
    { label: "Alerts", path: "/alerts", icon: "alerts", alwaysVisible: true },
    { label: "Reports", path: "/reports", icon: "reports", alwaysVisible: true },
    { label: "Subscription & Billing", path: "/subscription", icon: "subscription", alwaysVisible: isBusinessOwner },
    { label: "Organisation Onboarding", path: "/onboarding", icon: "onboarding", alwaysVisible: isBusinessOwner },
    { label: "Audit Logs", path: "/audit-logs", icon: "audit", alwaysVisible: true },
    { label: "Import Preview Guide", path: "/import-preview", icon: "preview", alwaysVisible: true },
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
              src="/auron-dragon-logo.png"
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
        <div className="sidebar-organization-brand">
          {organizationLogo && (
            <img
              src={organizationLogo}
              alt={`${organization?.organization_name || organization?.name || "Organization"} logo`}
              className="sidebar-organization-logo"
            />
          )}
          <div className="sidebar-organization-details">
            <p>{organization?.organization_name || organization?.name || "My Organization"}</p>
            <span className="sidebar-role">{role || "User"}</span>
          </div>
        </div>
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
                <svg
                  className="sidebar-link-icon"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d={sidebarIconPaths[item.icon] || sidebarIconPaths.overview}
                  />
                </svg>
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