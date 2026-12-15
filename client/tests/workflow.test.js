import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import esbuild from 'esbuild';
import { Window } from 'happy-dom';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const clientRoot = path.resolve(import.meta.dirname, '..');
const compiledAppPath = path.join(import.meta.dirname, '.tmp-app.mjs');

let domWindow;
let React;
let createRoot;
let App;

function installDom() {
  domWindow = new Window({ url: 'http://127.0.0.1:5173/' });
  for (const key of [
    'window',
    'document',
    'HTMLElement',
    'HTMLInputElement',
    'HTMLSelectElement',
    'HTMLDialogElement',
    'Event',
    'CustomEvent',
    'Node'
  ]) {
    if (domWindow[key] !== undefined) {
      Object.defineProperty(globalThis, key, {
        value: domWindow[key],
        configurable: true,
        writable: true
      });
    }
  }

  const dialogProto = domWindow.HTMLDialogElement?.prototype;
  if (dialogProto) {
    if (typeof dialogProto.showModal !== 'function') {
      dialogProto.showModal = function showModal() {
        this.setAttribute('open', '');
      };
    }
    if (typeof dialogProto.close !== 'function') {
      dialogProto.close = function close() {
        this.removeAttribute('open');
        this.dispatchEvent(new domWindow.Event('close'));
      };
    } else {
      const origClose = dialogProto.close;
      dialogProto.close = function close(...args) {
        origClose.apply(this, args);
        this.dispatchEvent(new domWindow.Event('close'));
      };
    }
  }
}

async function flush() {
  await new Promise(resolve => setTimeout(resolve, 0));
}

function setControlValue(el, value) {
  const proto = el.tagName === 'SELECT'
    ? domWindow.HTMLSelectElement.prototype
    : domWindow.HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new domWindow.Event('input', { bubbles: true }));
  el.dispatchEvent(new domWindow.Event('change', { bubbles: true }));
}

import { getLocalTodayDate } from '../src/reminders.js';

function normalize(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
}

