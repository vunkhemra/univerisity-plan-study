/**
 * Tiny fetch wrapper around the University Hub PHP REST API.
 *
 * - Always sends the session cookie (`credentials: 'include'`).
 * - Adds the `X-CSRF-Token` header on every state-changing request; the token
 *   is handed out by /api/auth/me and /api/auth/login and kept in memory below.
 * - Unwraps the `{ success, data }` envelope and throws an ApiError with the
 *   parsed `errors` field map so forms can show per-field messages.
 */

let csrfToken = null;

export function setCsrfToken(token) {
  csrfToken = token || null;
}

export function getCsrfToken() {
  return csrfToken;
}

export class ApiError extends Error {
  constructor(message, status, errors = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors || {};
  }
}

const API_BASE = '/api';

function buildUrl(path, query) {
  let url = API_BASE + path;
  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '') {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    if (qs) url += '?' + qs;
  }
  return url;
}

async function request(method, path, { body, query, isForm = false } = {}) {
  const headers = { Accept: 'application/json' };
  const options = { method, credentials: 'include', headers };

  if (method !== 'GET' && method !== 'HEAD' && csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }

  if (body !== undefined && body !== null) {
    if (isForm) {
      options.body = body;
    } else {
      headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(buildUrl(path, query), options);
  } catch {
    throw new ApiError('មិនអាចភ្ជាប់ទៅកាន់ University Hub API បានទេ។ តើម៉ាស៊ីនបម្រើ PHP កំពុងដំណើរការនៅលើច្រក 8001 ឬទេ?', 0);
  }

  let payload = null;
  const text = await response.text();
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    payload = null;
  }

  if (!response.ok || !payload || payload.success === false) {
    const message =
      (payload && payload.message) ||
      `សំណើបានបរាជ័យជាមួយកូដស្ថានភាព ${response.status}។`;
    throw new ApiError(message, response.status, payload && payload.errors);
  }

  return payload.data;
}

export const api = {
  get: (path, query) => request('GET', path, { query }),
  post: (path, body = {}) => request('POST', path, { body }),
  put: (path, body = {}) => request('PUT', path, { body }),
  patch: (path, body = {}) => request('PATCH', path, { body }),
  delete: (path) => request('DELETE', path),
  upload: (path, formData) => request('POST', path, { body: formData, isForm: true }),
};

export function attachmentDownloadUrl(id, inline = false) {
  return `${API_BASE}/attachments/${id}/download${inline ? '?inline=1' : ''}`;
}