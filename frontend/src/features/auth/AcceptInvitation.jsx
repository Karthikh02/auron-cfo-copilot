
import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { apiRequest } from "./AuthService";

function AcceptInvitation() {
  const { token } = useParams();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    otp: "",
    password: "",
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((prev) => ({
      ...prev,
      [name]:
        name === "otp"
          ? value.replace(/\D/g, "").slice(0, 6)
          : value,
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");

    if (formData.otp.length !== 6) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    if (!formData.password.trim()) {
      setError("Please enter your password.");
      return;
    }

    try {
      setLoading(true);

      const response = await apiRequest(
        "/accounts/invitations/accept/",
        {
          method: "POST",
          body: JSON.stringify({
            token,
            otp: formData.otp,
            password: formData.password,
            first_name: formData.first_name,
            last_name: formData.last_name,
          }),
        }
      );

      console.log("Invitation accepted:", response);

      setSuccess(true);

    } catch (err) {
      console.error("Invitation acceptance error:", err);

      setError(
        err.message || "Unable to accept invitation. Please try again."
      );

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">

      {/* LEFT BRANDING SECTION */}

      <div className="auth-brand-section">

        <div className="auth-brand-content">

          <div className="auth-brand-logo">
            <img src="/auron-dragon-logo.png" alt="Auron logo" />
          </div>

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

      {/* RIGHT INVITATION SECTION */}

      <div className="auth-form-section">

        <div className="auth-card">

          <span className="page-kicker">
            {success ? "INVITATION COMPLETED" : "EMPLOYEE REGISTRATION"}
          </span>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {success ? (

            /* SUCCESS MESSAGE */

            <>
              <h2>Invitation Accepted!</h2>

              <p className="auth-description">
                Your employee account has been successfully created
                and you have joined your organization.
              </p>

              <button
                type="button"
                className="auth-submit-btn"
                onClick={() => navigate("/")}
              >
                Go to Login
              </button>
            </>

          ) : (

            /* INVITATION FORM */

            <>
              <h2>Accept Your Invitation</h2>

              <p className="auth-description">
                Complete your employee registration to join
                your organization's workspace.
              </p>

              <form onSubmit={handleSubmit}>

                <div className="auth-field">

                  <label htmlFor="invite-first-name">
                    First Name
                  </label>

                  <input
                    id="invite-first-name"
                    type="text"
                    name="first_name"
                    placeholder="Enter your first name"
                    value={formData.first_name}
                    onChange={handleChange}
                  />

                </div>

                <div className="auth-field">

                  <label htmlFor="invite-last-name">
                    Last Name
                  </label>

                  <input
                    id="invite-last-name"
                    type="text"
                    name="last_name"
                    placeholder="Enter your last name"
                    value={formData.last_name}
                    onChange={handleChange}
                  />

                </div>

                <div className="auth-field">

                  <label htmlFor="invite-otp">
                    Verification Code
                  </label>

                  <input
                    id="invite-otp"
                    type="text"
                    name="otp"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={formData.otp}
                    onChange={handleChange}
                    required
                  />

                </div>

                <div className="auth-field">

                  <label htmlFor="invite-password">
                    Password
                  </label>

                  <input
                    id="invite-password"
                    type="password"
                    name="password"
                    autoComplete="new-password"
                    placeholder="Create your password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                  />

                </div>

                <button
                  type="submit"
                  className="auth-submit-btn"
                  disabled={loading}
                >
                  {loading
                    ? "Accepting Invitation..."
                    : "Accept Invitation"}
                </button>

              </form>

              <div className="auth-footer">

                <span>Already have an account?</span>

                <button
                  type="button"
                  className="auth-register-btn"
                  onClick={() => navigate("/")}
                >
                  Login
                </button>

              </div>
            </>
          )}

        </div>

      </div>

    </div>
  );
}

export default AcceptInvitation;
