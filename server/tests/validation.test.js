import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeEmail,
  normalizeText,
  validateApplication,
  validateLogin,
  validateRegister,
  validDate
} from '../validation.js';
const sample = { company: 'Nova Lantern Labs (fictional)', role: 'Backend Intern', status: 'Applied', appliedDate: '2026-12-16' };

test('accept valid fields, trim and ignore extra fields', () => {
  const result = validateApplication({ ...sample, company: ` ${sample.company} `, _id: 'forged', createdAt: 'forged' });
  assert.deepEqual(result, { errors: {}, data: sample });
});
test('reject blank, missing, wrong-type and oversized fields', () => {
  for (const value of ['', '  ', undefined, 42, {}, 'a'.repeat(101)]) {
    const result = validateApplication({ ...sample, company: value, role: value });
    assert.ok(result.errors.company);
    assert.ok(result.errors.role);
  }
});
test('reject invalid status', () => {
  assert.ok(validateApplication({ ...sample, status: 'Unknown' }).errors.status);
});
test('validate real calendar dates including leap days', () => {
  for (const value of ['2026-02-30', '2026-02-29', '2026-13-01', '16/12/2026', null, '2026-12-1']) assert.equal(validDate(value), false);
  assert.equal(validDate('2024-02-29'), true);
  assert.equal(validDate(sample.appliedDate), true);
});
test('reject non-object payloads and missing fields', () => {
  for (const value of [null, [], 'hello', 1]) assert.ok(validateApplication(value).errors.body);
  assert.equal(Object.keys(validateApplication({}).errors).length, 4);
});
test('partial update accepts subset of valid fields and ignores extra fields', () => {
  const result = validateApplication({ role: ' Platform Intern ', status: 'Interview', _id: 'forged' }, { partial: true });
  assert.deepEqual(result, { errors: {}, data: { role: 'Platform Intern', status: 'Interview' } });
});
test('partial update rejects invalid fields, empty updates and non-objects', () => {
  assert.ok(validateApplication({}, { partial: true }).errors.body);
  assert.ok(validateApplication({ unknown: 'value' }, { partial: true }).errors.body);
  assert.ok(validateApplication(null, { partial: true }).errors.body);
  assert.ok(validateApplication({ company: '   ' }, { partial: true }).errors.company);
  assert.ok(validateApplication({ appliedDate: '2026-02-30' }, { partial: true }).errors.appliedDate);
  assert.ok(validateApplication({ status: 'Unknown' }, { partial: true }).errors.status);
});
test('status enforces strict exact-match enum and rejects non-strings, whitespace, and wrong case', () => {
  for (const value of [1, true, null, {}, [], '', ' Applied', 'Applied ', 'applied', 'APPLIED']) {
    const result = validateApplication({ ...sample, status: value });
    assert.equal(result.errors.status, 'Select a valid status.');
  }
});
test('appliedDate rejects non-string values, empty string, and timestamps with time components', () => {
  for (const value of [new Date('2026-12-16'), 1734307200000, true, {}, '', '2026-12-16T10:00:00Z']) {
    assert.equal(validDate(value), false);
    assert.equal(validateApplication({ ...sample, appliedDate: value }).errors.appliedDate, 'Enter a real date (YYYY-MM-DD).');
  }
});
test('company and role reject non-space whitespace only and trim mixed whitespace', () => {
  for (const ws of ['\t', '\n', '\r', '\t\n', '\u00A0', '\u2003']) {
    const result = validateApplication({ ...sample, company: ws, role: ws });
    assert.ok(result.errors.company);
    assert.ok(result.errors.role);
  }
  const ok = validateApplication({ ...sample, company: '\t Nova Lantern Labs (fictional) \n', role: '\r Backend Intern \t' });
  assert.deepEqual(ok, { errors: {}, data: sample });
});
test('JSON __proto__ and constructor keys are ignored without prototype pollution and inherited keys are ignored in partial mode', () => {
  const payload = JSON.parse(
    '{"company":"Nova Lantern Labs (fictional)","role":"Backend Intern","status":"Applied","appliedDate":"2026-12-16","__proto__":{"polluted":true},"constructor":{"polluted":true},"toString":"bad"}'
  );
  const result = validateApplication(payload);
  assert.deepEqual(result, { errors: {}, data: sample });
  assert.equal(Object.hasOwn(result.data, '__proto__'), false);
  assert.equal(Object.hasOwn(result.data, 'constructor'), false);
  assert.equal(Object.hasOwn(result.errors, '__proto__'), false);
  assert.equal(Object.hasOwn(result.errors, 'constructor'), false);
  assert.equal({}.polluted, undefined);

  const inheritedBody = Object.create({ company: 'Inherited Co', role: 'Inherited Role' });
  const partialResult = validateApplication(inheritedBody, { partial: true });
  assert.equal(partialResult.errors.body, 'Provide at least one field to update.');
});
test('normalizeText trims, collapses internal spaces, and lowercases', () => {
  assert.equal(normalizeText('  Nova   Lantern  Labs '), 'nova lantern labs');
  assert.equal(normalizeText('\tBackend\nIntern\r'), 'backend intern');
  assert.equal(normalizeText(null), '');
});
test('assessmentDueDate is optional on create, validated when set, and clearable on partial update', () => {
  assert.deepEqual(validateApplication({ ...sample, assessmentDueDate: '' }), { errors: {}, data: sample });
  assert.deepEqual(validateApplication({ ...sample, assessmentDueDate: null }), { errors: {}, data: sample });
  assert.deepEqual(
    validateApplication({ ...sample, assessmentDueDate: '2026-12-20' }),
    { errors: {}, data: { ...sample, assessmentDueDate: '2026-12-20' } }
  );
  assert.ok(validateApplication({ ...sample, assessmentDueDate: '2026-02-30' }).errors.assessmentDueDate);
  assert.ok(validateApplication({ ...sample, assessmentDueDate: '2026-12-20T09:00:00Z' }).errors.assessmentDueDate);

  assert.deepEqual(
    validateApplication({ assessmentDueDate: '' }, { partial: true }),
    { errors: {}, data: { assessmentDueDate: null } }
  );
  assert.deepEqual(
    validateApplication({ assessmentDueDate: null }, { partial: true }),
    { errors: {}, data: { assessmentDueDate: null } }
  );
  assert.ok(validateApplication({ assessmentDueDate: 'invalid' }, { partial: true }).errors.assessmentDueDate);
});
test('validateRegister normalizes email, enforces 8-72 byte password bounds, and rejects invalid fields', () => {
  const valid = validateRegister({
    name: '  Rangan Saha ',
    email: '  Rangan.Test@Example.COM ',
    password: 'StrongPassword123!'
  });
  assert.deepEqual(valid, {
    errors: {},
    data: { name: 'Rangan Saha', email: 'rangan.test@example.com', password: 'StrongPassword123!' }
  });

  // 72 ASCII bytes passes; 73 bytes or multi-byte UTF-8 > 72 bytes fails
  assert.equal(validateRegister({ name: 'A', email: 'a@b.co', password: 'a'.repeat(72) }).errors.password, undefined);
  assert.ok(validateRegister({ name: 'A', email: 'a@b.co', password: 'a'.repeat(73) }).errors.password);
  assert.ok(validateRegister({ name: 'A', email: 'a@b.co', password: '🔒'.repeat(19) }).errors.password); // 76 UTF-8 bytes
  assert.ok(validateRegister({ name: 'A', email: 'a@b.co', password: 'short7' }).errors.password);
  assert.ok(validateRegister({ name: '   ', email: 'bad-email', password: 'Password123' }).errors.name);
  assert.ok(validateRegister({ name: '   ', email: 'bad-email', password: 'Password123' }).errors.email);
  assert.ok(validateRegister(null).errors.body);
});
test('validateLogin normalizes email and rejects missing fields', () => {
  assert.equal(normalizeEmail(' User@Example.COM '), 'user@example.com');
  const ok = validateLogin({ email: ' User@Example.COM ', password: 'secret' });
  assert.deepEqual(ok, { errors: {}, data: { email: 'user@example.com', password: 'secret' } });
  assert.ok(validateLogin({ email: 'not-an-email', password: '' }).errors.email);
  assert.ok(validateLogin({ email: 'not-an-email', password: '' }).errors.password);
});
