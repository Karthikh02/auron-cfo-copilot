
function Header({ user, onLogout }) {
  const organization = user?.organizations?.[0];
  const organizationLogo = organization?.logo_url || organization?.logo;

  return (
    <header className="app-header">
      <div className="header-title">
        <h2>Auron CFO Copilot</h2>
        <p>Finance management workspace</p>
      </div>

      <div className="header-actions">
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
