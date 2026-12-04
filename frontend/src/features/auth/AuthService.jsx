


const API_URL = (
  import.meta.env.VITE_API_URL ||
  `http://${typeof window !== "undefined" ? window.location.hostname : "localhost"}:8000/api`
).replace(/\/$/, "");


// const API_URL = (
//   import.meta.env.VITE_API_URL ||
//   "https://auron-cfo-backend.onrender.com/api"
// ).replace(/\/$/, "");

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


// Verify Login OTP API
export const verifyLoginOTP = async (challengeId, otp) => {
  return await apiRequest("/accounts/login/verify-otp/", {
    method: "POST",
    body: JSON.stringify({
      challenge_id: challengeId,
      otp: otp,
    }),
  });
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
