const APPLICATIONS_BASE = '/api/applications';
const AUTH_BASE = '/api/auth';
const CSRF_COOKIE_NAME = 'interntrack_csrf';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

let cachedCsrfToken = '';

function readCsrfCookie() {
  if (typeof document === 'undefined' || typeof document.cookie !== 'string') {
    return '';
  }
  for (const part of document.cookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key === CSRF_COOKIE_NAME) {
      const value = part.slice(idx + 1).trim();
      try {
        return decodeURIComponent(value);
      } catch {
        return value;
      }
    }
  }
  return '';
}

export function setClientCsrfToken(token) {
  cachedCsrfToken = typeof token === 'string' ? token : '';
}

async function requestUrl(url, options = {}) {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (MUTATING_METHODS.has(method)) {
    const csrfToken = readCsrfCookie() || cachedCsrfToken;
    if (csrfToken && !headers.has('X-CSRF-Token')) {
      headers.set('X-CSRF-Token', csrfToken);
    }
  }

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      credentials: options.credentials || 'same-origin'
    });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new Error('Cannot reach the API. Check that the backend is running.');
  }

  if (response.ok && (response.status === 204 || response.status === 205)) {
    return null;
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(body?.message || `Request failed (${response.status}). Check the backend.`);
    error.status = response.status;
    error.fields = body?.errors || {};
    throw error;
  }
  if (body === null) throw new Error('Unexpected API response.');
  if (typeof body.csrfToken === 'string') {
    cachedCsrfToken = body.csrfToken;
  }
  return body;
}

export async function getCurrentUser(options = {}) {
  try {
    const data = await requestUrl(
      `${AUTH_BASE}/me`,
      options?.signal ? { signal: options.signal } : undefined
    );
    return data?.user || null;
  } catch (err) {
    if (err?.status === 401) {
      cachedCsrfToken = '';
      return null;
    }
    throw err;
  }
}

export async function registerUser(data) {
  const res = await requestUrl(`${AUTH_BASE}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.user;
}

export async function loginUser(data) {
  const res = await requestUrl(`${AUTH_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data)
  });
  return res.user;
}

export async function logoutUser() {
  const res = await requestUrl(`${AUTH_BASE}/logout`, {
    method: 'POST'
  });
  cachedCsrfToken = '';
  return res;
}

export const listApplications = (status = '', options = {}) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return requestUrl(
    `${APPLICATIONS_BASE}${query}`,
    options?.signal ? { signal: options.signal } : undefined
  );
};

export const createApplication = data => requestUrl(APPLICATIONS_BASE, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});

export const updateApplication = (id, data) => requestUrl(`${APPLICATIONS_BASE}/${encodeURIComponent(id)}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});

export const deleteApplication = id => requestUrl(`${APPLICATIONS_BASE}/${encodeURIComponent(id)}`, {
  method: 'DELETE'
});
