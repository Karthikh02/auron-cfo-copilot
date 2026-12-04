import { useEffect, useState } from "react";
import { apiRequest } from "../auth/AuthService";
import SecureCheckoutModal from "./SecureCheckoutModal";

const formatDuration = (totalSeconds) => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`;
  }

  return `${minutes}m ${seconds}s`;
};

export default function AIQuotaBox({
  orgId,
  userEmail = "",
  quota,
  quotaLoading = false,
  upgradeRequired = false,
  onCloseUpgrade,
  quotaError,
  onUpgraded,
  onRetry,
}) {
  const [paying, setPaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [manualPopupOpen, setManualPopupOpen] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const popupOpen = manualPopupOpen || upgradeRequired;

  const used =
    quota && typeof quota.questions_used === "number"
      ? quota.questions_used
      : 0;
  const limit =
    quota && typeof quota.question_limit === "number"
      ? quota.question_limit
      : 10;
  const percent =
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const resetAt = quota?.free_reset_at
    ? Date.parse(quota.free_reset_at)
    : null;
  const hasValidResetAt = Number.isFinite(resetAt);
  const secondsUntilReset = hasValidResetAt && currentTime > 0
    ? Math.max(0, Math.ceil((resetAt - currentTime) / 1000))
    : null;
  const resetMessage =
    quota?.plan === "free" && secondsUntilReset !== null
      ? secondsUntilReset > 0
        ? `Your free questions reset in ${formatDuration(secondsUntilReset)}.`
        : "Your free questions are resetting. Refreshing your quota..."
      : "";

  useEffect(() => {
    if (!hasValidResetAt) return undefined;

    const updateTime = () => setCurrentTime(Date.now());
    const initialTimer = window.setTimeout(updateTime, 0);
    const interval = window.setInterval(() => {
      updateTime();
    }, 1000);
    const refreshTimer = window.setTimeout(() => {
      updateTime();
      if (onUpgraded) onUpgraded();
    }, Math.max(0, resetAt - Date.now()) + 250);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      window.clearTimeout(refreshTimer);
    };
  }, [hasValidResetAt, resetAt, onUpgraded]);

  if (!quota) {
    return (
      <div className="fm-result" role={quotaLoading ? "status" : "alert"}>
        {quotaLoading
          ? "Loading AI usage..."
          : `AI usage is unavailable. ${quotaError || "Check your active organization membership."}`}
      </div>
    );
  }

  const closePopup = () => {
    setManualPopupOpen(false);
    if (onCloseUpgrade) onCloseUpgrade();
  };

  const startCheckout = async (customerEmail) => {
    if (!orgId || paying) return;
    if (!window.Razorpay) {
      setStatusMsg("Razorpay checkout script failed to load.");
      return;
    }

    setPaying(true);
    setStatusMsg("");

    const targetPlan = quota?.plan === "growth" ? "business" : "growth";
    const targetLabel = targetPlan === "business" ? "Business Plan (30 Days)" : "Growth Plan (30 Days)";

    try {
      const order = await apiRequest("/ai/billing/create-order/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Organisation-ID": String(orgId),
        },
        body: JSON.stringify({
          email: customerEmail,
          plan: targetPlan,
        }),
      });
      const orderPrice = new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: order.currency || "INR",
        maximumFractionDigits: 0,
      }).format(order.amount / 100);

      const razorpay = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Auron CFO Copilot",
        description: `${targetLabel} - ${orderPrice}`,
        order_id: order.order_id,
        prefill: { email: customerEmail },
        theme: { color: "#ed3448" },
        handler: async (response) => {
          try {
            const verified = await apiRequest(
              "/ai/billing/verify-payment/",
              {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-Organisation-ID": String(orgId),
                },
                body: JSON.stringify({
                  plan: targetPlan,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              }
            );

            if (verified?.status === "success") {
              setManualPopupOpen(false);
              if (onCloseUpgrade) onCloseUpgrade();
              setStatusMsg(`${targetPlan.charAt(0).toUpperCase() + targetPlan.slice(1)} plan activated!`);
              if (onUpgraded) await onUpgraded();
              if (onRetry) await onRetry();
            } else {
              setStatusMsg(
                verified?.error || "Payment verification failed."
              );
            }
          } catch (error) {
            setStatusMsg(error.message || "Payment verification failed.");
          }
        },
      });

      razorpay.open();
    } catch (error) {
      setStatusMsg(
        error.message || "Unable to start Razorpay checkout."
      );
    } finally {
      setPaying(false);
    }
  };

  const planName = quota?.plan || "free";

  return (
    <div
      className="fm-result"
      style={{ display: "flex", flexDirection: "column", gap: 8 }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <span>
          Plan: <b>{planName}</b> | Usage: <b>{used} / {limit}</b> ({percent}%)
          {quotaError ? ` - ${quotaError}` : ""}
          {resetMessage ? ` - ${resetMessage}` : ""}
          {statusMsg ? ` - ${statusMsg}` : ""}
        </span>
        {planName !== "pro" && (
          <button
            type="button"
            className="fm-button"
            disabled={paying}
            onClick={() => setManualPopupOpen(true)}
          >
            {paying ? "Opening Razorpay..." : "Upgrade to Pro"}
          </button>
        )}
      </div>

      <div
        style={{
          height: 6,
          borderRadius: 999,
          background: "#e2e8f0",
          overflow: "hidden",
        }}
        aria-label={`${percent}% of AI question limit used`}
      >
        <div
          style={{
            height: "100%",
            width: `${percent}%`,
            background: percent >= 90 ? "#ed3448" : "#7c3aed",
          }}
        />
      </div>

      {popupOpen && (
        <SecureCheckoutModal
          isOpen={popupOpen}
          defaultEmail={userEmail}
          paying={paying}
          onClose={closePopup}
          onConfirm={startCheckout}
          limitMessage={upgradeRequired ? quotaError : ""}
          resetMessage={resetMessage}
          pricePaise={quota?.pro_price_paise}
        />
      )}
    </div>
  );
}