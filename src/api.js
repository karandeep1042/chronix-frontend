const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000';

export async function apiRequest(path, { method = 'GET', body, ...options } = {}) {
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      credentials: 'include',
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...options.headers,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...options,
    });
  } catch {
    throw new Error('Could not reach the Chronix server. Check that the backend is running and try again.');
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error(response.ok ? 'The server returned an unreadable response.' : `Request failed (${response.status}).`);
  }
  if (!response.ok || payload.success === false) {
    const error = new Error(payload.message || `Request failed (${response.status}).`);
    error.status = response.status;
    throw error;
  }
  return payload;
}

export const authApi = {
  login: (values) => apiRequest('/api/auth/login', { method: 'POST', body: values }),
  register: (values) => apiRequest('/api/auth/register', { method: 'POST', body: values }),
  logout: () => apiRequest('/api/auth/logout', { method: 'POST' }),
  me: () => apiRequest('/api/auth/me'),
  updateProfile: (values) => apiRequest('/api/auth/profile', { method: 'PATCH', body: values }),
  changePassword: (values) => apiRequest('/api/auth/password', { method: 'PATCH', body: values }),
};

export const jobsApi = {
  list: () => apiRequest('/jobs'),
  dashboard: (range) => apiRequest(`/jobs/dashboard?range=${encodeURIComponent(range)}`),
  create: (values) => apiRequest('/jobs/create-job', { method: 'POST', body: values }),
  update: (id, values) => apiRequest(`/jobs/${encodeURIComponent(id)}`, { method: 'PATCH', body: values }),
  cancel: (id) => apiRequest(`/jobs/${encodeURIComponent(id)}/cancel`, { method: 'PATCH' }),
  retry: (id) => apiRequest(`/jobs/${encodeURIComponent(id)}/retry`, { method: 'POST' }),
  remove: (id) => apiRequest(`/jobs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};
