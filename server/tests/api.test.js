import 'dotenv/config';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import app from '../app.js';
import Application, { ensureApplicationIndexes } from '../models/Application.js';

// Separate randomly named database; never clear the normal application database.
const uri = process.env.TEST_MONGODB_URI || process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017';
const dbName = `interntrack_test_${randomUUID().replaceAll('-', '')}`;
const connect = () => mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 5000 });
const sample = { company: 'Nova Lantern Labs (fictional)', role: 'Backend Intern', status: 'Applied', appliedDate: '2026-12-16' };

let server;
let base;

async function listen() {
  server = await new Promise((resolve, reject) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
    s.on('error', reject);
  });
  base = `http://127.0.0.1:${server.address().port}/api/applications`;
}

async function close() {
  if (server) {
    await new Promise((resolve, reject) => server.close(err => (err ? reject(err) : resolve())));
    server = undefined;
  }
}

const post = body => fetch(base, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});
const patch = (id, body) => fetch(`${base}/${id}`, {
  method: 'PATCH',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body)
});
const remove = id => fetch(`${base}/${id}`, { method: 'DELETE' });

test('real MongoDB API workflow', async t => {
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
  let created;

  await t.test('GET initially returns an empty array', async () => {
    const res = await fetch(base);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), []);
  });

  await t.test('POST returns 201 and persists valid data', async () => {
    const res = await post({ ...sample, _id: 'forged' });
    assert.equal(res.status, 201);
    created = await res.json();
    assert.ok(created._id);
    assert.notEqual(created._id, 'forged');
    assert.equal(created.assessmentDueDate, null);
    assert.equal(created.companyNormalized, undefined);
    assert.equal(created.roleNormalized, undefined);
    const stored = await Application.findById(created._id).lean();
    assert.equal(stored.company, sample.company);
    assert.equal(stored.role, sample.role);
    assert.equal(stored.status, sample.status);
    assert.equal(stored.appliedDate, sample.appliedDate);
  });

  await t.test('GET returns the created application', async () => {
    const res = await fetch(base);
    assert.equal(res.status, 200);
    const records = await res.json();
    assert.equal(records.length, 1);
    assert.equal(records[0]._id, created._id);
  });

  await t.test('invalid payloads return 400 without writes', async () => {
    for (const payload of [
      { ...sample, company: ' ' },
      { ...sample, status: 'Invalid' },
      { ...sample, appliedDate: '2026-02-30' },
      { ...sample, assessmentDueDate: '2026-02-30' },
      {}
    ]) {
      const res = await post(payload);
      assert.equal(res.status, 400);
      assert.ok((await res.json()).errors);
    }
    assert.equal(await Application.countDocuments(), 1);
  });

  await t.test('malformed JSON, oversized payload (413), wrong content type and unknown route', async () => {
    const broken = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{' });
    assert.equal(broken.status, 400);
    assert.equal((await broken.json()).message, 'Malformed JSON.');

    const oversized = await post({ ...sample, company: 'x'.repeat(20000) });
    assert.equal(oversized.status, 413);
    assert.equal((await oversized.json()).message, 'Request too large.');

    const wrongType = await fetch(base, { method: 'POST', body: 'not json' });
    assert.equal(wrongType.status, 415);

    const unknown = await fetch(`${base}/unknown`);
    assert.equal(unknown.status, 404);
  });

  await t.test('duplicate detection blocks normalized duplicates on POST and PATCH with 409', async () => {
    // Case, whitespace, and internal spacing variations on same appliedDate -> 409
    const dupRes = await post({
      company: '  nova   LANTERN labs (fictional) ',
      role: ' backend   intern ',
      status: 'Interview',
      appliedDate: sample.appliedDate
    });
    assert.equal(dupRes.status, 409);
    assert.match((await dupRes.json()).message, /already exists/i);

    // Different appliedDate for same company+role is allowed
    const differentDateRes = await post({
      ...sample,
      appliedDate: '2026-12-10'
    });
    assert.equal(differentDateRes.status, 201);
    const differentDateDoc = await differentDateRes.json();

    // Editing another record to collide with an existing record -> 409
    const conflictPatch = await patch(differentDateDoc._id, {
      appliedDate: sample.appliedDate
    });
    assert.equal(conflictPatch.status, 409);
    assert.match((await conflictPatch.json()).message, /already exists/i);

    // Editing own record with unchanged values -> 200 (not treated as self-duplicate)
    const unchangedPatch = await patch(differentDateDoc._id, {
      company: sample.company,
      role: sample.role,
      status: sample.status
    });
    assert.equal(unchangedPatch.status, 200);

    await remove(differentDateDoc._id);
  });

  await t.test('concurrent duplicate POST requests are guarded by MongoDB unique index', async () => {
    const payloadA = {
      company: 'Kestrel Orbit Works (fictional)',
      role: 'Data Intern',
      status: 'Applied',
      appliedDate: '2026-12-14'
    };
    const payloadB = {
      company: '  kestrel   orbit works (fictional) ',
      role: 'DATA INTERN',
      status: 'Applied',
      appliedDate: '2026-12-14'
    };

    const [resA, resB] = await Promise.all([post(payloadA), post(payloadB)]);
    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const winner = resA.status === 201 ? await resA.json() : await resB.json();
    await remove(winner._id);
  });

  await t.test('pre-existing legacy duplicates are preserved safely without deletion', async () => {
    const legacyA = { company: 'Banyan Cloud Co (fictional)', role: 'QA Intern', status: 'Applied', appliedDate: '2026-12-01' };
    const legacyB = { company: '  banyan cloud co (fictional) ', role: 'qa intern', status: 'Assessment', appliedDate: '2026-12-01' };
    const inserted = await Application.collection.insertMany([legacyA, legacyB]);
    assert.equal(inserted.insertedCount, 2);

    const migrationResult = await ensureApplicationIndexes();
    assert.equal(migrationResult.duplicateConflicts.length, 1);

    const remaining = await Application.find({ appliedDate: '2026-12-01' }).sort({ _id: 1 }).lean();
    assert.equal(remaining.length, 2);

    // Updating status/deadline on preserved legacy duplicates succeeds (200) without E11000.
    const unindexedRow = remaining.find(doc => !doc.companyNormalized) || remaining[1];
    const statusPatchRes = await patch(unindexedRow._id.toString(), { status: 'Interview' });
    assert.equal(statusPatchRes.status, 200);
    assert.equal((await statusPatchRes.json()).status, 'Interview');

    // Attempting to insert another duplicate is still blocked with 409
    const thirdRes = await post({ ...legacyA, status: 'Interview' });
    assert.equal(thirdRes.status, 409);

    // Deleting the indexed partner allows the remaining record to backfill its index on next edit.
    const indexedRow = remaining.find(doc => doc._id.toString() !== unindexedRow._id.toString());
    await remove(indexedRow._id.toString());
    const backfillPatchRes = await patch(unindexedRow._id.toString(), { status: 'Offer' });
    assert.equal(backfillPatchRes.status, 200);
    const backfilled = await Application.findById(unindexedRow._id).lean();
    assert.equal(backfilled.companyNormalized, 'banyan cloud co (fictional)');

    await Application.deleteMany({ appliedDate: '2026-12-01' });
  });

  await t.test('status filter returns matching records and rejects unknown statuses', async () => {
    const secondPayload = {
      company: 'Orbit Pebble Studio (fictional)',
      role: 'React Intern',
      status: 'Interview',
      appliedDate: '2026-12-15',
      assessmentDueDate: '2026-12-22'
    };
    const secondRes = await post(secondPayload);
    assert.equal(secondRes.status, 201);
    const second = await secondRes.json();
    assert.equal(second.assessmentDueDate, '2026-12-22');

    const filteredRes = await fetch(`${base}?status=Interview`);
    assert.equal(filteredRes.status, 200);
    const filtered = await filteredRes.json();
    assert.equal(filtered.length, 1);
    assert.equal(filtered[0]._id, second._id);

    const emptyFilterRes = await fetch(`${base}?status=Offer`);
    assert.equal(emptyFilterRes.status, 200);
    assert.deepEqual(await emptyFilterRes.json(), []);

    const badFilterRes = await fetch(`${base}?status=Unknown`);
    assert.equal(badFilterRes.status, 400);
    assert.ok((await badFilterRes.json()).errors?.status);
  });

  await t.test('PATCH updates valid fields including assessment deadline and clears it safely', async () => {
    const res = await patch(created._id, {
      role: ' Platform Intern ',
      status: 'Offer',
      assessmentDueDate: '2026-12-24',
      _id: 'forged'
    });
    assert.equal(res.status, 200);
    const updated = await res.json();
    assert.equal(updated._id, created._id);
    assert.equal(updated.role, 'Platform Intern');
    assert.equal(updated.status, 'Offer');
    assert.equal(updated.assessmentDueDate, '2026-12-24');

    const clearedRes = await patch(created._id, { assessmentDueDate: '' });
    assert.equal(clearedRes.status, 200);
    const cleared = await clearedRes.json();
    assert.equal(cleared.assessmentDueDate, null);

    const stored = await Application.findById(created._id).lean();
    assert.equal(stored.role, 'Platform Intern');
    assert.equal(stored.status, 'Offer');
    assert.equal(stored.assessmentDueDate, null);

    const badPayload = await patch(created._id, { appliedDate: '2026-02-30' });
    assert.equal(badPayload.status, 400);
    assert.ok((await badPayload.json()).errors?.appliedDate);

    const emptyPayload = await patch(created._id, {});
    assert.equal(emptyPayload.status, 400);

    const wrongType = await fetch(`${base}/${created._id}`, { method: 'PATCH', body: 'not json' });
    assert.equal(wrongType.status, 415);

    const invalidId = await patch('not-an-object-id', { status: 'Applied' });
    assert.equal(invalidId.status, 400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await patch(missingId, { status: 'Applied' });
    assert.equal(notFound.status, 404);
  });

  await t.test('DELETE removes existing record and handles invalid/missing IDs', async () => {
    const invalidId = await remove('not-an-object-id');
    assert.equal(invalidId.status, 400);

    const missingId = new mongoose.Types.ObjectId().toString();
    const notFound = await remove(missingId);
    assert.equal(notFound.status, 404);

    const all = await (await fetch(base)).json();
    const toDelete = all.find(item => item._id !== created._id);
    assert.ok(toDelete?._id);

    const delRes = await remove(toDelete._id);
    assert.equal(delRes.status, 200);
    assert.equal((await delRes.json())._id, toDelete._id);
    assert.equal(await Application.findById(toDelete._id), null);
  });

  await t.test('record survives HTTP listener restart and MongoDB reconnect', async () => {
    assert.ok(created?._id);
    await close();
    await mongoose.disconnect();
    await connect();
    await listen();
    const res = await fetch(base);
    assert.equal(res.status, 200);
    const records = await res.json();
    assert.equal(records.length, 1);
    assert.equal(records[0]._id, created._id);
    assert.equal(records[0].company, sample.company);
    assert.equal(records[0].role, 'Platform Intern');
    assert.equal(records[0].status, 'Offer');
  });

  await t.test('database unavailability returns 503 safely without affecting normal DB', async () => {
    // Drop isolated test DB before disconnecting so cleanup completes first.
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();

    const disconnectedGet = await fetch(base);
    assert.equal(disconnectedGet.status, 503);
    assert.equal((await disconnectedGet.json()).message, 'Database unavailable. Try again.');

    // Also verify unreachable MongoDB port produces MongooseServerSelectionError -> 503.
    await assert.rejects(
      () => mongoose.connect('mongodb://127.0.0.1:27099/unreachable_test', { serverSelectionTimeoutMS: 100 }),
      err => err.name === 'MongooseServerSelectionError'
    );
  });
});
