import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app, { createApp } from '../app.js';
import { AUTH_COOKIE_NAME, CSRF_COOKIE_NAME } from '../middleware/auth.js';
import Application, { ensureApplicationIndexes } from '../models/Application.js';
import User from '../models/User.js';
import { migrateLegacyApplicationsToOwner } from '../scripts/migrate-legacy-owner.js';

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  process.env.JWT_SECRET = randomBytes(32).toString('hex');
}

// Separate randomly named database; never clear the normal application database.
const uri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = `interntrack_test_${randomUUID().replaceAll('-', '')}`;
const connect = () => mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
const sample = { company: 'Nova Lantern Labs (fictional)', role: 'Backend Intern', status: 'Applied', appliedDate: '2026-12-16' };

let server;
let origin;
let authBase;
let appsBase;

async function listen(targetApp = app) {
  server = await new Promise((resolve, reject) => {
    const s = targetApp.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });
  origin = `http://127.0.0.1:${server.address().port}`;
  authBase = `${origin}/api/auth`;
  appsBase = `${origin}/api/applications`;
}

async function close() {
  if (server) {
    await new Promise((resolve, reject) => server.close(err => (err ? reject(err) : resolve())));
    server = undefined;
  }
}

function createSessionClient(getBaseOrigin = () => origin) {
  const jar = new Map();

  function absorbCookies(res) {
    const setCookies = typeof res.headers.getSetCookie === 'function'
      ? res.headers.getSetCookie()
      : [];
    for (const raw of setCookies) {
      const pair = raw.split(';')[0];
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const name = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (!val || /Max-Age=0/i.test(raw)) {
        jar.delete(name);
      } else {
        jar.set(name, val);
      }
    }
  }

  async function call(path, options = {}, { includeCsrf = true } = {}) {
    const headers = new Headers(options.headers || {});
    if (jar.size > 0 && !headers.has('Cookie')) {
      headers.set('Cookie', Array.from(jar.entries()).map(([k, v]) => `${k}=${v}`).join('; '));
    }
    const method = (options.method || 'GET').toUpperCase();
    if (includeCsrf && ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) && jar.has(CSRF_COOKIE_NAME)) {
      headers.set('X-CSRF-Token', jar.get(CSRF_COOKIE_NAME));
    }
    const res = await fetch(`${getBaseOrigin()}${path}`, { ...options, headers });
    absorbCookies(res);
    return res;
  }

  return { jar, call };
}

