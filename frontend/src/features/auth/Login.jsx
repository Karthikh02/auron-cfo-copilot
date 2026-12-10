import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  loginUser,
  verifyLoginOTP,
  resendLoginOTP,
  requestPasswordResetOTP,
  verifyPasswordResetOTP,
  completePasswordReset,
} from "./AuthService";

import "../landing/LandingPage.css";
import "./AuthPages.css";
import AuthNavbar from "./AuthNavbar";

function Login() {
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

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [enteringWorkspace, setEnteringWorkspace] = useState(false);
  const [verifiedUser, setVerifiedUser] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [resendTimer, setResendTimer] = useState(0);
  const [showSubscriptionPopup, setShowSubscriptionPopup] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetStep, setResetStep] = useState(1);
  const [resetEmail, setResetEmail] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetChallengeId, setResetChallengeId] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmNewPassword, setConfirmNewPassword] = useState("");
  const [resetError, setResetError] = useState("");
  const [resetLoading, setResetLoading] = useState(false);

  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await loginUser(email.trim(), password);
      if (data.otp_required && data.challenge_id) {
        setEmail(data.email || email.trim());
        setChallengeId(data.challenge_id);
        setOtpStep(true);
        setOtp("");
        setResendTimer(60);
      } else {
        setError("OTP challenge was not received. Please try again.");
      }
    } catch (err) {
      let msg = err.message || "Login failed. Please check your details.";
      try {
        const parsed = JSON.parse(msg);
        msg =
          parsed?.non_field_errors?.[0] ||
          parsed?.detail ||
          parsed?.message ||
          msg;
      } catch {
        // plain string message
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async (event) => {
    event.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await verifyLoginOTP(challengeId, otp.trim());
      const userObj = data.user || { email: email.trim() };
      setVerifiedUser(userObj);
      setEnteringWorkspace(true);
    } catch (err) {
      setError(err.message || "Invalid or expired OTP.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (resendTimer <= 0) return;
    const timer = setTimeout(() => setResendTimer((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [resendTimer]);

  useEffect(() => {
    if (!enteringWorkspace || !verifiedUser) return undefined;
    const targetRoute = verifiedUser.is_superuser ? "/admin" : "/dashboard";
    const timer = window.setTimeout(() => {
      navigate(targetRoute, { replace: true, state: { user: verifiedUser } });
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [enteringWorkspace, verifiedUser, navigate]);

  const handleResendOTP = async () => {
    if (resendTimer > 0) return;
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      await resendLoginOTP(challengeId);
      setResendTimer(60);
      setSuccess("A new OTP has been sent to your email.");
    } catch (err) {
      setError(err.message || "Unable to resend OTP.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestResetOTP = async (event) => {
    event.preventDefault();
    setResetError("");
    setResetLoading(true);
    try {
      const data = await requestPasswordResetOTP(resetEmail.trim());
      if (!data.challenge_id) {
        setResetError("If an active account exists for that email, a code was sent. Check the address and try again.");
        return;
      }
      setResetChallengeId(data.challenge_id);
      setResetStep(2);
    } catch (err) {
      setResetError(err.message || "Unable to send a verification code.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleVerifyResetOTP = async (event) => {
    event.preventDefault();
    setResetError("");
    setResetLoading(true);
    try {
      await verifyPasswordResetOTP(resetChallengeId, resetOtp.trim());
      setResetStep(3);
    } catch (err) {
      setResetError(err.message || "The code is invalid or expired.");
    } finally {
      setResetLoading(false);
    }
  };

  const handleCompleteReset = async (event) => {
    event.preventDefault();
    setResetError("");
    if (newPassword !== confirmNewPassword) {
      setResetError("The passwords do not match.");
      return;
    }
    setResetLoading(true);
    try {
      await completePasswordReset(resetChallengeId, newPassword, confirmNewPassword);
      setShowForgotPassword(false);
      setResetStep(1);
      setResetChallengeId("");
      setPassword("");
      setEmail(resetEmail);
      setSuccess("Your password has been changed. Sign in with your new password.");
    } catch (err) {
      setResetError(err.message || "Unable to change your password.");
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="landing-page" data-theme={theme}>
      <AuthNavbar theme={theme} onToggleTheme={toggleTheme} />

      {enteringWorkspace && (
        <div className="lp-checkout-overlay" role="status" aria-live="polite">
          <div className="lp-checkout-modal" style={{ textAlign: "center" }}>
            <div className="lp-eyebrow" style={{ justifyContent: "center" }}>
              <i /> ACCESS VERIFIED
            </div>
            <h2>Opening your workspace</h2>
            <p>Preparing your financial overview…</p>
          </div>
        </div>
      )}

      <main className="auth-shell">
        <div className="auth-grid">
          <div className="auth-copy">
            <div className="lp-eyebrow">
              <i /> SECURE WORKSPACE ACCESS
            </div>
            <h1>
              Welcome back to
              <br />
              <em>Auron CFO Copilot.</em>
            </h1>
            <p>
              Sign in with your organisation credentials and one-time
              verification code to access your cash-flow forecasts, budgets, and
              AI CFO assistant.
            </p>
            <div className="auth-points">
              <div>
                <span>01</span> Role-based access &amp; tenant isolation
              </div>
              <div>
                <span>02</span> 7–90 day rolling cash-flow intelligence
              </div>
              <div>
                <span>03</span> OTP-protected executive sign-in
              </div>
            </div>
          </div>

          <div className="auth-card">
            <h2>{otpStep ? "Verify your OTP" : "Sign in"}</h2>
            <p className="auth-sub">
              {otpStep
                ? `Enter the 6-digit verification code sent to ${email}.`
                : "Enter your email and password to continue."}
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

            {!otpStep ? (
              <form onSubmit={handleSubmit} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="login-email">Email or username</label>
                  <input
                    id="login-email"
                    type="text"
                    required
                    placeholder="you@company.com or your username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="username"
                  />
                </div>

                <div className="auth-field">
                  <label htmlFor="login-password">Password</label>
                  <div className="auth-password-wrap">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowPassword((prev) => !prev)}
                    >
                      {showPassword ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>

                <div className="auth-forgot-row">
                  <button type="button" onClick={() => {
                    setResetEmail(email);
                    setResetError("");
                    setResetOtp("");
                    setNewPassword("");
                    setConfirmNewPassword("");
                    setResetStep(1);
                    setShowForgotPassword(true);
                  }}>Forgot password?</button>
                </div>

                <div className="auth-actions">
                  <button
                    type="submit"
                    className="lp-button primary"
                    disabled={loading}
                    style={{ width: "100%" }}
                  >
                    {loading ? "Signing in..." : "Continue →"}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleVerifyOTP} className="auth-form">
                <div className="auth-field">
                  <label htmlFor="login-otp">6-digit OTP</label>
                  <input
                    id="login-otp"
                    type="text"
                    required
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    autoComplete="one-time-code"
                  />
                </div>

                <div className="auth-actions">
                  <button
                    type="submit"
                    className="lp-button primary"
                    disabled={loading}
                    style={{ width: "100%" }}
                  >
                    {loading ? "Verifying..." : "Verify & Sign in →"}
                  </button>
                  <button
                    type="button"
                    className="lp-button outline"
                    disabled={resendTimer > 0 || loading}
                    onClick={handleResendOTP}
                    style={{ width: "100%" }}
                  >
                    {resendTimer > 0
                      ? `Resend OTP in ${resendTimer}s`
                      : "Resend OTP"}
                  </button>
                  <button
                    type="button"
                    className="lp-button outline"
                    onClick={() => {
                      setOtpStep(false);
                      setError("");
                      setSuccess("");
                    }}
                    style={{ width: "100%" }}
                  >
                    ← Back to login
                  </button>
                </div>
              </form>
            )}

            <div className="auth-foot">
              New organisation?{" "}
              <button
                type="button"
                onClick={() => setShowSubscriptionPopup(true)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#e53935",
                  fontWeight: 700,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                Create Organisation →
              </button>
            </div>

            <div className="auth-foot">
              New organisation?{" "}
              <button
                type="button"
                onClick={() => setShowSubscriptionPopup(true)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#e53935",
                  fontWeight: 700,
                  cursor: "pointer",
                  padding: 0,
                }}
              >
                View subscription plans →
              </button>
            </div>
          </div>
        </div>
      </main>

      {showSubscriptionPopup && (
        <div
          className="lp-checkout-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowSubscriptionPopup(false);
          }}
        >
          <div className="lp-checkout-modal">
            <button
              type="button"
              className="lp-checkout-close"
              onClick={() => setShowSubscriptionPopup(false)}
              aria-label="Close"
            >
              ×
            </button>
            <div className="lp-eyebrow">
              <i /> SUBSCRIPTION REQUIRED
            </div>
            <h2>Choose a plan to register</h2>
            <p>
              Select a subscription plan and complete payment to receive your
              secure organisation registration link.
            </p>
            <Link
              to="/pricing"
              className="lp-button primary"
              style={{ width: "100%" }}
            >
              Go to Plans &amp; Pricing →
            </Link>
          </div>
        </div>
      )}

      {showForgotPassword && (
        <div className="lp-checkout-overlay" onClick={(event) => {
          if (event.target === event.currentTarget && !resetLoading) setShowForgotPassword(false);
        }}>
          <div className="lp-checkout-modal auth-reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title">
            <button type="button" className="lp-checkout-close" onClick={() => setShowForgotPassword(false)} aria-label="Close">×</button>
            <div className="lp-eyebrow"><i /> ACCOUNT RECOVERY</div>
            <h2 id="reset-title">{resetStep === 1 ? "Reset your password" : resetStep === 2 ? "Verify your email" : "Choose a new password"}</h2>
            <p>{resetStep === 1 ? "Enter your account email and we’ll send a one-time code." : resetStep === 2 ? `Enter the 6-digit code sent to ${resetEmail}.` : "Set and confirm your new password."}</p>
            {resetError && <div role="alert" className="auth-alert error">{resetError}</div>}
            {resetStep === 1 && <form className="auth-form" onSubmit={handleRequestResetOTP}>
              <div className="auth-field"><label htmlFor="reset-email">Email address</label><input id="reset-email" type="email" required autoComplete="email" value={resetEmail} onChange={(event) => setResetEmail(event.target.value)} /></div>
              <button className="lp-button primary" disabled={resetLoading}>{resetLoading ? "Checking…" : "Check and send code"}</button>
            </form>}
            {resetStep === 2 && <form className="auth-form" onSubmit={handleVerifyResetOTP}>
              <div className="auth-field"><label htmlFor="reset-otp">6-digit code</label><input id="reset-otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={resetOtp} onChange={(event) => setResetOtp(event.target.value.replace(/\D/g, ""))} /></div>
              <button className="lp-button primary" disabled={resetLoading}>{resetLoading ? "Verifying…" : "Verify code"}</button>
            </form>}
            {resetStep === 3 && <form className="auth-form" onSubmit={handleCompleteReset}>
              <div className="auth-field"><label htmlFor="reset-new-password">New password</label><input id="reset-new-password" type="password" autoComplete="new-password" required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></div>
              <div className="auth-field"><label htmlFor="reset-confirm-password">Confirm new password</label><input id="reset-confirm-password" type="password" autoComplete="new-password" required value={confirmNewPassword} onChange={(event) => setConfirmNewPassword(event.target.value)} /></div>
              <button className="lp-button primary" disabled={resetLoading}>{resetLoading ? "Changing password…" : "Change password"}</button>
            </form>}
          </div>
        </div>
      )}
    </div>
  );
}

export default Login;