function createFakeApi(initialRows = [], { initialUser = { _id: 'user-a', name: 'Alice', email: 'alice@example.com' } } = {}) {
  let nextId = 1;
  let rows = initialRows.map(r => ({ assessmentDueDate: null, ...r }));
  let currentUser = initialUser;
  const requests = [];

  const fetchMock = async (url, options = {}) => {
    const method = options.method || 'GET';
    requests.push({ url, method, body: options.body ? JSON.parse(options.body) : null });
    const parsed = new URL(url, 'http://127.0.0.1:5173');

    if (parsed.pathname === '/api/auth/me' && method === 'GET') {
      if (!currentUser) {
        return new Response(JSON.stringify({ message: 'Authentication required.' }), { status: 401 });
      }
      return new Response(JSON.stringify({ user: currentUser, csrfToken: 'csrf-token-a' }), { status: 200 });
    }

    if (parsed.pathname === '/api/auth/logout' && method === 'POST') {
      currentUser = null;
      return new Response(JSON.stringify({ message: 'Logged out.' }), { status: 200 });
    }

    if (parsed.pathname === '/api/applications' && method === 'GET') {
      const status = parsed.searchParams.get('status');
      const filtered = status ? rows.filter(r => r.status === status) : rows;
      return new Response(JSON.stringify(filtered), { status: 200 });
    }

    if (parsed.pathname === '/api/applications' && method === 'POST') {
      const body = JSON.parse(options.body);
      if (!body.company || !body.company.trim()) {
        return new Response(JSON.stringify({
          message: 'Invalid application.',
          errors: { company: 'Enter 1–100 characters.' }
        }), { status: 400 });
      }
      const cNorm = normalize(body.company);
      const rNorm = normalize(body.role);
      if (rows.some(r => normalize(r.company) === cNorm && normalize(r.role) === rNorm && r.appliedDate === body.appliedDate)) {
        return new Response(JSON.stringify({
          message: 'An application for this company, role, and application date already exists.'
        }), { status: 409 });
      }
      const created = {
        _id: `app-${nextId++}`,
        company: body.company.trim(),
        role: body.role.trim(),
        status: body.status,
        appliedDate: body.appliedDate,
        assessmentDueDate: body.assessmentDueDate || null
      };
      rows = [created, ...rows];
      return new Response(JSON.stringify(created), { status: 201 });
    }

    if (parsed.pathname.startsWith('/api/applications/') && method === 'PATCH') {
      const id = decodeURIComponent(parsed.pathname.split('/').pop());
      const body = JSON.parse(options.body);
      const idx = rows.findIndex(r => r._id === id);
      if (idx === -1) {
        return new Response(JSON.stringify({ message: 'Application not found.' }), { status: 404 });
      }
      if (!body.company || !body.company.trim()) {
        return new Response(JSON.stringify({
          message: 'Invalid application.',
          errors: { company: 'Enter 1–100 characters.' }
        }), { status: 400 });
      }
      const cNorm = normalize(body.company);
      const rNorm = normalize(body.role);
      if (rows.some(r => r._id !== id && normalize(r.company) === cNorm && normalize(r.role) === rNorm && r.appliedDate === body.appliedDate)) {
        return new Response(JSON.stringify({
          message: 'An application for this company, role, and application date already exists.'
        }), { status: 409 });
      }
      rows[idx] = {
        ...rows[idx],
        company: body.company.trim(),
        role: body.role.trim(),
        status: body.status,
        appliedDate: body.appliedDate,
        assessmentDueDate: body.assessmentDueDate || null
      };
      return new Response(JSON.stringify(rows[idx]), { status: 200 });
    }

    if (parsed.pathname.startsWith('/api/applications/') && method === 'DELETE') {
      const id = decodeURIComponent(parsed.pathname.split('/').pop());
      const exists = rows.some(r => r._id === id);
      if (!exists) {
        return new Response(JSON.stringify({ message: 'Application not found.' }), { status: 404 });
      }
      rows = rows.filter(r => r._id !== id);
      return new Response(JSON.stringify({ message: 'Application deleted.', _id: id }), { status: 200 });
    }

    return new Response(JSON.stringify({ message: 'Route not found.' }), { status: 404 });
  };

  return { fetchMock, requests, getRows: () => rows };
}

before(async () => {
  installDom();
  await esbuild.build({
    entryPoints: [path.join(clientRoot, 'src', 'App.jsx')],
    bundle: true,
    format: 'esm',
    platform: 'node',
    external: ['react', 'react-dom', 'react-dom/client'],
    outfile: compiledAppPath
  });

  React = (await import('react')).default;
  ({ createRoot } = await import('react-dom/client'));
  ({ default: App } = await import(pathToFileURL(compiledAppPath).href));
});

after(async () => {
  await fs.rm(compiledAppPath, { force: true });
  await domWindow?.close();
});

