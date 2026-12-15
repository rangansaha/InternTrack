export const STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
export const DUPLICATE_MESSAGE = 'An application for this company, role, and application date already exists.';

export function normalizeText(value) {
  return typeof value === 'string'
    ? value.trim().replace(/\s+/g, ' ').toLowerCase()
    : '';
}

// Store calendar dates as YYYY-MM-DD, not a UTC timestamp that can shift a day.
export function validDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateApplication(body, { partial = false } = {}) {
  const errors = {};
  const data = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: { body: 'Expected a JSON object.' }, data };
  }

  const has = field => Object.hasOwn(body, field);
  for (const field of ['company', 'role']) {
    if (partial && !has(field)) continue;
    const value = body[field];
    if (typeof value !== 'string' || !value.trim() || value.trim().length > 100) {
      errors[field] = 'Enter 1–100 characters.';
    } else {
      data[field] = value.trim();
    }
  }

  if (!partial || has('status')) {
    if (!STATUSES.includes(body.status)) errors.status = 'Select a valid status.';
    else data.status = body.status;
  }

  if (!partial || has('appliedDate')) {
    if (!validDate(body.appliedDate)) errors.appliedDate = 'Enter a real date (YYYY-MM-DD).';
    else data.appliedDate = body.appliedDate;
  }

  if (has('assessmentDueDate')) {
    const due = body.assessmentDueDate;
    if (due === null || due === '') {
      if (partial) data.assessmentDueDate = null;
    } else if (!validDate(due)) {
      errors.assessmentDueDate = 'Enter a real date (YYYY-MM-DD).';
    } else {
      data.assessmentDueDate = due;
    }
  }

  if (partial && !Object.keys(errors).length && !Object.keys(data).length) {
    errors.body = 'Provide at least one field to update.';
  }

  // Only allow the expected fields; ignore client-provided IDs and timestamps.
  return { errors, data };
}
