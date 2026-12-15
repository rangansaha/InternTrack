import 'dotenv/config';
import mongoose from 'mongoose';
import Application, { ensureApplicationIndexes } from '../models/Application.js';
import User from '../models/User.js';
import { normalizeEmail, normalizeText } from '../validation.js';

/**
 * Explicit legacy migration helper: assigns unowned records (missing userId)
 * to a specified existing user without deleting duplicates.
 *
 * Usage:
 *   node scripts/migrate-legacy-owner.js --email user@example.com        (dry run)
 *   node scripts/migrate-legacy-owner.js --email user@example.com --apply
 */
export async function migrateLegacyApplicationsToOwner(emailInput, { apply = false } = {}) {
  const email = normalizeEmail(emailInput);
  if (!email) {
    throw new Error('Provide a valid target user email.');
  }

  const owner = await User.findOne({ email }).select('_id email').lean();
  if (!owner) {
    throw new Error(`No registered user found for email: ${email}`);
  }

  const unowned = await Application.find({ userId: { $exists: false } })
    .sort({ createdAt: 1, _id: 1 })
    .lean();

  const existingOwned = await Application.find({ userId: owner._id })
    .select('company role appliedDate companyNormalized roleNormalized')
    .lean();

  const seenKeys = new Set(
    existingOwned.map(doc => `${doc.companyNormalized || normalizeText(doc.company)}\0${doc.roleNormalized || normalizeText(doc.role)}\0${doc.appliedDate}`)
  );

  let assignedCount = 0;
  const skippedConflicts = [];

  for (const doc of unowned) {
    const companyNormalized = normalizeText(doc.company);
    const roleNormalized = normalizeText(doc.role);
    const key = `${companyNormalized}\0${roleNormalized}\0${doc.appliedDate}`;
    if (seenKeys.has(key)) {
      skippedConflicts.push(doc._id.toString());
      continue;
    }
    seenKeys.add(key);
    assignedCount += 1;
    if (apply) {
      await Application.updateOne(
        { _id: doc._id, userId: { $exists: false } },
        { $set: { userId: owner._id, companyNormalized, roleNormalized } }
      );
    }
  }

  if (apply) {
    await ensureApplicationIndexes();
  }

  return {
    ownerId: owner._id.toString(),
    totalUnowned: unowned.length,
    assignedCount,
    skippedConflicts,
    applied: apply
  };
}

if (import.meta.url === `file:///${process.argv[1]?.replaceAll('\\', '/')}`) {
  const args = process.argv.slice(2);
  const emailIdx = args.indexOf('--email');
  const emailArg = emailIdx !== -1 ? args[emailIdx + 1] : '';
  const apply = args.includes('--apply');

  if (!emailArg) {
    console.error('Usage: node scripts/migrate-legacy-owner.js --email <user@example.com> [--apply]');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  try {
    const result = await migrateLegacyApplicationsToOwner(emailArg, { apply });
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await mongoose.disconnect();
  }
}
