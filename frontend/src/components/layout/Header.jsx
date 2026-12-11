
import { useEffect, useState } from "react";
import FinanceIcon from "../icons/FinanceIcon";

function Header({ user, onLogout }) {
  const organization = user?.organizations?.[0];
  const organizationLogo = organization?.logo_url || organization?.logo;
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("auron-theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("auron-theme", theme);
    } catch {
      // The visual mode still applies when storage is unavailable.
    }
  }, [theme]);

  return (
    <header className="app-header">
      <div className="header-title">
        <h2>Auron CFO Copilot</h2>
        <p>Finance management workspace</p>
      </div>

      <div className="header-actions">
        <button
          type="button"
          className="theme-toggle-button"
          onClick={() => setTheme((current) => current === "dark" ? "light" : "dark")}
          aria-pressed={theme === "dark"}
          aria-label={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
          title={`Switch to ${theme === "dark" ? "light" : "dark"} mode`}
        >
          <FinanceIcon name={theme === "dark" ? "sun" : "moon"} />
          <span>{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        {organizationLogo && (
          <img
            src={organizationLogo}
            alt={`${organization?.organization_name || "Organization"} logo`}
            className="header-organization-logo"
          />
        )}
        <div className="header-user-info">
          <span className="header-user-name">
            {user?.full_name || "User"}
          </span>

          <span className="header-user-role">
            {organization?.role || "User"}
          </span>
        </div>

        <button
          type="button"
          className="logout-button"
          onClick={onLogout}
        >
          Logout
        </button>
      </div>
    </header>
  );
}

export default Header;