test('frontend workflow: create, validate error, filter by status, edit, and delete with confirmation', async () => {
  const { fetchMock, requests, getRows } = createFakeApi();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchMock;

  const container = document.createElement('div');
  document.body.appendChild(container);
  let root;

  try {
    await React.act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
      await flush();
    });

    assert.match(container.textContent, /No applications yet/);
    const exportBtnInitial = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Export CSV');
    assert.equal(exportBtnInitial.disabled, true);
    assert.match(container.querySelector('.dashboard-panel').textContent, /0\.0%/);

    // 1. Server validation error retains entered values and renders field error
    await React.act(async () => {
      setControlValue(container.querySelector('#company'), '   ');
      setControlValue(container.querySelector('#role'), 'Backend Intern');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Invalid application\./);
    assert.equal(container.querySelector('#company-error').textContent, 'Enter 1–100 characters.');
    assert.equal(container.querySelector('#role').value, 'Backend Intern');

    // 2. Create two fictional applications (one with today's assessment deadline)
    const todayYmd = getLocalTodayDate();
    await React.act(async () => {
      setControlValue(container.querySelector('#company'), 'Nova Lantern Labs (fictional)');
      setControlValue(container.querySelector('#role'), 'Backend Intern');
      setControlValue(container.querySelector('#status'), 'Applied');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      setControlValue(container.querySelector('#assessmentDueDate'), todayYmd);
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Application saved\./);
    assert.match(container.textContent, /In-app assessment reminders/);
    assert.match(container.textContent, /Due today/);
    assert.equal(container.querySelector('#company').value, '');

    // Duplicate create shows 409 error and keeps entered form data
    await React.act(async () => {
      setControlValue(container.querySelector('#company'), '  nova lantern labs (fictional) ');
      setControlValue(container.querySelector('#role'), 'BACKEND INTERN');
      setControlValue(container.querySelector('#status'), 'Applied');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /already exists/i);
    assert.equal(container.querySelector('#company').value, '  nova lantern labs (fictional) ');

    await React.act(async () => {
      setControlValue(container.querySelector('#company'), 'Orbit Pebble Studio (fictional)');
      setControlValue(container.querySelector('#role'), 'React Intern');
      setControlValue(container.querySelector('#status'), 'Interview');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-15');
      setControlValue(container.querySelector('#assessmentDueDate'), '');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.equal(container.querySelectorAll('tbody tr').length, 2);

    // 3. Filter by status via API query; Dashboard must keep reflecting ALL applications
    await React.act(async () => {
      setControlValue(container.querySelector('#status-filter'), 'Interview');
      await flush();
    });
    assert.equal(container.querySelectorAll('tbody tr').length, 1);
    assert.match(container.querySelector('tbody').textContent, /Orbit Pebble Studio \(fictional\)/);
    const dashboardTextWhileFiltered = container.querySelector('.dashboard-panel').textContent;
    assert.match(dashboardTextWhileFiltered, /across all 2 saved applications/);
    assert.match(dashboardTextWhileFiltered, /Total2/);

    // Verify Export CSV exports ALL 2 applications even while table filter is active
    const origCreateObjectURL = globalThis.URL.createObjectURL;
    const origRevokeObjectURL = globalThis.URL.revokeObjectURL;
    let exportedBlob = null;
    globalThis.URL.createObjectURL = blob => {
      exportedBlob = blob;
      return 'blob:test-csv';
    };
    globalThis.URL.revokeObjectURL = () => {};
    try {
      await React.act(async () => {
        const exportBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Export CSV');
        assert.equal(exportBtn.disabled, false);
        exportBtn.click();
        await flush();
      });
      assert.ok(exportedBlob);
      const exportedText = await exportedBlob.text();
      assert.match(exportedText, /Nova Lantern Labs \(fictional\)/);
      assert.match(exportedText, /Orbit Pebble Studio \(fictional\)/);
      assert.equal(exportedText.includes('app-1'), false);
    } finally {
      globalThis.URL.createObjectURL = origCreateObjectURL;
      globalThis.URL.revokeObjectURL = origRevokeObjectURL;
    }

    await React.act(async () => {
      setControlValue(container.querySelector('#status-filter'), 'Offer');
      await flush();
    });
    assert.match(container.textContent, /No applications with status "Offer"/);

    await React.act(async () => {
      const showAllBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Show all statuses');
      showAllBtn.click();
      await flush();
    });
    assert.equal(container.querySelectorAll('tbody tr').length, 2);

    // 4. Edit existing application: test Cancel edit first, then save via PATCH
    await React.act(async () => {
      const editBtn = container.querySelector('button[aria-label="Edit Nova Lantern Labs (fictional) (Backend Intern)"]');
      editBtn.click();
    });
    assert.equal(container.querySelector('#form-title').textContent, 'Edit application');
    assert.equal(container.querySelector('#company').value, 'Nova Lantern Labs (fictional)');

    await React.act(async () => {
      const cancelEditBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Cancel edit');
      cancelEditBtn.click();
    });
    assert.equal(container.querySelector('#form-title').textContent, 'New application');
    assert.equal(container.querySelector('#company').value, '');

    await React.act(async () => {
      const editBtn = container.querySelector('button[aria-label="Edit Nova Lantern Labs (fictional) (Backend Intern)"]');
      editBtn.click();
    });
    await React.act(async () => {
      setControlValue(container.querySelector('#role'), 'Platform Intern');
      setControlValue(container.querySelector('#status'), 'Offer');
      const clearDeadlineBtn = container.querySelector('button[aria-label="Clear assessment deadline"]');
      assert.ok(clearDeadlineBtn);
      clearDeadlineBtn.click();
    });
    await React.act(async () => {
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Application updated\./);
    assert.equal(container.querySelector('#form-title').textContent, 'New application');
    assert.match(container.querySelector('tbody').textContent, /Platform Intern/);
    assert.equal(container.querySelector('.reminders-panel'), null);
    assert.ok(requests.some(r => r.method === 'PATCH' && r.body.status === 'Offer' && r.body.assessmentDueDate === null));

    // 5. Delete with confirmation: Cancel keeps row, Confirm delete removes row
    await React.act(async () => {
      const delBtn = container.querySelector('button[aria-label="Delete Orbit Pebble Studio (fictional) (React Intern)"]');
      delBtn.click();
    });
    const dialog = container.querySelector('dialog');
    assert.equal(dialog.hasAttribute('open'), true);
    assert.match(dialog.textContent, /Orbit Pebble Studio \(fictional\)/);

    await React.act(async () => {
      const cancelBtn = Array.from(dialog.querySelectorAll('button')).find(b => b.textContent === 'Cancel');
      cancelBtn.click();
      await flush();
    });
    assert.equal(dialog.hasAttribute('open'), false);
    assert.equal(getRows().length, 2);

    await React.act(async () => {
      const delBtn = container.querySelector('button[aria-label="Delete Orbit Pebble Studio (fictional) (React Intern)"]');
      delBtn.click();
    });
    await React.act(async () => {
      const confirmBtn = Array.from(dialog.querySelectorAll('button')).find(b => b.textContent === 'Confirm delete');
      confirmBtn.click();
      await flush();
    });
    assert.equal(dialog.hasAttribute('open'), false);
    assert.match(container.textContent, /Application deleted\./);
    assert.equal(getRows().length, 1);
    assert.equal(container.querySelectorAll('tbody tr').length, 1);
  } finally {
    await React.act(async () => {
      root?.unmount();
    });
    container.remove();
    globalThis.fetch = originalFetch;
  }
});

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('mutation success followed by refresh failure distinguishes outcome, marks dashboard stale, and retries refresh only', async () => {
  const rows = [
    {
      _id: 'app-existing',
      company: 'Existing Co (fictional)',
      role: 'QA Intern',
      status: 'Applied',
      appliedDate: '2026-12-10',
      assessmentDueDate: null
    }
  ];
  let failNextGet = false;
  let postCount = 0;
  let patchCount = 0;
  let deleteCount = 0;
  let getCount = 0;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url, 'http://127.0.0.1:5173');
    const method = options.method || 'GET';
    if (parsed.pathname === '/api/auth/me' && method === 'GET') {
      return new Response(JSON.stringify({
        user: { _id: 'user-a', name: 'Alice', email: 'alice@example.com' },
        csrfToken: 'csrf-token'
      }), { status: 200 });
    }
    if (method === 'GET') {
      getCount += 1;
      if (failNextGet) {
        throw new TypeError('network down');
      }
      return new Response(JSON.stringify(rows), { status: 200 });
    }
    if (method === 'POST') {
      postCount += 1;
      const body = JSON.parse(options.body);
      const created = { _id: 'app-new', ...body };
      rows.unshift(created);
      return new Response(JSON.stringify(created), { status: 201 });
    }
    if (method === 'PATCH') {
      patchCount += 1;
      const body = JSON.parse(options.body);
      rows[0] = { ...rows[0], ...body };
      return new Response(JSON.stringify(rows[0]), { status: 200 });
    }
    if (method === 'DELETE') {
      deleteCount += 1;
      const id = decodeURIComponent(new URL(url, 'http://127.0.0.1:5173').pathname.split('/').pop());
      const idx = rows.findIndex(r => r._id === id);
      if (idx !== -1) rows.splice(idx, 1);
      return new Response(JSON.stringify({ message: 'Application deleted.', _id: id }), { status: 200 });
    }
    return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
  };

  const container = document.createElement('div');
  document.body.appendChild(container);
  let root;

  try {
    await React.act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
      await flush();
    });
    assert.equal(container.querySelectorAll('tbody tr').length, 1);

    // 1. Create succeeds, reload fails
    failNextGet = true;
    await React.act(async () => {
      setControlValue(container.querySelector('#company'), 'Amber Leaf Studio (fictional)');
      setControlValue(container.querySelector('#role'), 'Backend Intern');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.equal(postCount, 1);
    assert.equal(container.textContent.includes('Application saved.'), false);
    assert.match(container.textContent, /Application saved, but refreshing the list failed/);
    assert.match(container.querySelector('.dashboard-panel').textContent, /Stale data/);
    assert.match(container.querySelector('.dashboard-panel').textContent, /Cached snapshot \(1 saved\)/);

    // Retry refresh recovers without repeating POST
    failNextGet = false;
    const getsBeforeRetry = getCount;
    await React.act(async () => {
      const retryBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Retry refresh');
      retryBtn.click();
      await flush();
    });
    assert.equal(postCount, 1);
    assert.equal(getCount, getsBeforeRetry + 1);
    assert.equal(container.querySelectorAll('tbody tr').length, 2);
    assert.equal(container.querySelector('.stale-pill'), null);

    // 2. Edit succeeds, reload fails
    await React.act(async () => {
      container.querySelector('button[aria-label="Edit Amber Leaf Studio (fictional) (Backend Intern)"]').click();
    });
    failNextGet = true;
    await React.act(async () => {
      setControlValue(container.querySelector('#status'), 'Interview');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.equal(patchCount, 1);
    assert.equal(container.textContent.includes('Application updated.'), false);
    assert.match(container.textContent, /Application updated, but refreshing the list failed/);

    failNextGet = false;
    await React.act(async () => {
      const retryBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Retry refresh');
      retryBtn.click();
      await flush();
    });
    assert.equal(patchCount, 1);
    assert.match(container.querySelector('tbody').textContent, /Interview/);

    // 3. Delete succeeds, reload fails
    await React.act(async () => {
      container.querySelector('button[aria-label="Delete Amber Leaf Studio (fictional) (Backend Intern)"]').click();
    });
    failNextGet = true;
    await React.act(async () => {
      const dialog = container.querySelector('dialog');
      Array.from(dialog.querySelectorAll('button')).find(b => b.textContent === 'Confirm delete').click();
      await flush();
    });
    assert.equal(deleteCount, 1);
    assert.equal(container.querySelector('dialog').hasAttribute('open'), false);
    assert.equal(container.textContent.includes('Application deleted.'), false);
    assert.match(container.textContent, /Application deleted, but refreshing the list failed/);

    failNextGet = false;
    await React.act(async () => {
      const retryBtn = Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Retry refresh');
      retryBtn.click();
      await flush();
    });
    assert.equal(deleteCount, 1);
    assert.equal(container.querySelectorAll('tbody tr').length, 1);
  } finally {
    await React.act(async () => {
      root?.unmount();
    });
    container.remove();
    globalThis.fetch = originalFetch;
  }
});

test('overlapping load requests ignore stale results and keep loading true until newest request settles', async () => {
  const allRows = [
    { _id: '1', company: 'All Co (fictional)', role: 'Intern', status: 'Applied', appliedDate: '2026-12-16', assessmentDueDate: null }
  ];
  const offerRows = [
    { _id: '2', company: 'Offer Co (fictional)', role: 'Intern', status: 'Offer', appliedDate: '2026-12-15', assessmentDueDate: null }
  ];

  const deferredQueue = [];
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url, options = {}) => {
    const parsed = new URL(url, 'http://127.0.0.1:5173');
    if (parsed.pathname === '/api/auth/me') {
      return Promise.resolve(new Response(JSON.stringify({
        user: { _id: 'user-a', name: 'Alice', email: 'alice@example.com' },
        csrfToken: 'csrf-token'
      }), { status: 200 }));
    }
    const status = parsed.searchParams.get('status') || '';
    const d = createDeferred();
    deferredQueue.push({ status, signal: options.signal, ...d });
    return d.promise;
  };

  const container = document.createElement('div');
  document.body.appendChild(container);
  let root;

  try {
    // Initial auth restore + load ('')
    await React.act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
      await flush();
    });
    assert.equal(deferredQueue.length, 1);
    await React.act(async () => {
      deferredQueue[0].resolve(new Response(JSON.stringify(allRows), { status: 200 }));
      await flush();
    });
    assert.match(container.querySelector('tbody').textContent, /All Co/);

    // Case A: Change filter to 'Offer' (starts 2 fetches: '' and 'Offer'), then quickly switch back to ''
    await React.act(async () => {
      setControlValue(container.querySelector('#status-filter'), 'Offer');
    });
    const offerBatch = deferredQueue.slice(1, 3);
    assert.equal(offerBatch.length, 2);

    await React.act(async () => {
      setControlValue(container.querySelector('#status-filter'), '');
    });
    const newestAllReq = deferredQueue[3];
    assert.equal(newestAllReq.status, '');
    assert.equal(offerBatch[0].signal.aborted, true);
    assert.equal(offerBatch[1].signal.aborted, true);

    // Resolve older Offer requests first while newest '' is still pending: loading must stay true!
    await React.act(async () => {
      offerBatch[0].resolve(new Response(JSON.stringify(offerRows), { status: 200 }));
      offerBatch[1].resolve(new Response(JSON.stringify(offerRows), { status: 200 }));
      await flush();
    });
    assert.match(container.textContent, /Loading applications…/);

    // Now resolve newest '' request -> shows All Co and finishes loading
    await React.act(async () => {
      newestAllReq.resolve(new Response(JSON.stringify(allRows), { status: 200 }));
      await flush();
    });
    assert.equal(container.textContent.includes('Loading applications…'), false);
    assert.match(container.querySelector('tbody').textContent, /All Co/);

    // Case B: Trigger Refresh (''), then switch to 'Offer', and resolve newer 'Offer' BEFORE older Refresh
    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Refresh').click();
    });
    const staleRefresh = deferredQueue[4];

    await React.act(async () => {
      setControlValue(container.querySelector('#status-filter'), 'Offer');
    });
    const newestOfferAll = deferredQueue[5];
    const newestOfferFiltered = deferredQueue[6];

    await React.act(async () => {
      newestOfferAll.resolve(new Response(JSON.stringify([...allRows, ...offerRows]), { status: 200 }));
      newestOfferFiltered.resolve(new Response(JSON.stringify(offerRows), { status: 200 }));
      await flush();
    });
    assert.match(container.querySelector('tbody').textContent, /Offer Co/);

    // Older refresh resolves last -> must NOT overwrite Offer Co!
    await React.act(async () => {
      staleRefresh.resolve(new Response(JSON.stringify(allRows), { status: 200 }));
      await flush();
    });
    assert.equal(container.querySelector('#status-filter').value, 'Offer');
    assert.equal(container.querySelectorAll('tbody tr').length, 1);
    assert.match(container.querySelector('tbody').textContent, /Offer Co/);
  } finally {
    await React.act(async () => {
      root?.unmount();
    });
    container.remove();
    globalThis.fetch = originalFetch;
  }
});

