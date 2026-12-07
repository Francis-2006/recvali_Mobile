// Fall back to the deployed backend if the Expo environment variable is not loaded.
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL || 'https://recvali.onrender.com'
).replace(/\/+$/, '');

export async function apiRequest(
  path,
  { method = 'GET', body, token, form = false, headers = {} } = {}
) {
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

  const data = await res.json().catch(() => ({}));


   // 401 means the token expired. Send the user to login
  if (res.status === 401) {
    router.replace('/auth/login');
  }
  
  if (!res.ok) {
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

// Auth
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

  const user = await apiRequest('/api/v1/auth/me', { token });
  return { token, user };
};


// Get the list of wards for the filter dropdown
// Expected response: [{ id, name }, ...]
export const getWards = (token) =>
  apiRequest('api/v1/wards', { token });

// Get bed records for one date (format YYYY-MM-DD)
// Expected response: [{ wardId, wardName, totalBeds, occupiedBeds, admissions }, ...]
export const getBedRecords = (token, date) =>
  apiRequest(`api/v1/bed-records?date=${date}`, { token });