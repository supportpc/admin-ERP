/**
 * REST client for the API routes in this Next.js app (src/app/api).
 * Same method names as mock.js, so pages don't care which one is used.
 */
// API routes live in this same Next.js app (src/app/api) → same origin
const BASE = (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '');

async function request(path, { method = 'GET', body, params, form } = {}) {
  const url = new URL(`${BASE}/api${path}`, window.location.origin);
  if (params) Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });

  const headers = { Accept: 'application/json' };
  const token = localStorage.getItem('nx_token');
  if (token) headers.Authorization = `Bearer ${token}`;

  let payload;
  if (form) payload = form;
  else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }

  let res;
  try { res = await fetch(url, { method, headers, body: payload }); }
  catch { throw new Error('Cannot reach the server. Is the app running?'); }

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') window.dispatchEvent(new Event('auth:logout'));
  if (!res.ok) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

const http = {
  /* auth */
  login: (email, password) => request('/auth/login', { method: 'POST', body: { email, password } }),
  me: () => request('/auth/me'),
  updateProfile: (data) => request('/auth/profile', { method: 'PUT', body: data }),
  changePassword: (data) => request('/auth/password', { method: 'PUT', body: data }),

  /* generic CRUD */
  list: (m, params) => request(`/m/${m}`, { params }),
  get: (m, id) => request(`/m/${m}/${id}`),
  create: (m, data) => request(`/m/${m}`, { method: 'POST', body: data }),
  update: (m, id, data) => request(`/m/${m}/${id}`, { method: 'PUT', body: data }),
  remove: (m, id) => request(`/m/${m}/${id}`, { method: 'DELETE' }),
  bulkDelete: (m, ids) => request(`/m/${m}/bulk-delete`, { method: 'POST', body: { ids } }),
  bulkStatus: (m, ids, status) => request(`/m/${m}/bulk-status`, { method: 'POST', body: { ids, status } }),
  options: (m) => request(`/m/${m}/options`),

  /* invoices */
  getInvoice: (id) => request(`/invoices/${id}`),
  saveInvoice: (data, id) => request(id ? `/invoices/${id}` : '/invoices', { method: id ? 'PUT' : 'POST', body: data }),
  nextInvoiceNo: async () => (await request('/invoices/next-number')).invoice_no,
  recordPayment: (id, data) => request(`/invoices/${id}/payments`, { method: 'POST', body: data }),
  emailInvoice: (id, data) => request(`/invoices/${id}/email`, { method: 'POST', body: data }),

  /* BI */
  dashboard: () => request('/dashboard'),
  reports: (params) => request('/reports', { params }),

  /* settings & uploads */
  getSettings: () => request('/settings'),
  saveSettings: (data) => request('/settings', { method: 'PUT', body: data }),
  upload: (file) => { const f = new FormData(); f.append('file', file); return request('/media/upload', { method: 'POST', form: f }); },

  /* mail */
  mailList: (params) => request('/mail', { params }),
  mailCounts: () => request('/mail/counts'),
  mailGet: (id) => request(`/mail/${id}`),
  mailSend: ({ files = [], ...data }) => {
    const f = new FormData();
    Object.entries(data).forEach(([k, v]) => v != null && f.append(k, v));
    files.forEach((file) => f.append('attachments', file));
    return request('/mail/send', { method: 'POST', form: f });
  },
  mailSaveDraft: (data) => request('/mail/draft', { method: 'POST', body: data }),
  mailUpdate: (id, patch) => request(`/mail/${id}`, { method: 'PATCH', body: patch }),
  mailBulk: (ids, action) => request('/mail/bulk', { method: 'POST', body: { ids, action } }),
  mailDelete: (id) => request(`/mail/${id}`, { method: 'DELETE' }),
  mailSync: () => request('/mail/sync', { method: 'POST', body: {} }),

  isMock: false,
};

export default http;
