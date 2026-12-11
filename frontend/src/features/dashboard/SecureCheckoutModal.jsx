import { useState } from "react";
import FinanceIcon from "../../components/icons/FinanceIcon";

export default function SecureCheckoutModal({
  isOpen,
  defaultEmail = "",
  paying = false,
  onClose,
  onConfirm,
  limitMessage = "",
  resetMessage = "",
  pricePaise,
}) {
  const [email, setEmail] = useState(defaultEmail);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !trimmed.includes("@")) {
      setError("Please enter a valid email address for your receipt.");
      return;
    }
    setError("");
    if (onConfirm) {
      await onConfirm(trimmed);
    }
  };

  const formattedPrice =
    typeof pricePaise === "number"
      ? new Intl.NumberFormat("en-IN", {
          style: "currency",
          currency: "INR",
          maximumFractionDigits: 0,
        }).format(pricePaise / 100)
      : null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        className="fm-result"
        style={{
          width: "100%",
          maxWidth: 420,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          padding: 24,
          borderRadius: 12,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h3 style={{ margin: 0 }}>Upgrade to AI Assistant Pro</h3>
          <button
            type="button"
            onClick={onClose}
            disabled={paying}
            aria-label="Close modal"
            style={{ background: "transparent", border: "none", cursor: "pointer", padding: 4 }}
          >
            <FinanceIcon name="close" />
          </button>
        </div>

        {limitMessage && (
          <div
            role="alert"
            style={{
              padding: "12px 14px",
              border: "1px solid #f1b8bf",
              borderRadius: 9,
              background: "#fff3f4",
              color: "#84202d",
              fontSize: 13,
              lineHeight: 1.5,
            }}
          >
            {limitMessage}
          </div>
        )}

        {resetMessage && (
          <p
            role="status"
            style={{
              margin: 0,
              color: "#51525a",
              fontSize: 13,
            }}
          >
            {resetMessage}
          </p>
        )}

        <p style={{ margin: 0, fontSize: 14, opacity: 0.85 }}>
          30-day Pro access for <strong>Auron CFO Copilot</strong>. Confirm
          the email address where your payment receipt and updates should be
          sent.
        </p>

        {formattedPrice && (
          <div
            style={{
              padding: "14px 16px",
              border: "1px solid #f1b8bf",
              borderRadius: 10,
              background: "#fff5f6",
            }}
          >
            <strong style={{ color: "#b42335", fontSize: 24 }}>
              {formattedPrice}
            </strong>
            <span style={{ marginLeft: 6, color: "#60616a", fontSize: 13 }}>
              / 30 days
            </span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
            <span>Billing Email</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              disabled={paying}
              required
              style={{ padding: "8px 10px", borderRadius: 8, border: "1px solid #cbd5e1" }}
            />
          </label>

          {error && (
            <div style={{ color: "#ff007f", fontSize: 13 }}>
              {error}
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
            <button
              type="button"
              className="fm-button"
              onClick={onClose}
              disabled={paying}
              style={{ opacity: 0.8 }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="fm-button"
              disabled={paying}
            >
              {paying ? "Opening Razorpay..." : "Proceed to Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
