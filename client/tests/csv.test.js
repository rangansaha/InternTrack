import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApplicationsCsv,
  buildCsvFilename,
  escapeCsvCell,
  sanitizeCsvCell
} from '../src/csv.js';

test('sanitizeCsvCell neutralizes spreadsheet formula injection without corrupting normal text', () => {
  for (const payload of ['=SUM(A1:A2)', '+1+1', '-cmd|calc', '@SUM(1,2)', '\t=1', '\r=1', ' =1+1']) {
    const sanitized = sanitizeCsvCell(payload);
    assert.ok(sanitized.startsWith("'"), `Expected leading apostrophe for ${JSON.stringify(payload)}`);
  }

  assert.equal(sanitizeCsvCell('Nova Lantern Labs'), 'Nova Lantern Labs');
  assert.equal(sanitizeCsvCell('2026-12-16'), '2026-12-16');
  assert.equal(sanitizeCsvCell('careers@nova.example'), 'careers@nova.example');
  assert.equal(sanitizeCsvCell(null), '');
});

test('escapeCsvCell escapes commas, quotes, and newlines per RFC 4180', () => {
  assert.equal(escapeCsvCell('Nova, Lantern Labs'), '"Nova, Lantern Labs"');
  assert.equal(escapeCsvCell('Say "Hello"'), '"Say ""Hello"""');
  assert.equal(escapeCsvCell('Line 1\nLine 2'), '"Line 1\nLine 2"');
  assert.equal(escapeCsvCell('=1+1,2'), `"'=1+1,2"`);
});

test('buildApplicationsCsv adds UTF-8 BOM, omits internal fields, and preserves all rows', () => {
  const apps = [
    {
      _id: 'secret-mongo-id',
      companyNormalized: 'nova, lantern "labs"',
      roleNormalized: 'backend intern',
      company: 'Nova, Lantern "Labs"',
      role: 'Backend\nIntern',
      status: 'Assessment',
      appliedDate: '2026-12-16',
      assessmentDueDate: '2026-12-20'
    },
    {
      _id: 'secret-id-2',
      company: '=HYPERLINK("http://evil.example","Click")',
      role: 'React Intern',
      status: 'Applied',
      appliedDate: '2026-12-15',
      assessmentDueDate: null
    }
  ];

  const csv = buildApplicationsCsv(apps);
  assert.equal(csv.startsWith('\uFEFF'), true);
  assert.equal(csv.includes('secret-mongo-id'), false);
  assert.equal(csv.includes('companyNormalized'), false);
  assert.equal(csv.includes('roleNormalized'), false);

  const withoutBom = csv.slice(1);
  assert.ok(withoutBom.startsWith('Company,Role,Status,Application Date,Assessment Deadline\r\n'));
  assert.ok(withoutBom.includes('"Nova, Lantern ""Labs""","Backend\nIntern",Assessment,2026-12-16,2026-12-20'));
  assert.ok(withoutBom.includes(`"'=HYPERLINK(""http://evil.example"",""Click"")",React Intern,Applied,2026-12-15,`));
});

test('buildCsvFilename includes local YYYY-MM-DD date', () => {
  const filename = buildCsvFilename(new Date(2026, 11, 16, 1, 15, 0));
  assert.equal(filename, 'interntrack-applications-2026-12-16.csv');
});
