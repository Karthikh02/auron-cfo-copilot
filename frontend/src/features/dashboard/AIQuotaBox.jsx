import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../auth/AuthService";

export function useQuota(orgId) {
  const [quota, setQuota] = useState(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [quotaError, setQuotaError] = useState("");

  const refreshQuota = useCallback(async () => {
    if (!orgId) return;
    try {
      const data = await apiRequest("/ai/quota/", {
        headers: { "X-Organisation-ID": String(orgId) },
      });
      setQuota(data);
      if (data?.plan === "pro") {
        setUpgradeRequired(false);
        setQuotaError("");
      }
    } catch {}
  }, [orgId]);

  useEffect(() => {
    refreshQuota();
  }, [refreshQuota]);

  return { quota, upgradeRequired, setUpgradeRequired, quotaError, setQuotaError, refreshQuota };
}

export default function AIQuotaBox({ orgId, quota, upgradeRequired, quotaError, onUpgraded, onRetry }) {
  const [paying, setPaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");

  const startCheckout = async () => {
    if (!orgId || paying) return;
    setPaying(true);
    setStatusMsg("");
    try {
      const order = await apiRequest("/ai/billing/create-order/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Organisation-ID": String(orgId),
        },
        body: JSON.stringify({}),
      });

      const rzp = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency || "INR",
        name: "Auron CFO Copilot",
        description: "AI Assistant Pro Plan (30 Days)",
        order_id: order.order_id,
        theme: { color: "#f43f5e" },
        handler: async function (response) {
          const verified = await apiRequest("/ai/billing/verify-payment/", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-Organisation-ID": String(orgId),
            },
            body: JSON.stringify({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            }),
          });
          if (verified?.status === "success") {
            setStatusMsg("Pro plan activated!");
            if (onUpgraded) await onUpgraded();
            if (onRetry) await onRetry();
          }
        },
      });
      rzp.open();
    } catch (err) {
      setStatusMsg(err?.message || "Unable to start Razorpay checkout.");
    } finally {
      setPaying(false);
    }
  };

  const showUpgrade = upgradeRequired || (quota && quota.plan !== "pro" && quota.questions_used >= quota.question_limit);

  return (
    <div className="fm-result">
      <span>
        Plan: <b>{quota?.plan || "free"}</b> | Questions used: <b>{quota?.questions_used ?? 0} / {quota?.question_limit ?? 10}</b>
        {quotaError ? ` - ${quotaError}` : ""}
        {statusMsg ? ` - ${statusMsg}` : ""}
      </span>
      {showUpgrade && (
        <button type="button" className="fm-button" disabled={paying} onClick={startCheckout}>
          {paying ? "Opening Razorpay..." : "Upgrade to Pro"}
        </button>
      )}
    </div>
  );
}