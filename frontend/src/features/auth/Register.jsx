
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { registerUser } from "./AuthService";

function Register() {
  const navigate = useNavigate();

  // Read payment registration token from the URL.
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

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

  // Handle input changes.
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Handle registration submission.
  const handleSubmit = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    // Payment token is mandatory.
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

    if (Number(formData.employee_count) < 1) {
      setError("Employee count must be at least 1.");
      return;
    }

    const userData = {
      ...formData,
      employee_count: Number(formData.employee_count),
      token: token,
    };

    try {
      setLoading(true);

      const data = await registerUser(userData);

      setSuccess(
        data.message ||
        "Registration submitted successfully!"
      );

      setFormData(initialFormData);
      setConfirmPassword("");

    } catch (err) {
      console.error("Registration failed:", err);
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-page">

      {/* LEFT BRANDING SECTION */}

      <aside className="register-brand-section">
        <div className="register-brand-content">
          <div className="register-brand-logo">
            <img src="/auron-dragon-logo.png" alt="Auron logo" />
          </div>

          <h1>Auron</h1>
          <h2>CFO Copilot</h2>

          <p>
            Bring your organization's financial information
            together in one organized workspace.
          </p>

          <div className="register-brand-divider"></div>

          <div className="register-brand-features">
            <div>
              <span>01</span>
              <p>Organization Management</p>
            </div>

            <div>
              <span>02</span>
              <p>Financial Workspace</p>
            </div>

            <div>
              <span>03</span>
              <p>Role-Based Access</p>
            </div>
          </div>
        </div>

        <div className="register-brand-footer">
          © 2026 Auron CFO Copilot
        </div>
      </aside>

      {/* RIGHT REGISTRATION SECTION */}

      <main className="register-form-section">
        <div className="register-card">

          <div className="register-header">
            <span className="page-kicker">
              GET STARTED
            </span>

            <h2>Create Your Account</h2>

            <p>
              Register your organization and create a Business Owner account.
            </p>

            {!token && (
              <div className="register-token-notice" role="status">
                <strong>Secure registration link required.</strong>
                {" "}Open the registration link sent to your email after payment.
              </div>
            )}
          </div>

          {/* ALERT MESSAGES */}

          {error && (
            <div className="register-alert error" role="alert">
              {error}
            </div>
          )}

          {success && (
            <div className="register-alert success" role="status">
              {success}
              <p>
                Your organization registration is submitted.
                Access will be available after approval.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit}>

            {/* COMPANY INFORMATION */}

            <section className="register-form-section-group">
              <div className="register-section-heading">
                <span className="register-section-number">01</span>
                <div>
                  <h3>Company Information</h3>
                  <p>Enter your organization details.</p>
                </div>
              </div>

              <div className="register-form-grid">

                <div className="register-field">
                  <label htmlFor="company-name">Company Name *</label>
                  <input
                    id="company-name"
                    type="text"
                    name="name"
                    placeholder="Enter company name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="business-type">Business Type *</label>
                  <input
                    id="business-type"
                    type="text"
                    name="business_type"
                    placeholder="Enter business type"
                    value={formData.business_type}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="industry">Industry *</label>
                  <input
                    id="industry"
                    type="text"
                    name="industry"
                    placeholder="Enter industry"
                    value={formData.industry}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="country">Country *</label>
                  <input
                    id="country"
                    type="text"
                    name="country"
                    placeholder="Enter country"
                    value={formData.country}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="base-currency">Base Currency *</label>
                  <input
                    id="base-currency"
                    type="text"
                    name="base_currency"
                    placeholder="Example: INR"
                    value={formData.base_currency}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="financial-year">
                    Financial Year Start *
                  </label>
                  <input
                    id="financial-year"
                    type="date"
                    name="financial_year_start"
                    value={formData.financial_year_start}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="timezone">Timezone *</label>
                  <input
                    id="timezone"
                    type="text"
                    name="timezone"
                    placeholder="Example: Asia/Kolkata"
                    value={formData.timezone}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="employee-count">
                    Number of Employees *
                  </label>
                  <input
                    id="employee-count"
                    type="number"
                    name="employee_count"
                    placeholder="Enter employee count"
                    value={formData.employee_count}
                    onChange={handleChange}
                    min="1"
                    required
                  />
                </div>

                <div className="register-field register-field-wide">
                  <label htmlFor="finance-contact">
                    Finance Contact *
                  </label>
                  <input
                    id="finance-contact"
                    type="text"
                    name="finance_contact"
                    placeholder="Finance contact email or phone"
                    value={formData.finance_contact}
                    onChange={handleChange}
                    required
                  />
                </div>

              </div>
            </section>

            {/* OWNER INFORMATION */}

            <section className="register-form-section-group">
              <div className="register-section-heading">
                <span className="register-section-number">02</span>
                <div>
                  <h3>Owner Information</h3>
                  <p>Create your Business Owner login details.</p>
                </div>
              </div>

              <div className="register-form-grid">

                <div className="register-field register-field-wide">
                  <label htmlFor="owner-name">Owner Full Name *</label>
                  <input
                    id="owner-name"
                    type="text"
                    name="owner_full_name"
                    placeholder="Enter full name"
                    value={formData.owner_full_name}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field register-field-wide">
                  <label htmlFor="owner-email">Owner Email *</label>
                  <input
                    id="owner-email"
                    type="email"
                    name="owner_email"
                    placeholder="Enter email address used for payment"
                    value={formData.owner_email}
                    onChange={handleChange}
                    required
                  />
                  <small>
                    Use the same email address used during payment.
                  </small>
                </div>

                <div className="register-field">
                  <label htmlFor="owner-password">Password *</label>
                  <input
                    id="owner-password"
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="Create password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />
                </div>

                <div className="register-field">
                  <label htmlFor="confirm-password">
                    Confirm Password *
                  </label>
                  <input
                    id="confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Confirm password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                  />
                </div>

              </div>
            </section>

            {/* SUBMIT */}

            <div className="register-submit-section">
              <button
                type="submit"
                className="register-submit-btn"
                disabled={loading || !token}
              >
                {loading
                  ? "Submitting Registration..."
                  : "Create Organization Account"}
              </button>

              <p>
                By submitting, your organization will be sent for approval.
              </p>
            </div>

          </form>

          {/* LOGIN LINK */}

          <div className="register-login-footer">
            <span>Already have an account?</span>

            <button
              type="button"
              onClick={() => navigate("/login")}
            >
              Login
            </button>
          </div>

        </div>
      </main>

    </div>
  );
}

export default Register;