test('auth UI: registration/login validation, password toggle, logout state cleanup, and user isolation', async () => {
  const users = new Map();
  const appsByUser = new Map();
  let activeUser = null;
  let pendingAliceDeferred = null;
  let blockNextAliceFetch = false;

  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (url, options = {}) => {
    const parsed = new URL(url, 'http://127.0.0.1:5173');
    const method = options.method || 'GET';

    if (parsed.pathname === '/api/auth/me') {
      if (!activeUser) {
        return new Response(JSON.stringify({ message: 'Authentication required.' }), { status: 401 });
      }
      return new Response(JSON.stringify({ user: activeUser, csrfToken: 'csrf-1' }), { status: 200 });
    }

    if (parsed.pathname === '/api/auth/register' && method === 'POST') {
      const body = JSON.parse(options.body);
      const email = body.email.trim().toLowerCase();
      if (users.has(email)) {
        return new Response(JSON.stringify({ message: 'An account with this email already exists.' }), { status: 409 });
      }
      const user = { _id: `user-${users.size + 1}`, name: body.name.trim(), email, password: body.password };
      users.set(email, user);
      appsByUser.set(user._id, []);
      activeUser = { _id: user._id, name: user.name, email: user.email };
      return new Response(JSON.stringify({ user: activeUser, csrfToken: 'csrf-reg' }), { status: 201 });
    }

    if (parsed.pathname === '/api/auth/login' && method === 'POST') {
      const body = JSON.parse(options.body);
      const email = body.email.trim().toLowerCase();
      const found = users.get(email);
      if (!found || found.password !== body.password) {
        return new Response(JSON.stringify({ message: 'Invalid email or password.' }), { status: 401 });
      }
      activeUser = { _id: found._id, name: found.name, email: found.email };
      return new Response(JSON.stringify({ user: activeUser, csrfToken: 'csrf-login' }), { status: 200 });
    }

    if (parsed.pathname === '/api/auth/logout' && method === 'POST') {
      activeUser = null;
      return new Response(JSON.stringify({ message: 'Logged out.' }), { status: 200 });
    }

    if (parsed.pathname === '/api/applications' && method === 'GET') {
      if (!activeUser) {
        return new Response(JSON.stringify({ message: 'Authentication required.' }), { status: 401 });
      }
      if (blockNextAliceFetch && activeUser._id === 'user-1') {
        blockNextAliceFetch = false;
        pendingAliceDeferred = createDeferred();
        return pendingAliceDeferred.promise;
      }
      return new Response(JSON.stringify(appsByUser.get(activeUser._id) || []), { status: 200 });
    }

    if (parsed.pathname === '/api/applications' && method === 'POST') {
      const body = JSON.parse(options.body);
      const list = appsByUser.get(activeUser._id) || [];
      const created = { _id: `app-${activeUser._id}-${list.length + 1}`, ...body, assessmentDueDate: body.assessmentDueDate || null };
      appsByUser.set(activeUser._id, [created, ...list]);
      return new Response(JSON.stringify(created), { status: 201 });
    }

    return new Response(JSON.stringify({ message: 'Not found' }), { status: 404 });
  };

  const container = document.createElement('div');
  document.body.appendChild(container);
  let root;

  try {
    // 1. Starts unauthenticated -> shows login form
    await React.act(async () => {
      root = createRoot(container);
      root.render(React.createElement(App));
      await flush();
    });
    assert.match(container.textContent, /Sign in to InternTrack/);

    // 2. Toggle password visibility button works
    const pwInput = container.querySelector('#auth-password');
    const toggleBtn = container.querySelector('button[aria-label="Show password"]');
    assert.equal(pwInput.type, 'password');
    assert.equal(toggleBtn.getAttribute('aria-pressed'), 'false');
    await React.act(async () => {
      toggleBtn.click();
    });
    assert.equal(container.querySelector('#auth-password').type, 'text');
    assert.equal(container.querySelector('button[aria-label="Hide password"]').getAttribute('aria-pressed'), 'true');

    // 3. Switch to Create account & check client validation (short password)
    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Create account').click();
    });
    await React.act(async () => {
      setControlValue(container.querySelector('#auth-name'), 'Alice');
      setControlValue(container.querySelector('#auth-email'), 'alice@example.com');
      setControlValue(container.querySelector('#auth-password'), 'short');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /at least 8 characters/);

    // 4. Register Alice & add an application
    await React.act(async () => {
      setControlValue(container.querySelector('#auth-password'), 'AlicePass123!');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Signed in as Alice/);

    await React.act(async () => {
      setControlValue(container.querySelector('#company'), 'Alice Secret Co (fictional)');
      setControlValue(container.querySelector('#role'), 'Backend Intern');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.querySelector('.dashboard-panel').textContent, /Total1/);
    assert.match(container.querySelector('tbody').textContent, /Alice Secret Co/);

    // 5. Start a slow Refresh for Alice, then Logout before it finishes, and register/login Bob
    blockNextAliceFetch = true;
    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Refresh').click();
    });
    assert.ok(pendingAliceDeferred);

    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Logout').click();
      await flush();
    });
    // Cached application & dashboard state must be cleared immediately on logout
    assert.match(container.textContent, /Sign in to InternTrack/);
    assert.equal(container.textContent.includes('Alice Secret Co'), false);
    assert.equal(container.querySelector('.dashboard-panel'), null);

    // Register Bob
    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Create account').click();
    });
    await React.act(async () => {
      setControlValue(container.querySelector('#auth-name'), 'Bob');
      setControlValue(container.querySelector('#auth-email'), 'bob@example.com');
      setControlValue(container.querySelector('#auth-password'), 'BobPass123!');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Signed in as Bob/);
    assert.match(container.textContent, /No applications yet/);

    // Now resolve Alice's stale pending fetch -> must NOT leak into Bob's workspace!
    await React.act(async () => {
      pendingAliceDeferred.resolve(new Response(JSON.stringify(appsByUser.get('user-1')), { status: 200 }));
      await flush();
    });
    assert.equal(container.textContent.includes('Alice Secret Co'), false);
    assert.match(container.querySelector('.dashboard-panel').textContent, /Total0/);

    // Add Bob's own application and verify CSV exports ONLY Bob's data
    await React.act(async () => {
      setControlValue(container.querySelector('#company'), 'Bob Solo Studio (fictional)');
      setControlValue(container.querySelector('#role'), 'Frontend Intern');
      setControlValue(container.querySelector('#appliedDate'), '2026-12-16');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });

    const origCreateObjectURL = globalThis.URL.createObjectURL;
    const origRevokeObjectURL = globalThis.URL.revokeObjectURL;
    let exportedBlob = null;
    globalThis.URL.createObjectURL = blob => { exportedBlob = blob; return 'blob:bob'; };
    globalThis.URL.revokeObjectURL = () => {};
    try {
      await React.act(async () => {
        Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Export CSV').click();
        await flush();
      });
      const csvText = await exportedBlob.text();
      assert.match(csvText, /Bob Solo Studio/);
      assert.equal(csvText.includes('Alice Secret Co'), false);
    } finally {
      globalThis.URL.createObjectURL = origCreateObjectURL;
      globalThis.URL.revokeObjectURL = origRevokeObjectURL;
    }

    // Logout Bob and verify invalid login error, then valid login restores Alice's session
    await React.act(async () => {
      Array.from(container.querySelectorAll('button')).find(b => b.textContent === 'Logout').click();
      await flush();
    });
    await React.act(async () => {
      setControlValue(container.querySelector('#auth-email'), 'alice@example.com');
      setControlValue(container.querySelector('#auth-password'), 'WrongPass!');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Invalid email or password\./);

    await React.act(async () => {
      setControlValue(container.querySelector('#auth-password'), 'AlicePass123!');
      container.querySelector('form').dispatchEvent(new domWindow.Event('submit', { bubbles: true, cancelable: true }));
      await flush();
    });
    assert.match(container.textContent, /Signed in as Alice/);
    assert.match(container.querySelector('tbody').textContent, /Alice Secret Co/);
  } finally {
    await React.act(async () => {
      root?.unmount();
    });
    container.remove();
    globalThis.fetch = originalFetch;
  }
});
