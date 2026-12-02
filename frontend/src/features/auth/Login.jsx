
import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";

import {
  loginUser,
  verifyLoginOTP,
  resendLoginOTP
} from "./AuthService";

import "../landing/LandingPage.css";

function Login() {
  const [menu, setMenu] = useState(false);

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

  const [showSubscriptionPopup, setShowSubscriptionPopup] =
    useState(false);

  const navigate = useNavigate();

  // LOGIN
  const handleSubmit = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");
    setLoading(true);

    try {
      const data = await loginUser(email.trim(), password);

      if (data.otp_required && data.challenge_id) {
        setChallengeId(data.challenge_id);
        setOtpStep(true);
        setOtp("");
        setResendTimer(60);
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

  // VERIFY OTP
  const handleVerifyOTP = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (otp.length !== 6) {
      setError("Please enter a valid six-digit OTP.");
      return;
    }

    setLoading(true);

    try {
      const data = await verifyLoginOTP(challengeId, otp);
      setVerifiedUser(data);
      setEnteringWorkspace(true);
    } catch (err) {
      setError(
        err.message || "OTP verification failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // BACK TO LOGIN
  const handleBackToLogin = () => {
    setOtpStep(false);
    setOtp("");
    setChallengeId("");
    setError("");
    setSuccess("");
    setResendTimer(0);
  };

  // CONTINUE TO SUBSCRIPTION
  const handleContinueSubscription = () => {
    setShowSubscriptionPopup(false);
    navigate("/pricing");
  };

  // OTP TIMER
  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setTimeout(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer]);

  useEffect(() => {
    if (!enteringWorkspace || !verifiedUser) return undefined;

    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    const timer = window.setTimeout(
      () =>
        navigate("/dashboard", {
          replace: true,
          state: { user: verifiedUser },
        }),
      reducedMotion ? 0 : 850
    );

    return () => window.clearTimeout(timer);
  }, [enteringWorkspace, verifiedUser, navigate]);

  // RESEND OTP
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
      {enteringWorkspace && (
        <div className="auth-workspace-transition" role="status" aria-live="polite">
          <div className="auth-transition-orbit">
            <div className="auth-transition-logo">
              <img src="/auron-dragon-logo.png" alt="" />
            </div>
          </div>
          <span className="auth-transition-kicker">ACCESS VERIFIED</span>
          <h2>Opening your workspace</h2>
          <p>Preparing your financial overview…</p>
          <div className="auth-transition-progress" aria-hidden="true">
            <span />
          </div>
        </div>
      )}

      {/* =================================
          AURON NAVBAR
      ================================= */}

      <header className="lp-header auth-navbar">

        <Link
          className="lp-brand"
          to="/"
          onClick={() => setMenu(false)}
        >
          <span className="lp-brand-symbol">
            <img className="lp-brand-image" src="/auron-dragon-logo.png" alt="Auron logo" />
          </span>

          <span>
            <b>AURON</b>
            <small>CFO COPILOT</small>
          </span>

        </Link>

        <button
          className="lp-menu-toggle"
          type="button"
          onClick={() => setMenu(!menu)}
          aria-label="Toggle navigation"
          aria-expanded={menu}
        >
          {menu ? "✕" : "☰"}
        </button>

        <nav className={menu ? "lp-nav open" : "lp-nav"}>

          <NavLink to="/" end onClick={() => setMenu(false)}>
            Home
          </NavLink>

          <NavLink to="/about" onClick={() => setMenu(false)}>
            About
          </NavLink>

          <NavLink to="/features" onClick={() => setMenu(false)}>
            Features
          </NavLink>

          <NavLink to="/how-it-works" onClick={() => setMenu(false)}>
            How it works
          </NavLink>

          <NavLink to="/pricing" onClick={() => setMenu(false)}>
            Plans &amp; Pricing
          </NavLink>

          <NavLink to="/faq" onClick={() => setMenu(false)}>
            FAQ
          </NavLink>

          <Link
            className="lp-get-started"
            to="/pricing"
            onClick={() => setMenu(false)}
          >
            Get Started <span>→</span>
          </Link>

          <NavLink
            className="lp-login"
            to="/login"
            onClick={() => setMenu(false)}
          >
            Login <span>↗</span>
          </NavLink>

        </nav>

      </header>

      {/* =================================
          LEFT BRANDING SECTION
      ================================= */}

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

      {/* =================================
          RIGHT LOGIN / OTP SECTION
      ================================= */}

      <div className="auth-form-section">

        <div className="auth-card">

          <Link className="auth-back-link" to="/">
            <span aria-hidden="true">←</span>
            Back to Home
          </Link>

          <span className="page-kicker">
            {otpStep ? "EMAIL VERIFICATION" : "ACCOUNT ACCESS"}
          </span>

          {/* ERROR MESSAGE */}

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          {/* SUCCESS MESSAGE */}

          {success && (
            <div className="alert alert-success" role="status">
              {success}
            </div>
          )}

          {!otpStep ? (

            <div className="auth-step-panel" key="credentials">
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

                  <div className="auth-password-wrap">
                    <input
                      id="login-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      required
                    />
                    <button
                      type="button"
                      className="auth-password-toggle"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        {showPassword ? (
                          <>
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                            <path d="M9.9 5.2A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3.1 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.7 10.7 0 0 0 4.1-.8" />
                          </>
                        ) : (
                          <>
                            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
                            <circle cx="12" cy="12" r="3" />
                          </>
                        )}
                      </svg>
                    </button>
                  </div>

                </div>

                <button
                  type="submit"
                  className="auth-submit-btn"
                  disabled={loading}
                >
                  {loading ? "Sending verification code..." : "Sign In"}
                </button>

              </form>

              {loading && (
                <p className="auth-request-status" role="status">
                  Sending a secure sign-in code to your email.
                </p>
              )}

              {/* CREATE ACCOUNT */}

              <div className="auth-footer">

                <span>New to Auron CFO Copilot?</span>

                <button
                  type="button"
                  className="auth-register-btn"
                  onClick={() => setShowSubscriptionPopup(true)}
                >
                  Create Account
                </button>

              </div>

            </div>

          ) : (

            <div className="auth-step-panel" key="verification">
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
                  disabled={loading || enteringWorkspace || otp.length !== 6}
                >
                  {loading ? "Verifying..." : "Verify OTP"}
                </button>

                <button
                  type="button"
                  className="auth-register-btn"
                  onClick={handleBackToLogin}
                  disabled={loading || enteringWorkspace}
                >
                  Back to Login
                </button>

                <button
                  type="button"
                  className="auth-register-btn"
                  onClick={handleResendOTP}
                  disabled={loading || enteringWorkspace || resendTimer > 0}
                >
                  {resendTimer > 0
                    ? `Resend OTP in ${resendTimer}s`
                    : "Resend OTP"}
                </button>

              </form>

            </div>

          )}

        </div>

      </div>

      {/* =================================
          SUBSCRIPTION POPUP
      ================================= */}

      {showSubscriptionPopup && (

        <div
          className="subscription-popup-overlay"
          onClick={() => setShowSubscriptionPopup(false)}
        >

          <div
            className="subscription-popup"
            role="dialog"
            aria-modal="true"
            aria-labelledby="subscription-popup-title"
            onClick={(event) => event.stopPropagation()}
          >

            <button
              type="button"
              className="subscription-popup-close"
              onClick={() => setShowSubscriptionPopup(false)}
              aria-label="Close popup"
            >
              ×
            </button>

            <div className="subscription-popup-logo">
              <img src="/auron-dragon-logo.png" alt="" />
            </div>

            <h2>Auron CFO Copilot</h2>

            <h3 id="subscription-popup-title">
              Ready to manage your business finances smarter?
            </h3>

            <p>
              To create your account, please choose a subscription plan first.
            </p>

            <button
              type="button"
              className="auth-submit-btn"
              onClick={handleContinueSubscription}
            >
              Continue to Subscription
            </button>

            <button
              type="button"
              className="subscription-popup-cancel"
              onClick={() => setShowSubscriptionPopup(false)}
            >
              Maybe Later
            </button>

          </div>

        </div>

      )}

    </div>
  );
}

export default Login;
