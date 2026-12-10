const API_URL = (
  import.meta.env.VITE_API_URL ||
  `http://${typeof window !== "undefined" ? window.location.hostname : "localhost"}:8000/api`
).replace(/\/$/, "");

// Get CSRF token from Django cookie
const getCSRFToken = () => {
  if (typeof document === "undefined") return null;

  const cookieValue = document.cookie
    .split("; ")
    .find((row) => row.startsWith("csrftoken="));

  return cookieValue ? cookieValue.split("=")[1] : null;
};

// Get selected organisation ID
const getOrganisationId = () => {
  if (typeof window === "undefined") return null;

  const organisationKeys = [
    "X-Organisation-ID",
    "org_id",
    "organisation_id",
    "organization_id",
    "selectedOrganisationId",
    "selected_organisation_id",
  ];

  for (const key of organisationKeys) {
    const value = localStorage.getItem(key);

    if (value) {
      return value;
    }
  }

  return null;
};

export const setOrganisationId = (orgId) => {
  if (typeof window === "undefined") return;
  if (!orgId) return;

  const normalized = String(orgId);
  localStorage.setItem("org_id", normalized);
  localStorage.setItem("X-Organisation-ID", normalized);
};

const extractOrgIdFromAuthResponse = (data) => {
  const topLevelOrg = Array.isArray(data?.organizations)
    ? data.organizations[0]
    : null;
  const nestedOrg = Array.isArray(data?.user?.organizations)
    ? data.user.organizations[0]
    : null;
  const firstOrg = topLevelOrg || nestedOrg;

  return (
    firstOrg?.organization_id ??
    firstOrg?.organization?.id ??
    firstOrg?.id ??
    data?.user?.organization_id ??
    data?.user?.organization?.id ??
    data?.organization_id ??
    data?.organization?.id ??
    null
  );
};

// Common API request function
export const apiRequest = async (endpoint, options = {}) => {
  const method = options.method || "GET";

  const isFormData =
    typeof FormData !== "undefined" &&
    options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

  // Attach organisation ID when available.
  const organisationId = getOrganisationId();

  if (organisationId && !headers["X-Organisation-ID"]) {
    headers["X-Organisation-ID"] = String(organisationId);
  }

  if (isFormData) {
    delete headers["Content-Type"];
  }

  // Add CSRF token for modifying requests.
  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    const csrfToken = getCSRFToken();

    if (csrfToken) {
      headers["X-CSRFToken"] = csrfToken;
    }
  }

  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  const rawText = await response.text();

  let data = {};

  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch (_) {
    const match = rawText.match(/<title>([^<]+)<\/title>/i);

    throw new Error(
      `HTTP ${response.status}: ${match ? match[1].trim() : rawText.slice(0, 140)
      }`
    );
  }

  if (!response.ok) {
    const detail =
      typeof data.detail === "string"
        ? data.detail
        : data.detail?.detail || data.detail?.error;
    const error = new Error(
      data.message ||
      detail ||
      (typeof data.error === "string" ? data.error : JSON.stringify(data)) ||
      "API request failed"
    );
    error.status = response.status;
    error.responseData = data;
    throw error;
  }

  return data;
};

// Public API request function.
// Does not attach an old organisation ID.
export const publicApiRequest = async (endpoint, options = {}) => {
  const method = options.method || "GET";

  const headers = {
    "Content-Type": "application/json",
    ...options.headers,
  };

  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    const csrfToken = getCSRFToken();

    if (csrfToken) {
      headers["X-CSRFToken"] = csrfToken;
    }
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  const rawText = await response.text();

  let data = {};

  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch (_) {
    throw new Error(`HTTP ${response.status}: Invalid server response`);
  }

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.detail ||
      data.error ||
      JSON.stringify(data) ||
      "API request failed"
    );
  }

  return data;
};

// Login API
export const loginUser = async (email, password) => {
  return await apiRequest("/accounts/login/", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
};

export const requestPasswordResetOTP = (email) => publicApiRequest("/accounts/password-reset/request-otp/", {
  method: "POST",
  body: JSON.stringify({ email }),
});

export const verifyPasswordResetOTP = (challengeId, otp) => publicApiRequest("/accounts/password-reset/verify-otp/", {
  method: "POST",
  body: JSON.stringify({ challenge_id: challengeId, otp }),
});

export const completePasswordReset = (challengeId, password, confirmPassword) => publicApiRequest("/accounts/password-reset/complete/", {
  method: "POST",
  body: JSON.stringify({ challenge_id: challengeId, password, confirm_password: confirmPassword }),
});

// Verify Login OTP API
export const verifyLoginOTP = async (challengeId, otp) => {
  const data = await apiRequest("/accounts/login/verify-otp/", {
    method: "POST",
    body: JSON.stringify({
      challenge_id: challengeId,
      otp: otp,
    }),
  });

  const orgId = extractOrgIdFromAuthResponse(data);
  if (orgId) {
    setOrganisationId(orgId);
  }

  const normalizedUser = data.user || {
    user_id: data.user_id,
    email: data.email,
    full_name: data.full_name,
    is_superuser: Boolean(data.is_superuser),
    organizations: Array.isArray(data.organizations) ? data.organizations : [],
  };

  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(normalizedUser));
  }

  return {
    ...data,
    user: normalizedUser,
  };
};

// Fetch current authenticated user profile
export const getCurrentUserProfile = async () => {
  const profile = await apiRequest("/accounts/profile/", {
    method: "GET",
  });

  const orgId = extractOrgIdFromAuthResponse(profile);
  if (orgId) {
    setOrganisationId(orgId);
  }

  if (typeof window !== "undefined") {
    localStorage.setItem("user", JSON.stringify(profile));
  }

  return profile;
};

// Public Organization Registration API
export const registerUser = async (userData) => {
  return await publicApiRequest("/organizations/register/", {
    method: "POST",
    body: JSON.stringify(userData),
  });
};

// Resend Login OTP API
export const resendLoginOTP = async (challengeId) => {
  return await apiRequest("/accounts/login/resend-otp/", {
    method: "POST",
    body: JSON.stringify({
      challenge_id: challengeId,
    }),
  });
};

// Create public Razorpay order
export const createPublicOrder = async (email, plan) => {
  return await publicApiRequest("/ai/billing/public/create-order/", {
    method: "POST",
    body: JSON.stringify({
      email,
      plan,
    }),
  });
};

// Verify public Razorpay payment
export const verifyPublicPayment = async (paymentData) => {
  return await publicApiRequest("/ai/billing/public/verify-payment/", {
    method: "POST",
    body: JSON.stringify(paymentData),
  });
};
