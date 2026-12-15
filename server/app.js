import express from 'express';
import applications from './routes/applications.js';
import { DUPLICATE_MESSAGE } from './validation.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use('/api/applications', applications);
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));

const DB_UNAVAILABLE_ERRORS = new Set([
  'MongoServerSelectionError',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongooseServerSelectionError'
]);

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
    return res.status(409).json({ message: DUPLICATE_MESSAGE });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid application ID.' });
  }
  if (err.name === 'ValidationError') {
    return res.status(400).json({ message: 'Invalid application.' });
  }
  if (DB_UNAVAILABLE_ERRORS.has(err.name)) {
    return res.status(503).json({ message: 'Database unavailable. Try again.' });
  }
  console.error('Request failed:', err.name); // Never send stack traces or credentials to clients.
  res.status(500).json({ message: 'Something went wrong. Try again.' });
});

export default app;
