import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createApplication,
  deleteApplication,
  listApplications,
  updateApplication
} from '../src/api.js';

function withMockFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = handler;
  return Promise.resolve().then(fn).finally(() => {
    globalThis.fetch = original;
  });
}

test('listApplications sends optional encoded status query parameter', async () => {
  const calls = [];
  await withMockFetch(async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }, async () => {
    assert.deepEqual(await listApplications(), []);
    assert.deepEqual(await listApplications('Interview'), []);
  });

  assert.equal(calls[0].url, '/api/applications');
  assert.equal(calls[1].url, '/api/applications?status=Interview');
});

test('createApplication, updateApplication and deleteApplication send expected methods and payloads', async () => {
  const calls = [];
  const sample = { company: 'Nova Lantern Labs (fictional)', role: 'Backend Intern', status: 'Applied', appliedDate: '2026-12-16' };
  await withMockFetch(async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({ _id: 'abc123', ...sample }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' }
    });
  }, async () => {
    await createApplication(sample);
    await updateApplication('abc123', { status: 'Offer' });
    await deleteApplication('abc123');
  });

  assert.equal(calls[0].url, '/api/applications');
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.equal(calls[0].options.body, JSON.stringify(sample));

  assert.equal(calls[1].url, '/api/applications/abc123');
  assert.equal(calls[1].options.method, 'PATCH');
  assert.equal(calls[1].options.body, JSON.stringify({ status: 'Offer' }));

  assert.equal(calls[2].url, '/api/applications/abc123');
  assert.equal(calls[2].options.method, 'DELETE');
});

test('api wrapper surfaces validation fields and friendly network error', async () => {
  await withMockFetch(async () => new Response(JSON.stringify({
    message: 'Invalid application.',
    errors: { company: 'Enter 1–100 characters.' }
  }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' }
  }), async () => {
    await assert.rejects(
      () => createApplication({}),
      err => err.message === 'Invalid application.' && err.fields.company === 'Enter 1–100 characters.'
    );
  });

  await withMockFetch(async () => {
    throw new TypeError('network down');
  }, async () => {
    await assert.rejects(
      () => listApplications(),
      err => err.message === 'Cannot reach the API. Check that the backend is running.'
    );
  });
});

test('api wrapper handles HTTP 204 empty body without weakening 200/!ok validation and forwards AbortSignal', async () => {
  await withMockFetch(async () => ({
    ok: true,
    status: 204,
    json: async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    }
  }), async () => {
    const res = await deleteApplication('abc123');
    assert.equal(res, null);
  });

  await withMockFetch(async () => ({
    ok: false,
    status: 502,
    json: async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    }
  }), async () => {
    await assert.rejects(
      () => deleteApplication('abc123'),
      err => err.message === 'Request failed (502). Check the backend.'
    );
  });

  await withMockFetch(async () => ({
    ok: true,
    status: 200,
    json: async () => {
      throw new SyntaxError('Unexpected end of JSON input');
    }
  }), async () => {
    await assert.rejects(
      () => listApplications(),
      err => err.message === 'Unexpected API response.'
    );
  });

  const controller = new AbortController();
  let seenSignal;
  await withMockFetch(async (_url, options) => {
    seenSignal = options?.signal;
    const abortErr = new Error('The operation was aborted.');
    abortErr.name = 'AbortError';
    throw abortErr;
  }, async () => {
    await assert.rejects(
      () => listApplications('Interview', { signal: controller.signal }),
      err => err.name === 'AbortError'
    );
    assert.equal(seenSignal, controller.signal);
  });
});
