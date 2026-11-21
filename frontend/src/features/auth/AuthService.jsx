
const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:8000/api").replace(/\/$/, "");

// Get CSRF token from Django cookie
const getCSRFToken = () => {
  const cookieValue = document.cookie
    .split("; ")
    .find((row) => row.startsWith("csrftoken="));

  return cookieValue ? cookieValue.split("=")[1] : null;
};

// Common API request function
export const apiRequest = async (endpoint, options = {}) => {
  const method = options.method || "GET";

  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { "Content-Type": "application/json" }),
    ...options.headers,
  };

  // Let the browser set the multipart boundary for FormData
  if (isFormData) {
    delete headers["Content-Type"];
  }

  // Add CSRF token for modifying requests
  if (!["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())) {
    const csrfToken = getCSRFToken();

    if (csrfToken) {
      headers["X-CSRFToken"] = csrfToken;
    }
  }

  // Build API URL
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${API_URL}${endpoint}`;

  const response = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  // Handle response
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message ||
      data.detail ||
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

// Registration API
export const registerUser = async (userData) => {
  return await apiRequest("/organizations/register/", {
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