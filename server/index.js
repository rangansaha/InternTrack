import 'dotenv/config';
import mongoose from 'mongoose';
import app from './app.js';
import { getJwtSecret } from './middleware/auth.js';
import { ensureApplicationIndexes } from './models/Application.js';

const port = Number(process.env.PORT || 5000);
async function start() {
  if (!process.env.MONGODB_URI) throw new Error('Missing MONGODB_URI in server/.env');
  getJwtSecret(); // Fail fast if JWT_SECRET is missing or too short.
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  await ensureApplicationIndexes();
  const server = app.listen(port, '127.0.0.1', () => console.log(`API ready at http://127.0.0.1:${port}`));
  server.on('error', async (err) => {
    console.error('Cannot start HTTP server:', err.code || err.name);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
  const stop = () => server.close(async () => { await mongoose.disconnect(); });
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
}
start().catch(async err => {
  console.error('Startup failed:', err.message || err.name, '- Check MongoDB, .env and port.');
  await mongoose.disconnect();
  process.exitCode = 1;
});
