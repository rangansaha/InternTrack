import { randomBytes, timingSafeEqual } from 'node:crypto';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';

export const AUTH_COOKIE_NAME = 'interntrack_token';
export const CSRF_COOKIE_NAME = 'interntrack_csrf';
export const JWT_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('JWT_SECRET environment variable must be set (at least 32 characters).');
  }
  return secret;
}

export function isSecureCookie(req) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.NODE_ENV === 'production' || Boolean(req?.secure);
}

export function parseCookies(headerValue) {
  const cookies = Object.create(null);
  if (typeof headerValue !== 'string' || !headerValue) return cookies;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!key) continue;
    try {
      cookies[key] = decodeURIComponent(rawVal);
    } catch {
      cookies[key] = rawVal;
    }
  }
  return cookies;
}

export function signAuthToken(userId) {
  return jwt.sign(
    { sub: String(userId) },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

export function setAuthCookies(res, token, req) {
  const secure = isSecureCookie(req);
  const csrfToken = randomBytes(32).toString('hex');

  res.cookie(AUTH_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: JWT_COOKIE_MAX_AGE_MS
  });

  // Double-submit CSRF cookie readable by same-origin frontend JS to echo in X-CSRF-Token.
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: JWT_COOKIE_MAX_AGE_MS
  });

  return csrfToken;
}

export function ensureCsrfCookie(res, req) {
  const cookies = parseCookies(req.headers.cookie);
  const existing = cookies[CSRF_COOKIE_NAME];
  if (typeof existing === 'string' && existing.length >= 32) {
    return existing;
  }
  const csrfToken = randomBytes(32).toString('hex');
  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isSecureCookie(req),
    path: '/',
    maxAge: JWT_COOKIE_MAX_AGE_MS
  });
  return csrfToken;
}

export function clearAuthCookies(res, req) {
  const secure = isSecureCookie(req);
  res.clearCookie(AUTH_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/'
  });
  res.clearCookie(CSRF_COOKIE_NAME, {
    httpOnly: false,
    sameSite: 'lax',
    secure,
    path: '/'
  });
}

function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireCsrf(req, res, next) {
  if (!MUTATING_METHODS.has(req.method)) return next();

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[CSRF_COOKIE_NAME];
  const headerToken = req.get('X-CSRF-Token');

  if (!safeEqual(cookieToken, headerToken)) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token.' });
  }
  return next();
}

export async function requireAuth(req, res, next) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[AUTH_COOKIE_NAME];
  if (!token) {
    return res.status(401).json({ message: 'Authentication required.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, getJwtSecret());
  } catch {
    return res.status(401).json({ message: 'Session invalid or expired. Please log in again.' });
  }

  if (!payload?.sub || !mongoose.isValidObjectId(payload.sub)) {
    return res.status(401).json({ message: 'Session invalid or expired. Please log in again.' });
  }

  const user = await User.findById(payload.sub).select('_id name email').lean();
  if (!user) {
    return res.status(401).json({ message: 'Session invalid or expired. Please log in again.' });
  }

  req.user = user;
  return next();
}
