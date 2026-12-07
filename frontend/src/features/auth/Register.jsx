import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { registerUser } from "./AuthService";
import "../landing/LandingPage.css";
import "./AuthPages.css";

function Register() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const [theme] = useState(() => {
    try {
      return localStorage.getItem("auron_lp_theme") || "light";
    } catch {
      return "light";
    }
  });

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

  // Popup state: { type: "error" | "success", title: string, message: string } | null
  const [popup, setPopup] = useState(null);

  useEffect(() => {
    if (!token) {
      setPopup({
        type: "error",
        title: "Invalid Registration Link",
        message:
          "Invalid or missing payment registration link. Please use the registration link sent to your email.",
      });
    }
  }, [token]);

  const handleClosePopup = () => {
    const isSuccess = popup?.type === "success";
    setPopup(null);
    if (isSuccess) {
      navigate("/");
    }
  };

  useEffect(() => {
    if (!popup) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClosePopup();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setPopup(null);

    if (!token) {
      setPopup({
        type: "error",
        title: "Invalid Registration Link",
        message:
          "Invalid or missing payment registration link. Please use the registration link sent to your email.",
      });
      return;
    }

    if (formData.password !== confirmPassword) {
      setPopup({
        type: "error",
        title: "Password Mismatch",
        message: "Passwords do not match. Please re-enter and try again.",
      });
      return;
    }

    setLoading(true);
    try {
      await registerUser({
        ...formData,
        payment_token: token,
      });

      setFormData(initialFormData);
      setConfirmPassword("");
      setPopup({
        type: "success",
        title: "Registration Completed",
        message:
          "Registration is completed! Please wait for admin approval. You will get an email once admin approval is done.",
      });
    } catch (err) {
      setPopup({
        type: "error",
        title: "Registration Failed",
        message:
          err.message || "Registration failed. Please check your details.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="landing-page reg-page-shell" data-theme={theme}>
      <header className="reg-top-bar">
        <div className="reg-brand-only">
          <img
            src="/auron-dragon-logo.png"
            alt="Auron CFO Copilot Logo"
            className="reg-brand-logo-img"
          />
          <div className="reg-brand-text-group">
            <span className="reg-brand-text">AURON CFO COPILOT</span>
            <small className="reg-brand-sub">WORKSPACE REGISTRATION</small>
          </div>
        </div>
      </header>

      <main className="reg-main-center">
        <div className="reg-center-card">
          <div className="lp-eyebrow">
            <i /> ORGANISATION ONBOARDING
          </div>
          <h2>Create your workspace</h2>
          <p className="reg-subtitle">
            Complete your organisation and owner details to set up your Auron CFO
            Copilot workspace.
          </p>

          <div className="reg-info-box">
            <div className="reg-info-row">
              <span className="reg-info-badge">01</span>
              <div>
                <strong>Email Invite Onboarding</strong>
                <p>
                  This page is accessed via the payment registration link sent to
                  your email.
                </p>
              </div>
            </div>
            <div className="reg-info-row">
              <span className="reg-info-badge">02</span>
              <div>
                <strong>Admin Approval & Email Notification</strong>
                <p>
                  Once you submit, your registration is reviewed by an admin and
                  you will receive an email once approved.
                </p>
              </div>
            </div>
          </div>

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
              style={{ width: "100%", marginTop: "8px" }}
            >
              {loading ? "Registering..." : "Complete Registration →"}
            </button>
          </form>
        </div>
      </main>

      <footer className="reg-footer">
        <p>© {new Date().getFullYear()} Auron CFO Copilot. All rights reserved.</p>
        <span>
          Protected Onboarding Link • Pending Administrator Approval Workflow
        </span>
      </footer>

      {popup && (
        <div
          className="reg-popup-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reg-popup-title"
          onClick={handleClosePopup}
        >
          <div
            className={`reg-popup-card ${popup.type}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="reg-popup-close"
              aria-label="Close popup"
              onClick={handleClosePopup}
            >
              ×
            </button>

            <div className={`reg-popup-icon ${popup.type}`}>
              {popup.type === "success" ? "✓" : "!"}
            </div>

            <h3 id="reg-popup-title">{popup.title}</h3>
            <p>{popup.message}</p>

            <button
              type="button"
              className={`reg-popup-btn ${popup.type}`}
              onClick={handleClosePopup}
            >
              {popup.type === "success" ? "Go to Home Page →" : "Close"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Register;