test('real MongoDB auth and user-isolated API workflow', async t => {
  t.after(async () => {
    await close();
    try {
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      await mongoose.disconnect();
    }
  });

  await connect();
  await ensureApplicationIndexes();
  await listen();

  const userAClient = createSessionClient();
  const userBClient = createSessionClient();
  let userA;
  let userB;
  let created;

  await t.test('unauthenticated requests to protected endpoints return 401', async () => {
    const getApps = await fetch(appsBase);
    assert.equal(getApps.status, 401);

    const postApps = await fetch(appsBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sample)
    });
    assert.equal(postApps.status, 401);

    const me = await fetch(`${authBase}/me`);
    assert.equal(me.status, 401);
  });

  await t.test('registration validates input, hashes password, sets HttpOnly cookie, and rejects duplicate emails', async () => {
    const badReg = await userAClient.call('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: ' ', email: 'not-email', password: 'short' })
    });
    assert.equal(badReg.status, 400);
    const badBody = await badReg.json();
    assert.ok(badBody.errors.name);
    assert.ok(badBody.errors.email);
    assert.ok(badBody.errors.password);

    const regRes = await userAClient.call('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Candidate',
        email: '  Alice.Test@Example.COM ',
        password: 'StrongPassword123!'
      })
    });
    assert.equal(regRes.status, 201);
    const setCookies = regRes.headers.getSetCookie();
    const authCookieHeader = setCookies.find(c => c.startsWith(`${AUTH_COOKIE_NAME}=`));
    assert.ok(authCookieHeader);
    assert.match(authCookieHeader, /HttpOnly/i);
    assert.match(authCookieHeader, /SameSite=Lax/i);

    const regBody = await regRes.json();
    userA = regBody.user;
    assert.equal(userA.email, 'alice.test@example.com');
    assert.equal(regBody.user.passwordHash, undefined);
    assert.ok(regBody.csrfToken);

    const storedUser = await User.findById(userA._id).select('+passwordHash').lean();
    assert.ok(storedUser.passwordHash.startsWith('$2'));
    assert.notEqual(storedUser.passwordHash, 'StrongPassword123!');
    assert.equal(await bcrypt.compare('StrongPassword123!', storedUser.passwordHash), true);

    const dupEmailRes = await fetch(`${authBase}/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Another Alice',
        email: 'alice.test@example.com',
        password: 'AnotherPassword123!'
      })
    });
    assert.equal(dupEmailRes.status, 409);
  });

  await t.test('GET /api/auth/me restores session and rejects invalid or expired JWTs', async () => {
    const meRes = await userAClient.call('/api/auth/me');
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user._id, userA._id);
    assert.equal(meBody.user.passwordHash, undefined);

    const badJwtRes = await fetch(`${authBase}/me`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=invalid.token.value` }
    });
    assert.equal(badJwtRes.status, 401);

    const expiredToken = jwt.sign({ sub: userA._id }, process.env.JWT_SECRET, { expiresIn: -10 });
    const expiredRes = await fetch(`${authBase}/me`, {
      headers: { Cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` }
    });
    assert.equal(expiredRes.status, 401);
  });

  await t.test('logout enforces CSRF, clears cookies, and login handles valid and invalid credentials', async () => {
    const csrfBlockedLogout = await userAClient.call('/api/auth/logout', { method: 'POST' }, { includeCsrf: false });
    assert.equal(csrfBlockedLogout.status, 403);

    const logoutRes = await userAClient.call('/api/auth/logout', { method: 'POST' });
    assert.equal(logoutRes.status, 200);
    assert.equal(userAClient.jar.has(AUTH_COOKIE_NAME), false);

    const afterLogoutMe = await userAClient.call('/api/auth/me');
    assert.equal(afterLogoutMe.status, 401);

    const wrongPass = await userAClient.call('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice.test@example.com', password: 'WrongPassword!' })
    });
    assert.equal(wrongPass.status, 401);
    const wrongPassMsg = (await wrongPass.json()).message;

    const unknownUser = await userAClient.call('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.com', password: 'WrongPassword!' })
    });
    assert.equal(unknownUser.status, 401);
    assert.equal((await unknownUser.json()).message, wrongPassMsg);

    const loginRes = await userAClient.call('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'ALICE.TEST@EXAMPLE.COM', password: 'StrongPassword123!' })
    });
    assert.equal(loginRes.status, 200);
    assert.equal((await loginRes.json()).user._id, userA._id);
    const loginAuthCookie = loginRes.headers.getSetCookie().find(c => c.startsWith(`${AUTH_COOKIE_NAME}=`));
    assert.match(loginAuthCookie, /HttpOnly/i);
    assert.match(loginAuthCookie, /SameSite=Lax/i);
    assert.match(loginAuthCookie, /Path=\//i);
    assert.match(loginAuthCookie, /Max-Age=604800/i);

    // Verify Secure cookie attribute is enforced in production when COOKIE_SECURE is unset
    const prevEnv = process.env.NODE_ENV;
    const prevSecure = process.env.COOKIE_SECURE;
    process.env.NODE_ENV = 'production';
    delete process.env.COOKIE_SECURE;
    try {
      const prodLogin = await fetch(`${authBase}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice.test@example.com', password: 'StrongPassword123!' })
      });
      assert.equal(prodLogin.status, 200);
      const prodCookie = prodLogin.headers.getSetCookie().find(c => c.startsWith(`${AUTH_COOKIE_NAME}=`));
      assert.match(prodCookie, /;\s*Secure/i);
    } finally {
      process.env.NODE_ENV = prevEnv;
      if (prevSecure !== undefined) process.env.COOKIE_SECURE = prevSecure;
    }
  });

  await t.test('CSRF protection rejects missing and mismatched X-CSRF-Token on POST, PATCH, and DELETE', async () => {
    const noCsrfPost = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sample)
    }, { includeCsrf: false });
    assert.equal(noCsrfPost.status, 403);
    assert.match((await noCsrfPost.json()).message, /CSRF/i);

    const wrongCsrfPatch = await userAClient.call(`/api/applications/${new mongoose.Types.ObjectId().toString()}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': 'wrong-csrf-token' },
      body: JSON.stringify({ status: 'Interview' })
    }, { includeCsrf: false });
    assert.equal(wrongCsrfPatch.status, 403);

    const wrongCsrfDelete = await userAClient.call(`/api/applications/${new mongoose.Types.ObjectId().toString()}`, {
      method: 'DELETE',
      headers: { 'X-CSRF-Token': 'wrong-csrf-token' }
    }, { includeCsrf: false });
    assert.equal(wrongCsrfDelete.status, 403);
  });

  await t.test('auth endpoints enforce rate limiting with 429', async () => {
    const limitedApp = createApp({ authRateLimitMax: 2 });
    const limitedServer = await new Promise(resolve => {
      const s = limitedApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const limitedOrigin = `http://127.0.0.1:${limitedServer.address().port}`;
    try {
      for (let i = 0; i < 2; i += 1) {
        const res = await fetch(`${limitedOrigin}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'alice.test@example.com', password: 'WrongPassword!' })
        });
        assert.equal(res.status, 401);
      }
      const blocked = await fetch(`${limitedOrigin}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'alice.test@example.com', password: 'WrongPassword!' })
      });
      assert.equal(blocked.status, 429);
      assert.ok(blocked.headers.get('Retry-After'));
    } finally {
      await new Promise(resolve => limitedServer.close(resolve));
    }
  });

  await t.test('GET initially returns empty array for user A and POST persists with userId', async () => {
    const res0 = await userAClient.call('/api/applications');
    assert.equal(res0.status, 200);
    assert.deepEqual(await res0.json(), []);

    const res = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sample, _id: 'forged', userId: new mongoose.Types.ObjectId().toString() })
    });
    assert.equal(res.status, 201);
    created = await res.json();
    assert.ok(created._id);
    assert.notEqual(created._id, 'forged');
    assert.equal(created.userId, userA._id);
    assert.equal(created.assessmentDueDate, null);

    const stored = await Application.findById(created._id).lean();
    assert.equal(stored.userId.toString(), userA._id);
  });

  await t.test('invalid payloads, malformed JSON, oversized body (413), wrong content type, and unknown route', async () => {
    for (const payload of [
      { ...sample, company: ' ' },
      { ...sample, status: 'Invalid' },
      { ...sample, appliedDate: '2026-02-30' },
      { ...sample, assessmentDueDate: '2026-02-30' },
      {}
    ]) {
      const res = await userAClient.call('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      assert.equal(res.status, 400);
    }

    const broken = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{'
    });
    assert.equal(broken.status, 400);

    const oversized = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sample, company: 'x'.repeat(20000) })
    });
    assert.equal(oversized.status, 413);

    const wrongType = await userAClient.call('/api/applications', {
      method: 'POST',
      body: 'not json'
    });
    assert.equal(wrongType.status, 415);

    const unknown = await userAClient.call('/api/applications/unknown');
    assert.equal(unknown.status, 404);
  });

  await t.test('per-user duplicate detection, concurrent requests, and cross-user isolation', async () => {
    // Same user duplicate with different status on same date -> 409 (status is intentionally excluded from uniqueness)
    const dupA = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: '  nova   LANTERN labs (fictional) ',
        role: ' backend   intern ',
        status: 'Rejected',
        appliedDate: sample.appliedDate
      })
    });
    assert.equal(dupA.status, 409);

    // Same user, same company+role on a DIFFERENT appliedDate -> 201 allowed
    const diffDateRes = await userAClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...sample, appliedDate: '2026-12-10' })
    });
    assert.equal(diffDateRes.status, 201);
    const diffDateDoc = await diffDateRes.json();

    // Editing second record to collide with first record's appliedDate -> 409
    const conflictPatch = await userAClient.call(`/api/applications/${diffDateDoc._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appliedDate: sample.appliedDate })
    });
    assert.equal(conflictPatch.status, 409);

    // Editing own record's status (and unchanged fields) -> 200 allowed
    const selfStatusPatch = await userAClient.call(`/api/applications/${diffDateDoc._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: sample.company, role: sample.role, status: 'Interview' })
    });
    assert.equal(selfStatusPatch.status, 200);
    await userAClient.call(`/api/applications/${diffDateDoc._id}`, { method: 'DELETE' });

    // Concurrent duplicate POSTs for same user -> [201, 409]
    const [r1, r2] = await Promise.all([
      userAClient.call('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company: 'Kestrel Orbit (fictional)', role: 'Data Intern', status: 'Applied', appliedDate: '2026-12-14' })
      }),
      userAClient.call('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ company: 'kestrel orbit (fictional)', role: 'DATA INTERN', status: 'Applied', appliedDate: '2026-12-14' })
      })
    ]);
    assert.deepEqual([r1.status, r2.status].sort((a, b) => a - b), [201, 409]);
    const winner = r1.status === 201 ? await r1.json() : await r2.json();
    await userAClient.call(`/api/applications/${winner._id}`, { method: 'DELETE' });

    // Register User B -> must NOT see User A's records
    const regB = await userBClient.call('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Candidate',
        email: 'bob.test@example.com',
        password: 'BobPassword123!'
      })
    });
    assert.equal(regB.status, 201);
    userB = (await regB.json()).user;

    const listB = await userBClient.call('/api/applications');
    assert.equal(listB.status, 200);
    assert.deepEqual(await listB.json(), []);

    // User B CAN create identical company/role/date without colliding with User A
    const createB = await userBClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sample)
    });
    assert.equal(createB.status, 201);
    const createdB = await createB.json();
    assert.equal(createdB.userId, userB._id);

    // User B duplicating User B's own record -> 409
    const dupB = await userBClient.call('/api/applications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sample)
    });
    assert.equal(dupB.status, 409);

    // User B CANNOT edit or delete User A's record even knowing its _id
    const forbiddenPatch = await userBClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Rejected' })
    });
    assert.equal(forbiddenPatch.status, 404);

    const forbiddenDelete = await userBClient.call(`/api/applications/${created._id}`, {
      method: 'DELETE'
    });
    assert.equal(forbiddenDelete.status, 404);

    // Confirm User A's record is untouched
    const verifyA = await Application.findById(created._id).lean();
    assert.equal(verifyA.status, 'Applied');

    await userBClient.call(`/api/applications/${createdB._id}`, { method: 'DELETE' });
  });

  await t.test('legacy unowned records are preserved safely and explicit migration assigns without deleting duplicates', async () => {
    const legacyUnique = { company: 'Banyan Cloud Co (fictional)', role: 'QA Intern', status: 'Applied', appliedDate: '2026-12-01' };
    const legacyDup = { company: '  banyan cloud co (fictional) ', role: 'qa intern', status: 'Assessment', appliedDate: '2026-12-01' };
    await Application.collection.insertMany([legacyUnique, legacyDup]);

    const indexStats = await ensureApplicationIndexes();
    assert.equal(indexStats.legacyUnownedCount, 2);

    // Neither User A nor User B sees unowned legacy records
    assert.equal((await (await userAClient.call('/api/applications')).json()).length, 1);
    assert.equal((await (await userBClient.call('/api/applications')).json()).length, 0);

    // Explicit migration to User A assigns the first and skips the conflicting duplicate without deleting it
    const migration = await migrateLegacyApplicationsToOwner(userA.email, { apply: true });
    assert.equal(migration.totalUnowned, 2);
    assert.equal(migration.assignedCount, 1);
    assert.equal(migration.skippedConflicts.length, 1);

    const userAList = await (await userAClient.call('/api/applications')).json();
    assert.equal(userAList.length, 2);
    const remainingUnowned = await Application.countDocuments({ userId: { $exists: false } });
    assert.equal(remainingUnowned, 1);

    // Cleanup legacy test docs
    await Application.deleteMany({ appliedDate: '2026-12-01' });

    // Owned duplicate pair (simulated pre-unique-index): status edit succeeds (200) and backfill runs when partner removed
    const ownerObjId = new mongoose.Types.ObjectId(userA._id);
    await Application.collection.insertMany([
      { userId: ownerObjId, company: 'Cedars Tech (fictional)', role: 'ML Intern', status: 'Applied', appliedDate: '2026-12-02' },
      { userId: ownerObjId, company: '  cedars tech (fictional) ', role: 'ml intern', status: 'Assessment', appliedDate: '2026-12-02' }
    ]);
    const ownedMig = await ensureApplicationIndexes();
    assert.equal(ownedMig.duplicateConflicts.length, 1);
    const ownedPair = await Application.find({ appliedDate: '2026-12-02' }).sort({ _id: 1 }).lean();
    const unindexedOwned = ownedPair.find(d => !d.companyNormalized);
    const indexedOwned = ownedPair.find(d => d.companyNormalized);
    assert.ok(unindexedOwned && indexedOwned);

    const statusOnlyPatch = await userAClient.call(`/api/applications/${unindexedOwned._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Interview' })
    });
    assert.equal(statusOnlyPatch.status, 200);

    await userAClient.call(`/api/applications/${indexedOwned._id}`, { method: 'DELETE' });
    const backfillPatch = await userAClient.call(`/api/applications/${unindexedOwned._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Offer' })
    });
    assert.equal(backfillPatch.status, 200);
    assert.equal((await Application.findById(unindexedOwned._id).lean()).companyNormalized, 'cedars tech (fictional)');
    await Application.deleteMany({ appliedDate: '2026-12-02' });
  });

  await t.test('PATCH, DELETE, status filter, validation errors, and reconnect persistence work per user', async () => {
    const badPatch = await userAClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appliedDate: '2026-02-30' })
    });
    assert.equal(badPatch.status, 400);

    const emptyPatch = await userAClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: '{}'
    });
    assert.equal(emptyPatch.status, 400);

    const wrongPatchType = await userAClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      body: 'not json'
    });
    assert.equal(wrongPatchType.status, 415);

    const invalidPatchId = await userAClient.call('/api/applications/not-an-id', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Applied' })
    });
    assert.equal(invalidPatchId.status, 400);

    const missingPatchId = await userAClient.call(`/api/applications/${new mongoose.Types.ObjectId().toString()}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Applied' })
    });
    assert.equal(missingPatchId.status, 404);

    const invalidDeleteId = await userAClient.call('/api/applications/not-an-id', { method: 'DELETE' });
    assert.equal(invalidDeleteId.status, 400);

    const missingDeleteId = await userAClient.call(`/api/applications/${new mongoose.Types.ObjectId().toString()}`, { method: 'DELETE' });
    assert.equal(missingDeleteId.status, 404);

    const badFilter = await userAClient.call('/api/applications?status=Unknown');
    assert.equal(badFilter.status, 400);
    const patchRes = await userAClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'Platform Intern', status: 'Offer', assessmentDueDate: '2026-12-24' })
    });
    assert.equal(patchRes.status, 200);

    const clearRes = await userAClient.call(`/api/applications/${created._id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ assessmentDueDate: '' })
    });
    assert.equal(clearRes.status, 200);
    assert.equal((await clearRes.json()).assessmentDueDate, null);

    const filteredRes = await userAClient.call('/api/applications?status=Offer');
    assert.equal(filteredRes.status, 200);
    assert.equal((await filteredRes.json()).length, 1);

    await close();
    await mongoose.disconnect();
    await connect();
    await listen();

    const afterReconnect = await userAClient.call('/api/applications');
    assert.equal(afterReconnect.status, 200);
    const records = await afterReconnect.json();
    assert.equal(records.length, 1);
    assert.equal(records[0]._id, created._id);
    assert.equal(records[0].role, 'Platform Intern');
  });

  await t.test('database unavailability returns 503 safely without affecting normal DB', async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();

    const disconnectedGet = await userAClient.call('/api/applications');
    assert.equal(disconnectedGet.status, 503);
    assert.equal((await disconnectedGet.json()).message, 'Database unavailable. Try again.');

    await assert.rejects(
      () => mongoose.connect('mongodb://127.0.0.1:27099/unreachable_test', { serverSelectionTimeoutMS: 100 }),
      err => err.name === 'MongooseServerSelectionError'
    );
  });
});
