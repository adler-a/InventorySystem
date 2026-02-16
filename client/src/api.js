const API_BASE = '/api';

function getToken() {
  return localStorage.getItem('token');
}

export async function api(url, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token && { Authorization: `Bearer ${token}` }),
    ...options.headers,
  };
  const res = await fetch(`${API_BASE}${url}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const status = res.status;
    const error = data?.error ?? (status === 401 ? 'Invalid username or password' : status === 500 ? 'Server error' : `Request failed (${status})`);
    throw { status, error, ...data };
  }
  return data;
}

export async function apiForm(url, formData, method = 'POST') {
  const token = getToken();
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${API_BASE}${url}`, { method, headers, body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw { status: res.status, ...data };
  return data;
}

export const auth = {
  login: (username, password) => api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) }),
  verifyMfa: (tempToken, code) => api('/auth/verify-mfa', { method: 'POST', body: JSON.stringify({ tempToken, code }) }),
  me: () => api('/auth/me'),
  mfaSetup: () => api('/auth/mfa/setup'),
  mfaEnable: (code) => api('/auth/mfa/enable', { method: 'POST', body: JSON.stringify({ code }) }),
  changePassword: (currentPassword, newPassword) =>
    api('/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) }),
};

export const users = {
  list: (params) => api('/users?' + new URLSearchParams(params).toString()),
  roles: () => api('/users/roles'),
  get: (id) => api(`/users/${id}`),
  create: (body) => api('/users', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => api(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (id) => api(`/users/${id}`, { method: 'DELETE' }),
};

export const branches = {
  list: (params) => api('/branches?' + new URLSearchParams(params).toString()),
  listShort: () => api('/branches/list'),
  get: (id) => api(`/branches/${id}`),
  create: (body) => api('/branches', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => api(`/branches/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (id) => api(`/branches/${id}`, { method: 'DELETE' }),
};

export const inventory = {
  list: (params) => api('/inventory?' + new URLSearchParams(params).toString()),
  dashboard: () => api('/inventory/dashboard'),
  get: (id) => api(`/inventory/${id}`),
  create: (body) => api('/inventory', { method: 'POST', body: JSON.stringify(body) }),
  update: (id, body) => api(`/inventory/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: (id) => api(`/inventory/${id}`, { method: 'DELETE' }),
  approve: (id, mfaCode) => api(`/inventory/${id}/approve`, { method: 'POST', body: JSON.stringify(mfaCode ? { mfaCode } : {}) }),
  reject: (id, reason, mfaCode) => api(`/inventory/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason, ...(mfaCode && { mfaCode }) }) }),
  addItem: (reportId, body) => api(`/inventory/${reportId}/items`, { method: 'POST', body: JSON.stringify(body) }),
  updateItem: (reportId, itemId, body) => api(`/inventory/${reportId}/items/${itemId}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteItem: (reportId, itemId) => api(`/inventory/${reportId}/items/${itemId}`, { method: 'DELETE' }),
  uploadAttachment: (reportId, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return apiForm(`/inventory/${reportId}/attachments`, fd);
  },
};

export const audit = {
  list: (params) => api('/audit?' + new URLSearchParams(params).toString()),
};

export const backup = {
  trigger: () => api('/backup/trigger', { method: 'POST' }),
  logs: () => api('/backup/logs'),
};

export const notifications = {
  list: (params) => api('/notifications?' + new URLSearchParams(params).toString()),
  markRead: (id) => api(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => api('/notifications/mark-all-read', { method: 'POST' }),
};

export const security = {
  dashboard: () => api('/security/dashboard'),
  alerts: (params) => api('/security/alerts?' + new URLSearchParams(params || {}).toString()),
  resolveAlert: (id) => api(`/security/alerts/${id}/resolve`, { method: 'PATCH' }),
  events: (params) => api('/security/events?' + new URLSearchParams(params || {}).toString()),
};
