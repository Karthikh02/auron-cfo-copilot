import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { registerUser } from "./AuthService";
import "../landing/LandingPage.css";
import "./AuthPages.css";
import AuthNavbar from "./AuthNavbar";

function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("auron_lp_theme") || "light";
    } catch {
      return "light";
    }
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "light" ? "dark" : "light";
      try {
        localStorage.setItem("auron_lp_theme", next);
      } catch {
        // ignore
      }
      return next;
    });
  };

  const initialFormData = {
    name: "",
    business_type: "",
    industry: "",
    country: "",
    base_currency: "",
    financial_year_start: "",
    timezone: "Asia/Kolkata",
    employee_count: "",
    finance_contact: "",
    owner_full_name: "",
    owner_email: "",
    password: "",
  };

  const [formData, setFormData] = useState(initialFormData);
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!token) {
      setError(
        "Invalid or missing payment registration link. Please use the registration link sent to your email."
      );
      return;
    }

    if (formData.password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      await registerUser({
        ...formData,
        payment_token: token,
      });

      setSuccess(
        "Organisation registered successfully! Pending administrator approval. Redirecting to sign in..."
      );
      setTimeout(() => {
        navigate("/login");
      }, 2000);
    } catch (err) {
      setError(err.message || "Registration failed. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing-page" data-theme={theme}>
      <AuthNavbar theme={theme} onToggleTheme={toggleTheme} />

      <main className="auth-shell">
        <div className="auth-grid single">
          <div className="auth-card">
            <div className="lp-eyebrow">
              <i /> ORGANISATION ONBOARDING
            </div>
            <h2 style={{ marginTop: "12px" }}>Create your workspace</h2>
            <p className="auth-sub">
              Complete your organisation and owner details to activate your
              Auron CFO Copilot account.
            </p>

            {error && (
              <div role="alert" className="auth-alert error">
                {error}
              </div>
            )}
            {success && (
              <div role="status" className="auth-alert success">
                {success}
              </div>
            )}

            <form onSubmit={handleSubmit} className="auth-form">
              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-name">Organisation name</label>
                  <input
                    id="reg-name"
                    name="name"
                    type="text"
                    required
                    placeholder="Acme Pvt Ltd"
                    value={formData.name}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-biz">Business type</label>
                  <input
                    id="reg-biz"
                    name="business_type"
                    type="text"
                    required
                    placeholder="Private Limited / SME"
                    value={formData.business_type}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-industry">Industry</label>
                  <input
                    id="reg-industry"
                    name="industry"
                    type="text"
                    required
                    placeholder="Technology / Retail"
                    value={formData.industry}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-country">Country</label>
                  <input
                    id="reg-country"
                    name="country"
                    type="text"
                    required
                    placeholder="India"
                    value={formData.country}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-currency">Base currency</label>
                  <input
                    id="reg-currency"
                    name="base_currency"
                    type="text"
                    required
                    placeholder="INR"
                    value={formData.base_currency}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-fy">Financial year start</label>
                  <input
                    id="reg-fy"
                    name="financial_year_start"
                    type="date"
                    required
                    value={formData.financial_year_start}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-tz">Timezone</label>
                  <input
                    id="reg-tz"
                    name="timezone"
                    type="text"
                    required
                    value={formData.timezone}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-emp">Employee count</label>
                  <input
                    id="reg-emp"
                    name="employee_count"
                    type="number"
                    min="1"
                    required
                    placeholder="25"
                    value={formData.employee_count}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-contact">Finance contact</label>
                  <input
                    id="reg-contact"
                    name="finance_contact"
                    type="email"
                    required
                    placeholder="finance@company.com"
                    value={formData.finance_contact}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-owner">Owner full name</label>
                  <input
                    id="reg-owner"
                    name="owner_full_name"
                    type="text"
                    required
                    placeholder="Priya Sharma"
                    value={formData.owner_full_name}
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="auth-field">
                <label htmlFor="reg-email">Owner email</label>
                <input
                  id="reg-email"
                  name="owner_email"
                  type="email"
                  required
                  placeholder="owner@company.com"
                  value={formData.owner_email}
                  onChange={handleChange}
                />
              </div>

              <div className="auth-form-row">
                <div className="auth-field">
                  <label htmlFor="reg-pass">Password</label>
                  <input
                    id="reg-pass"
                    name="password"
                    type="password"
                    required
                    placeholder="Create a strong password"
                    value={formData.password}
                    onChange={handleChange}
                  />
                </div>
                <div className="auth-field">
                  <label htmlFor="reg-confirm">Confirm password</label>
                  <input
                    id="reg-confirm"
                    name="confirmPassword"
                    type="password"
                    required
                    placeholder="Repeat password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                  />
                </div>
              </div>

              <button
                type="submit"
                className="lp-button primary"
                disabled={loading}
                style={{ width: "100%", marginTop: "6px" }}
              >
                {loading ? "Registering..." : "Complete Registration →"}
              </button>
            </form>

            <div className="auth-foot">
              Already have an account? <Link to="/login">Sign in →</Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default Register;
