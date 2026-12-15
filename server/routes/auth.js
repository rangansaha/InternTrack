import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { validateLogin, validateRegister } from '../validation.js';
import {
  AUTH_COOKIE_NAME,
  clearAuthCookies,
  ensureCsrfCookie,
  parseCookies,
  requireAuth,
  requireCsrf,
  setAuthCookies,
  signAuthToken
} from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';

export function createAuthRouter({ rateLimitMax = 30, rateLimitWindowMs = 15 * 60 * 1000 } = {}) {
  const router = Router();
  const authLimiter = createRateLimiter({
    windowMs: rateLimitWindowMs,
    max: rateLimitMax
  });

  router.post('/register', authLimiter, async (req, res) => {
    if (!req.is('application/json')) {
      return res.status(415).json({ message: 'Use application/json.' });
    }
    const { errors, data } = validateRegister(req.body);
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Invalid registration details.', errors });
    }

    const existing = await User.findOne({ email: data.email }).select('_id').lean();
    if (existing) {
      return res.status(409).json({
        message: 'An account with this email already exists.',
        errors: { email: 'Email is already registered.' }
      });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);
    const user = await User.create({
      name: data.name,
      email: data.email,
      passwordHash
    });

    const token = signAuthToken(user._id);
    const csrfToken = setAuthCookies(res, token, req);
    return res.status(201).json({
      user: { _id: user._id, name: user.name, email: user.email },
      csrfToken
    });
  });

  router.post('/login', authLimiter, async (req, res) => {
    if (!req.is('application/json')) {
      return res.status(415).json({ message: 'Use application/json.' });
    }
    const { errors, data } = validateLogin(req.body);
    if (Object.keys(errors).length) {
      return res.status(400).json({ message: 'Invalid login details.', errors });
    }

    const user = await User.findOne({ email: data.email }).select('+passwordHash');
    const passwordMatches = user
      ? await bcrypt.compare(data.password, user.passwordHash)
      : false;

    if (!user || !passwordMatches) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signAuthToken(user._id);
    const csrfToken = setAuthCookies(res, token, req);
    return res.json({
      user: { _id: user._id, name: user.name, email: user.email },
      csrfToken
    });
  });

  router.post('/logout', authLimiter, (req, res, next) => {
    const cookies = parseCookies(req.headers.cookie);
    if (cookies[AUTH_COOKIE_NAME]) {
      return requireCsrf(req, res, next);
    }
    return next();
  }, (req, res) => {
    clearAuthCookies(res, req);
    return res.json({ message: 'Logged out.' });
  });

  router.get('/me', requireAuth, (req, res) => {
    const csrfToken = ensureCsrfCookie(res, req);
    return res.json({
      user: req.user,
      csrfToken
    });
  });

  return router;
}

export default createAuthRouter();
