
import { NavLink } from "react-router-dom";

function Sidebar({ user }) {
  const organization = user?.organizations?.[0];
  const permissions = organization?.permissions || [];
  const role = organization?.role || "";

  const hasPermission = (permission) => {
    return permissions.includes(permission);
  };

  const isBusinessOwner =
    role.toLowerCase() === "business owner";

  const navigationItems = [
    {
      label: "Overview",
      path: "/dashboard",
      alwaysVisible: true,
    },
    {
      label: "Organization Profile",
      path: "/organization-profile",
      alwaysVisible: isBusinessOwner,
    },
    {
      label: "Financial Settings",
      path: "/financial-settings",
      alwaysVisible: isBusinessOwner,
    },
    {
      label: "Transactions",
      path: "/transactions",
      permission: "transactions.view_transaction",
    },
    {
      label: "Financial Imports",
      path: "/financial-imports",
      permission: "imports.view_financialimport",
    },
    {
      label: "Categories",
      path: "/categories",
      permission: "organizations.view_transactioncategory",
    },
    {
      label: "Branches",
      path: "/branches",
      alwaysVisible: isBusinessOwner,
    },
    {
      label: "Departments",
      path: "/departments",
      alwaysVisible: isBusinessOwner,
    },
    {
      label: "Invite Employees",
      path: "/invite-employees",
      alwaysVisible: isBusinessOwner,
    },
    {
      label: "Employees",
      path: "/employees",
      alwaysVisible: isBusinessOwner,
    },
  ];

  const visibleItems = navigationItems.filter((item) => {
    if (item.alwaysVisible) {
      return true;
    }

    if (item.permission) {
      return hasPermission(item.permission);
    }

    return false;
  });

  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand">
        <div className="sidebar-brand-icon">A</div>

        <div>
          <h2>Auron</h2>
          <span>CFO Copilot</span>
        </div>
      </div>

      <div className="sidebar-organization">
        <span className="sidebar-section-label">WORKSPACE</span>

        <p>
          {organization?.organization_name || "My Organization"}
        </p>

        <span className="sidebar-role">
          {organization?.role || "User"}
        </span>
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
