import { getLocalTodayDate } from './reminders.js';

const CSV_HEADERS = ['Company', 'Role', 'Status', 'Application Date', 'Assessment Deadline'];

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR, or spaces before =, +, -, @).
 */
export function sanitizeCsvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/^(?:[=+\-@\t\r]| +[=+\-@])/.test(text)) {
    return `'${text}`;
  }
  return text;
}

export function escapeCsvCell(value) {
  const safe = sanitizeCsvCell(value);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

/**
 * Build RFC 4180 CSV with UTF-8 BOM for Microsoft Excel compatibility.
 * Excludes database IDs and internal normalized fields.
 */
export function buildApplicationsCsv(applications = []) {
  const lines = [
    CSV_HEADERS.map(escapeCsvCell).join(',')
  ];

  for (const app of applications) {
    const row = [
      app?.company ?? '',
      app?.role ?? '',
      app?.status ?? '',
      app?.appliedDate ?? '',
      app?.assessmentDueDate ?? ''
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return `\uFEFF${lines.join('\r\n')}`;
}

export function buildCsvFilename(now = new Date()) {
  return `interntrack-applications-${getLocalTodayDate(now)}.csv`;
}

export function downloadApplicationsCsv(applications, now = new Date()) {
  const csvContent = buildApplicationsCsv(applications);
  const filename = buildCsvFilename(now);
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

  return filename;
}
