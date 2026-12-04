import { useState } from "react";
import { Link, NavLink } from "react-router-dom";

export default function AuthNavbar({ theme, onToggleTheme }) {
  const [menu, setMenu] = useState(false);
  const close = () => setMenu(false);

  return (
    <div className="lp-header-shell">
      <header className="lp-header">
        <Link className="lp-brand" to="/" onClick={close}>
          <span className="lp-brand-symbol">
            <img
              className="lp-brand-image"
              src="/auron-dragon-logo.png"
              alt="Auron logo"
            />
          </span>
          <span className="lp-brand-text">
            <b>AURON</b>
            <small>CFO COPILOT</small>
          </span>
        </Link>

        <nav className="lp-nav-pill" aria-label="Primary navigation">
          <NavLink to="/" end onClick={close}>
            Home
          </NavLink>
          <NavLink to="/features" onClick={close}>
            Features
          </NavLink>
          <NavLink to="/how-it-works" onClick={close}>
            How it works
          </NavLink>
          <NavLink to="/pricing" onClick={close}>
            Plans
          </NavLink>
          <NavLink to="/about" onClick={close}>
            About
          </NavLink>
          <NavLink to="/faq" onClick={close}>
            FAQ
          </NavLink>
        </nav>

        <div className="lp-header-actions">
          <button
            type="button"
            className="lp-theme-toggle"
            onClick={onToggleTheme}
            aria-label={
              theme === "dark" ? "Switch to light mode" : "Switch to dark mode"
            }
          >
            {theme === "dark" ? (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
              </svg>
            ) : (
              <svg
                width="17"
                height="17"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
          <Link className="lp-login" to="/pricing" onClick={close}>
            View Plans
          </Link>
        </div>

        <button
          type="button"
          className="lp-menu-toggle"
          onClick={() => setMenu(!menu)}
          aria-label="Toggle navigation"
          aria-expanded={menu}
        >
          {menu ? "✕" : "☰"}
        </button>
      </header>

      {menu && (
        <div className="lp-mobile-drawer">
          <NavLink to="/" end onClick={close}>
            Home
          </NavLink>
          <NavLink to="/features" onClick={close}>
            Features
          </NavLink>
          <NavLink to="/how-it-works" onClick={close}>
            How it works
          </NavLink>
          <NavLink to="/pricing" onClick={close}>
            Plans &amp; Pricing
          </NavLink>
          <NavLink to="/about" onClick={close}>
            About
          </NavLink>
          <NavLink to="/faq" onClick={close}>
            FAQ
          </NavLink>
          <div className="lp-mobile-actions">
            <button
              type="button"
              className="lp-theme-toggle mobile"
              onClick={onToggleTheme}
            >
              {theme === "dark" ? "☀ Light mode" : "☾ Dark mode"}
            </button>
            <Link className="lp-login" to="/pricing" onClick={close}>
              View Plans
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
