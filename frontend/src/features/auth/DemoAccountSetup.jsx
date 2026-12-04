import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "./AuthService";

function DemoAccountSetup() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [setup, setSetup] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    let active = true;
    const loadSetup = async () => {
      try {
        const data = await apiRequest(`/accounts/demo-setup/${token}/`);
        if (active) setSetup(data);
      } catch (err) {
        if (active) setError(err?.message || "This setup link is invalid or expired.");
      } finally {
        if (active) setLoading(false);
      }
    };
    loadSetup();
    return () => {
      active = false;
    };
  }, [token]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (setup?.requires_password_setup && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest(`/accounts/demo-setup/${token}/`, {
        method: "POST",
        body: JSON.stringify(
          setup?.requires_password_setup ? { password } : {}
        ),
      });
      setComplete(true);
    } catch (err) {
      setError(err?.message || "Unable to complete workspace setup.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "grid",
        placeItems: "center",
        padding: "24px",
        background: "#f5f6fa",
        fontFamily: "Arial, sans-serif",
      }}
    >
      <section
        style={{
          width: "100%",
          maxWidth: "480px",
          padding: "28px",
          borderRadius: "16px",
          background: "#fff",
          boxShadow: "0 12px 36px rgba(15, 23, 42, 0.12)",
        }}
      >
        <p style={{ margin: "0 0 8px", color: "#e11d48", fontWeight: 700 }}>
          AURON CFO COPILOT
        </p>
        <h1 style={{ margin: "0 0 12px", color: "#0f172a", fontSize: "24px" }}>
          {complete ? "Workspace ready" : "Set up your demo workspace"}
        </h1>

        {loading ? (
          <p role="status">Verifying your secure setup link...</p>
        ) : complete ? (
          <>
            <p role="status" style={{ color: "#334155", lineHeight: 1.5 }}>
              Setup is complete. Sign in with {setup?.email}
              {setup?.requires_password_setup
                ? " and the password you just created"
                : " and your existing password"}
              , then enter the six-digit verification code sent to that email.
            </p>
            <button type="button" onClick={() => navigate("/login")} style={buttonStyle}>
              Go to Login
            </button>
          </>
        ) : setup ? (
          <>
            <p style={{ color: "#475569", lineHeight: 1.5 }}>
              Workspace: <strong>{setup.organization_name}</strong>
              <br />
              Account email: <strong>{setup.email}</strong>
            </p>
            {error && (
              <div role="alert" style={errorStyle}>
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} style={{ display: "grid", gap: "14px" }}>
              {setup.requires_password_setup ? (
                <>
                  <label style={labelStyle}>
                    Create password
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      style={inputStyle}
                    />
                  </label>
                  <label style={labelStyle}>
                    Confirm password
                    <input
                      type="password"
                      autoComplete="new-password"
                      required
                      value={confirmPassword}
                      onChange={(event) => setConfirmPassword(event.target.value)}
                      style={inputStyle}
                    />
                  </label>
                </>
              ) : (
                <p style={{ color: "#475569", lineHeight: 1.5 }}>
                  This email already has an Auron account. Continue to attach
                  the demo workspace, then sign in with your existing password.
                </p>
              )}
              <button type="submit" disabled={submitting} style={buttonStyle}>
                {submitting ? "Completing setup..." : "Activate Workspace"}
              </button>
            </form>
          </>
        ) : (
          <div role="alert" style={errorStyle}>
            {error || "This setup link is invalid or expired."}
          </div>
        )}
      </section>
    </main>
  );
}

const labelStyle = {
  display: "grid",
  gap: "6px",
  color: "#334155",
  fontSize: "14px",
  fontWeight: 600,
};

const inputStyle = {
  width: "100%",
  padding: "11px 12px",
  border: "1px solid #cbd5e1",
  borderRadius: "8px",
  fontSize: "15px",
  boxSizing: "border-box",
};

const buttonStyle = {
  width: "100%",
  border: "none",
  borderRadius: "8px",
  padding: "12px 16px",
  background: "#e11d48",
  color: "#fff",
  fontSize: "15px",
  fontWeight: 700,
  cursor: "pointer",
};

const errorStyle = {
  marginBottom: "14px",
  padding: "10px 12px",
  color: "#b91c1c",
  background: "#fef2f2",
  border: "1px solid #fecaca",
  borderRadius: "8px",
};

export default DemoAccountSetup;
