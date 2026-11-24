
import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";

import {
  loginUser,
  verifyLoginOTP,
  resendLoginOTP
} from "./AuthService";

import "../landing/LandingPage";

function Login() {
  const [menu, setMenu] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [otpStep, setOtpStep] = useState(false);
  const [otp, setOtp] = useState("");
  const [challengeId, setChallengeId] = useState("");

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
    navigate("/#pricing");
  };

  // OTP TIMER
  useEffect(() => {
    if (resendTimer <= 0) return;

    const timer = setTimeout(() => {
      setResendTimer((prev) => prev - 1);
    }, 1000);

    return () => clearTimeout(timer);
  }, [resendTimer]);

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

            <svg
              className="lp-logo-mark"
              viewBox="0 0 48 48"
              role="img"
              aria-label="Auron logo"
            >
              <path
                d="M7 34.5 18.5 12h7L37 34.5h-7.2l-2.1-4.4H18l-2.2 4.4H7Z"
                fill="none"
                stroke="currentColor"
                strokeWidth="3.4"
                strokeLinejoin="round"
              />

              <path
                d="M18.8 24.7h9.4M24 12v-5"
                fill="none"
                stroke="#55d6c2"
                strokeWidth="3.4"
                strokeLinecap="round"
              />

              <circle
                cx="24"
                cy="7"
                r="2.5"
                fill="#55d6c2"
              />
            </svg>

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

          <Link to="/#features" onClick={() => setMenu(false)}>
            Features
          </Link>

          <Link to="/#how-it-works" onClick={() => setMenu(false)}>
            How it works
          </Link>

          <Link to="/#pricing" onClick={() => setMenu(false)}>
            Pricing
          </Link>

          <Link to="/#faq" onClick={() => setMenu(false)}>
            FAQ
          </Link>

          <Link
            className="lp-get-started"
            to="/#pricing"
            onClick={() => setMenu(false)}
          >
            Get Started <span>→</span>
          </Link>

          <Link
            className="lp-login"
            to="/login"
            onClick={() => setMenu(false)}
          >
            Login <span>↗</span>
          </Link>

        </nav>

      </header>

      {/* =================================
          LEFT BRANDING SECTION
      ================================= */}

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

      {/* =================================
          RIGHT LOGIN / OTP SECTION
      ================================= */}

      <div className="auth-form-section">

        <div className="auth-card">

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

            </>

          ) : (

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
              A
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
