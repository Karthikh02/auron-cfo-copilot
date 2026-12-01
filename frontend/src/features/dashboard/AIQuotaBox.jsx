import { useEffect, useState, useCallback } from "react";
import { apiRequest } from "../auth/AuthService";
import SecureCheckoutModal from "./SecureCheckoutModal";

export function useQuota(orgId) {
  const [quota, setQuota] = useState(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [quotaError, setQuotaError] = useState("");
  const refreshQuota = useCallback(async () => { if (!orgId) return; try { const data = await apiRequest("/ai/quota/", { headers: { "X-Organisation-ID": String(orgId) } }); setQuota(data); if (data && data.plan === "pro") { setUpgradeRequired(false); setQuotaError(""); } } catch {} }, [orgId]);
  useEffect(() => { refreshQuota(); }, [refreshQuota]);
  return { quota, upgradeRequired, setUpgradeRequired, quotaError, setQuotaError, refreshQuota };
}
export default function AIQuotaBox({ orgId, userEmail = "", quota, upgradeRequired = false, onCloseUpgrade, quotaError, onUpgraded, onRetry }) {
  const [paying, setPaying] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [popupOpen, setPopupOpen] = useState(false);
  const used = quota && typeof quota.questions_used === "number" ? quota.questions_used : 0;
  const lim = quota && typeof quota.question_limit === "number" ? quota.question_limit : 10;
  const pct = lim > 0 ? Math.min(100, Math.round((used / lim) * 100)) : 0;
  useEffect(() => { if (upgradeRequired) setPopupOpen(true); }, [upgradeRequired]);
  const closePopup = () => { setPopupOpen(false); if (onCloseUpgrade) onCloseUpgrade(); };
  const startCheckout = async (customerEmail) => {
    if (!orgId || paying) return;
    if (!window.Razorpay) { setStatusMsg("Razorpay checkout script failed to load."); return; }
    setPaying(true); setStatusMsg("");
    try {
      const order = await apiRequest("/ai/billing/create-order/", { method: "POST", headers: { "Content-Type": "application/json", "X-Organisation-ID": String(orgId) }, body: JSON.stringify({ email: customerEmail }) });
      const rzp = new window.Razorpay({ key: order.key_id, amount: order.amount, currency: order.currency || "INR", name: "Auron CFO Copilot", description: "AI Assistant Pro Plan (30 Days)", order_id: order.order_id, prefill: { email: customerEmail }, theme: { color: "#ff007f" }, handler: async function (response) { const verified = await apiRequest("/ai/billing/verify-payment/", { method: "POST", headers: { "Content-Type": "application/json", "X-Organisation-ID": String(orgId) }, body: JSON.stringify({ email: customerEmail, razorpay_order_id: response.razorpay_order_id, razorpay_payment_id: response.razorpay_payment_id, razorpay_signature: response.razorpay_signature }) }); if (verified && verified.status === "success") { setPopupOpen(false); if (onCloseUpgrade) onCloseUpgrade(); setStatusMsg("Pro plan activated!"); if (onUpgraded) await onUpgraded(); if (onRetry) await onRetry(); } } });
      rzp.open();
    } catch (err) { setStatusMsg(err && err.message ? err.message : "Unable to start Razorpay checkout."); } finally { setPaying(false); }
  };
  const planName = quota && quota.plan ? quota.plan : "free";
  return (<div className="fm-result" style={{ display: "flex", flexDirection: "column", gap: 8 }}><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}><span>Plan: <b>{planName}</b> | Usage: <b>{used} / {lim}</b> ({pct}%){quotaError ? " - " + quotaError : ""}{statusMsg ? " - " + statusMsg : ""}</span>{planName !== "pro" && (<button type="button" className="fm-button" disabled={paying} onClick={() => setPopupOpen(true)}>{paying ? "Opening Razorpay..." : "Upgrade to Pro"}</button>)}</div><div style={{ height: 6, borderRadius: 999, background: "#e2e8f0", overflow: "hidden" }}><div style={{ height: "100%", width: pct + "%", background: pct >= 90 ? "#ff007f" : "#7c3aed" }}></div></div><SecureCheckoutModal isOpen={popupOpen} defaultEmail={userEmail} paying={paying} onClose={closePopup} onConfirm={startCheckout} /></div>);
}