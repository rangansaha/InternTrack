const endpoint = '/api/applications';

async function request(path = '', options) {
  let response;
  try {
    response = await fetch(`${endpoint}${path}`, options);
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
    error.fields = body?.errors || {};
    throw error;
  }
  if (body === null) throw new Error('Unexpected API response.');
  return body;
}

export const listApplications = (status = '', options = {}) => {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  return request(query, options?.signal ? { signal: options.signal } : undefined);
};

export const createApplication = data => request('', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});

export const updateApplication = (id, data) => request(`/${encodeURIComponent(id)}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(data)
});

export const deleteApplication = id => request(`/${encodeURIComponent(id)}`, {
  method: 'DELETE'
});
