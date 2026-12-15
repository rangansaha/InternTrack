import express from 'express';
import applications from './routes/applications.js';
import { createAuthRouter } from './routes/auth.js';
import { DUPLICATE_MESSAGE } from './validation.js';

const DB_UNAVAILABLE_ERRORS = new Set([
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongooseServerSelectionError'
]);

export function createApp({ authRateLimitMax = 30, authRateLimitWindowMs = 15 * 60 * 1000 } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use('/api/auth', createAuthRouter({
    rateLimitMax: authRateLimitMax,
    rateLimitWindowMs: authRateLimitWindowMs
  }));
  app.use('/api/applications', applications);
  app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));

  // Express 5 forwards rejected async route promises here automatically.
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Malformed JSON.' });
    }
    if (err.type === 'entity.too.large') {
      return res.status(413).json({ message: 'Request too large.' });
    }
    if (err.code === 11000) {
      if (err.keyPattern?.email) {
        return res.status(409).json({
          message: 'An account with this email already exists.',
          errors: { email: 'Email is already registered.' }
        });
      }
      return res.status(409).json({ message: DUPLICATE_MESSAGE });
    }
    if (err.name === 'CastError') {
      return res.status(400).json({ message: 'Invalid application ID.' });
    }
    if (err.name === 'ValidationError') {
      return res.status(400).json({ message: 'Invalid request data.' });
    }
    if (DB_UNAVAILABLE_ERRORS.has(err.name)) {
      return res.status(503).json({ message: 'Database unavailable. Try again.' });
    }
    console.error('Request failed:', err.name); // Never send stack traces or credentials to clients.
    res.status(500).json({ message: 'Something went wrong. Try again.' });
  });

  return app;
}

export default createApp();
