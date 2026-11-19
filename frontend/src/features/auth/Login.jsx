
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { loginUser } from "./AuthService";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = await loginUser(email.trim(), password);

      navigate("/dashboard", {
        replace: true,
        state: { user: data },
      });
    } catch (err) {
      setError(err.message || "Login failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      {/* LEFT BRANDING SECTION */}

      <div className="auth-brand-section">
        <div className="auth-brand-content">
          <div className="auth-brand-logo">A</div>

          <h1>Auron</h1>
          <h2>CFO Copilot</h2>

          <p>
            A smarter way to manage your organization's
            financial workspace.
          </p>

          <div className="auth-brand-divider"></div>

          <span>Financial Management Workspace</span>
        </div>

        <div className="auth-brand-footer">
          © 2026 Auron CFO Copilot
        </div>
      </div>

      {/* RIGHT LOGIN SECTION */}

      <div className="auth-form-section">
        <div className="auth-card">

          <span className="page-kicker">
            ACCOUNT ACCESS
          </span>

          <h2>Welcome back</h2>

          <p className="auth-description">
            Sign in to access your organization's finance workspace.
          </p>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>

            <div className="auth-field">
              <label htmlFor="login-email">
                Email Address
              </label>

              <input
                id="login-email"
                type="email"
                autoComplete="username"
                placeholder="Enter your email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="login-password">
                Password
              </label>

              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </div>

            <button
              type="submit"
              className="auth-submit-btn"
              disabled={loading}
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

          </form>

          <div className="auth-footer">
            <span>Don't have an account?</span>

            <button
              type="button"
              className="auth-register-btn"
              onClick={() => navigate("/register")}
            >
              Create Account
            </button>
          </div>

        </div>
      </div>

    </div>
  );
}

export default Login;
