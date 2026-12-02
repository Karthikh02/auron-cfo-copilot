import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../auth/AuthService";

export function useQuota(orgId) {
  const [quota, setQuota] = useState(null);
  const [upgradeRequired, setUpgradeRequired] = useState(false);
  const [quotaError, setQuotaError] = useState("");

  const applyQuotaData = useCallback((data) => {
    setQuota(data);

    if (
      data &&
      (data.plan === "pro" || data.questions_used < data.question_limit)
    ) {
      setUpgradeRequired(false);
      setQuotaError("");
    }
  }, []);

  const refreshQuota = useCallback(async () => {
    if (!orgId) return null;

    try {
      const data = await apiRequest("/ai/quota/", {
        headers: { "X-Organisation-ID": String(orgId) },
      });
      applyQuotaData(data);
      return data;
    } catch (error) {
      setQuota(null);
      setQuotaError(error.message || "Unable to load AI usage.");
      return null;
    }
  }, [orgId, applyQuotaData]);

  useEffect(() => {
    if (!orgId) return undefined;

    let active = true;

    apiRequest("/ai/quota/", {
      headers: { "X-Organisation-ID": String(orgId) },
    })
      .then((data) => {
        if (active) applyQuotaData(data);
      })
      .catch((error) => {
        if (!active) return;
        setQuota(null);
        setQuotaError(error.message || "Unable to load AI usage.");
      });

    return () => {
      active = false;
    };
  }, [orgId, applyQuotaData]);

  return {
    quota,
    quotaLoading: Boolean(orgId) && !quota && !quotaError,
    upgradeRequired,
    setUpgradeRequired,
    quotaError: orgId ? quotaError : "Organization context is missing.",
    setQuotaError,
    refreshQuota,
  };
}
