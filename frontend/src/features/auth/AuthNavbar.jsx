import { useState } from "react";
import { Link, NavLink } from "react-router-dom";
import FinanceIcon from "../../components/icons/FinanceIcon";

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
            <FinanceIcon name={theme === "dark" ? "sun" : "moon"} />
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
          <FinanceIcon name={menu ? "close" : "menu"} />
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
              <FinanceIcon name={theme === "dark" ? "sun" : "moon"} />
              {theme === "dark" ? "Light mode" : "Dark mode"}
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
