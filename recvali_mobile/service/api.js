// service/api.js
// Shared helper for every API call.
// The base URL comes ONLY from the EXPO_PUBLIC_API_URL value in .env.
// There is no fallback, so the app stops with an error if it is missing.

// Read the value. Expo fills this in from .env when the app starts
const RAW_API_URL = process.env.EXPO_PUBLIC_API_URL;

// Stop immediately with a clear message if the value is missing or empty
if (!RAW_API_URL || !RAW_API_URL.trim()) {
  throw new Error(
    'EXPO_PUBLIC_API_URL is missing. Set it in .env, then run: npx expo start -c'
  );
}

// Remove trailing slashes so the paths below join cleanly
export const API_URL = RAW_API_URL.trim().replace(/\/+$/, '');

/**
 * Send a request to the API.
 * Options:
 *  - method:  GET, POST, PATCH...
 *  - body:    object to send
 *  - token:   Bearer token for protected routes
 *  - form:    true to send form-encoded data (used by login)
 *  - headers: extra headers
 */
export async function apiRequest(
  path,
  { method = 'GET', body, token, form = false, headers = {} } = {}
) {
  // Form-encoded for login, JSON for everything else
  const requestBody = body
    ? form
      ? Object.entries(body)
          .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
          .join('&')
      : JSON.stringify(body)
    : undefined;

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...(form
        ? { 'Content-Type': 'application/x-www-form-urlencoded' }
        : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: requestBody,
  });

  // Read the response as JSON. Empty or non-JSON responses become {}
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    // FastAPI errors use "detail": a string, or a list of { msg } items
    const message =
      typeof data.detail === 'string'
        ? data.detail
        : Array.isArray(data.detail)
          ? data.detail.map((item) => item.msg).filter(Boolean).join(', ')
          : data.message;

    throw new Error(message || `Request failed (${res.status})`);
  }

  return data;
}

// ---- Auth ----

/**
 * Log in with form data (the backend reads "username" as the email).
 * Returns { token, user }.
 */
export const login = async (email, password) => {
  const tokenData = await apiRequest('/api/v1/auth/login', {
    method: 'POST',
    form: true,
    body: { username: email, password },
  });

  const token = tokenData.access_token;
  if (!token) {
    throw new Error('Login response did not include an access token.');
  }

  // Load the logged-in user's details using the new token
  const user = await apiRequest('/api/v1/auth/me', { token });
  return { token, user };
};

// ---- Shared lists ----

/** Wards for the dropdowns. */
export const getWards = (token) => apiRequest('/api/v1/wards', { token });

/** Bed records for one date (YYYY-MM-DD). */
export const getBedRecords = (token, date) =>
  apiRequest(`/api/v1/bed-records?date=${date}`, { token });