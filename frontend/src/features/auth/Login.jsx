
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {
  loginUser,
  verifyLoginOTP,
  resendLoginOTP
} from "./AuthService";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [resendTimer, setResendTimer] = useState(0);
  const [success, setSuccess] = useState("");

  const navigate = useNavigate();

  // Step 1: Verify email and password
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setLoading(true);

    try {
      const data = await loginUser(email.trim(), password);

      if (data.otp_required && data.challenge_id) {
        setChallengeId(data.challenge_id);
        setOtpStep(true);
        setOtp("");
        setResendTimer(60);
        setSuccess("");
      } else {
        setError("OTP challenge was not received. Please try again.");
      }
    } catch (err) {
      setError(
        err.message || "Login failed. Please check your details."
      );
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify email OTP
  const handleVerifyOTP = async (event) => {
    event.preventDefault();

    setError("");

    if (otp.length !== 6) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const data = await verifyLoginOTP(challengeId, otp);

      // Navigate only after successful OTP verification
      navigate("/dashboard", {
        replace: true,
        state: { user: data },
      });
    } catch (err) {
      setError(
        err.message || "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // Return to login screen
  const handleBackToLogin = () => {
    setOtpStep(false);
    setOtp("");
    setChallengeId("");
    setError("");
    setResendTimer(0);
    setSuccess("");
  };

  useEffect(() => {
  if (resendTimer <= 0) return;

  const timer = setTimeout(() => {
    setResendTimer((prev) => prev - 1);
  }, 1000);

  return () => clearTimeout(timer);
}, [resendTimer]);

// Step 3: Resend Login OTP
const handleResendOTP = async () => {
  setError("");
  setSuccess("");
  setLoading(true);

  try {
    const data = await resendLoginOTP(challengeId);

    setSuccess(data.message || "New OTP sent successfully.");
    setOtp("");
    setResendTimer(60);

  } catch (err) {
    setError(err.message || "Unable to resend OTP.");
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

      {/* RIGHT LOGIN / OTP SECTION */}

      <div className="auth-form-section">
        <div className="auth-card">

          <span className="page-kicker">
            {otpStep ? "EMAIL VERIFICATION" : "ACCOUNT ACCESS"}
          </span>

          {/* Error Message */}

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {!otpStep ? (

            /* LOGIN FORM */

            <>
              <h2>Welcome back</h2>

              <p className="auth-description">
                Sign in to access your organization's finance workspace.
              </p>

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
            </>

          ) : (

            /* OTP VERIFICATION FORM */

            <>
              <h2>Verify Your Email</h2>

              <p className="auth-description">
                We have sent a six-digit verification code to:
              </p>

              <p className="auth-description">
                <strong>{email}</strong>
              </p>

              <form onSubmit={handleVerifyOTP}>

                <div className="auth-field">
                  <label htmlFor="login-otp">
                    Enter Verification OTP
                  </label>

                  <input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(event) =>
                      setOtp(event.target.value.replace(/\D/g, ""))
                    }
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="auth-submit-btn"
                  disabled={loading || otp.length !== 6}
                >
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  type="button"
                  className="auth-register-btn"
                  onClick={handleBackToLogin}
                  disabled={loading}
                >
                  Back to Login
                </button>
                <button
  type="button"
  className="auth-register-btn"
  onClick={handleResendOTP}
  disabled={loading || resendTimer > 0}
>
  {resendTimer > 0
    ? `Resend OTP in ${resendTimer}s`
    : "Resend OTP"}
</button>
              </form>
            </>
          )}

        </div>
      </div>
      {success && (
  <div className="alert alert-success" role="status">
    {success}
  </div>
)}

    </div>
  );
}

export default Login;
