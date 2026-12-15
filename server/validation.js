export const STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
export const DUPLICATE_MESSAGE = 'An application for this company, role, and application date already exists.';
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72; // bcrypt silently truncates passwords longer than 72 UTF-8 bytes.

export function normalizeText(value) {
  return typeof value === 'string'
    ? value.trim().replace(/\s+/g, ' ').toLowerCase()
    : '';
}

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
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

  // Only allow the expected fields; ignore client-provided IDs, userId, and timestamps.
  return { errors, data };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateRegister(body) {
  const errors = {};
  const data = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: { body: 'Expected a JSON object.' }, data };
  }

  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 80) {
    errors.name = 'Enter 1–80 characters.';
  } else {
    data.name = body.name.trim();
  }

  const email = normalizeEmail(body.email);
  if (typeof body.email !== 'string' || !email || email.length > 254 || !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.';
  } else {
    data.email = email;
  }

  // Do not trim passwords; enforce bcrypt's 72-byte UTF-8 ceiling explicitly.
  if (typeof body.password !== 'string' || body.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
  } else if (Buffer.byteLength(body.password, 'utf8') > MAX_PASSWORD_BYTES) {
    errors.password = `Password must not exceed ${MAX_PASSWORD_BYTES} bytes.`;
  } else {
    data.password = body.password;
  }

  return { errors, data };
}

export function validateLogin(body) {
  const errors = {};
  const data = {};
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { errors: { body: 'Expected a JSON object.' }, data };
  }

  const email = normalizeEmail(body.email);
  if (typeof body.email !== 'string' || !email || email.length > 254 || !EMAIL_RE.test(email)) {
    errors.email = 'Enter a valid email address.';
  } else {
    data.email = email;
  }

  if (typeof body.password !== 'string' || body.password.length === 0) {
    errors.password = 'Enter your password.';
  } else {
    data.password = body.password;
  }

  return { errors, data };
}
