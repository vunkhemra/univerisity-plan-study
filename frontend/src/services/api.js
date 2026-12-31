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

let sessionRefresher = null;

/**
 * AuthContext registers a handler here so a request that hits an expired
 * session (401) or a stale CSRF token (403) can re-check /api/auth/me and be
 * replayed once with a fresh token instead of surfacing an error.
 */
export function setSessionRefresher(handler) {
  sessionRefresher = typeof handler === 'function' ? handler : null;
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

async function request(method, path, { body, query, isForm = false } = {}, canRetry = true) {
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
    // The session can vanish while a tab stays open (long inactivity, reseed,
    // redeploy). Re-check /api/auth/me — the remember cookie signs the browser
    // back in — and replay the request once with the fresh CSRF token.
    const sessionLost = canRetry && sessionRefresher && !path.startsWith('/auth/')
      && (response.status === 401 || response.status === 403);
    if (sessionLost && (await sessionRefresher())) {
      return request(method, path, { body, query, isForm }, false);
    }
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