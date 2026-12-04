import { useCallback, useEffect, useState } from "react";
import { apiRequest } from "../auth/AuthService";

const PLAN_RANK = {
  free: 0,
  starter: 1,
  growth: 2,
  business: 3,
  enterprise: 4,
};

export function useSubscription(orgId) {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(Boolean(orgId));
  const [error, setError] = useState("");

  const refreshSubscription = useCallback(async () => {
    if (!orgId) {
      setSubscription(null);
      setLoading(false);
      return null;
    }

    try {
      setLoading(true);
      setError("");
      const data = await apiRequest(
        `/organizations/subscription/?organization_id=${encodeURIComponent(orgId)}`,
        {
          headers: { "X-Organisation-ID": String(orgId) },
        }
      );
      setSubscription(data);
      return data;
    } catch (err) {
      setError(err?.message || "Unable to load subscription details.");
      return null;
    } finally {
      setLoading(false);
    }
  }, [orgId]);

  useEffect(() => {
    refreshSubscription();
  }, [refreshSubscription]);

  const hasFeature = useCallback(
    (featureKey) => {
      if (!subscription?.features) return true;
      return Boolean(subscription.features[featureKey]);
    },
    [subscription]
  );

  const isPlanAtLeast = useCallback(
    (requiredPlan) => {
      const currentRank = PLAN_RANK[subscription?.plan || "starter"] ?? 1;
      const targetRank = PLAN_RANK[requiredPlan] ?? 1;
      return currentRank >= targetRank;
    },
    [subscription]
  );

  return {
    subscription,
    loading,
    error,
    refreshSubscription,
    hasFeature,
    isPlanAtLeast,
  };
}
