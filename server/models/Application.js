import mongoose from 'mongoose';
import User from './User.js';
import { STATUSES, normalizeText, validDate } from '../validation.js';

const applicationSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  company: { type: String, required: true, trim: true, maxlength: 100 },
  role: { type: String, required: true, trim: true, maxlength: 100 },
  status: { type: String, required: true, enum: STATUSES },
  appliedDate: { type: String, required: true, validate: validDate },
  assessmentDueDate: {
    type: String,
    default: null,
    validate: value => value === null || validDate(value)
  },
  companyNormalized: { type: String, trim: true, lowercase: true },
  roleNormalized: { type: String, trim: true, lowercase: true }
}, {
  timestamps: true,
  versionKey: false,
  bufferCommands: false,
  autoIndex: false,
  toJSON: {
    transform: (_doc, ret) => {
      delete ret.companyNormalized;
      delete ret.roleNormalized;
      return ret;
    }
  }
});

applicationSchema.index(
  { userId: 1, companyNormalized: 1, roleNormalized: 1, appliedDate: 1 },
  {
    unique: true,
    name: 'unique_user_normalized_application',
    partialFilterExpression: {
      userId: { $type: 'objectId' },
      companyNormalized: { $type: 'string' },
      roleNormalized: { $type: 'string' },
      appliedDate: { $type: 'string' }
    }
  }
);

const Application = mongoose.model('Application', applicationSchema);

/**
 * Ensure user and per-user application indexes cleanly without deleting or
 * auto-assigning pre-existing unowned legacy records.
 */
export async function ensureApplicationIndexes() {
  let droppedLegacyIndex = false;
  try {
    const indexes = await Application.collection.indexes();
    if (indexes.some(idx => idx.name === 'unique_normalized_application')) {
      await Application.collection.dropIndex('unique_normalized_application');
      droppedLegacyIndex = true;
    }
  } catch (err) {
    // NamespaceNotFound (code 26) happens on an empty database before first insert; safe to ignore.
    if (err?.code !== 26) throw err;
  }

  const legacyUnownedCount = await Application.countDocuments({ userId: { $exists: false } });
  if (legacyUnownedCount > 0) {
    console.warn(
      `Found ${legacyUnownedCount} legacy application(s) without userId; preserved safely without deletion or auto-assignment.`
    );
  }

  const existingIndexed = await Application.find({
    userId: { $type: 'objectId' },
    companyNormalized: { $type: 'string' },
    roleNormalized: { $type: 'string' }
  }).select('userId companyNormalized roleNormalized appliedDate').lean();

  const seenKeys = new Set(
    existingIndexed.map(doc => `${doc.userId}\0${doc.companyNormalized}\0${doc.roleNormalized}\0${doc.appliedDate}`)
  );

  const unmigratedOwned = await Application.find({
    userId: { $type: 'objectId' },
    $or: [
      { companyNormalized: { $exists: false } },
      { roleNormalized: { $exists: false } }
    ]
  }).sort({ createdAt: 1, _id: 1 }).lean();

  let migratedCount = 0;
  const duplicateConflicts = [];

  for (const doc of unmigratedOwned) {
    const companyNormalized = normalizeText(doc.company);
    const roleNormalized = normalizeText(doc.role);
    const key = `${doc.userId}\0${companyNormalized}\0${roleNormalized}\0${doc.appliedDate}`;
    if (seenKeys.has(key)) {
      duplicateConflicts.push(doc._id.toString());
      continue;
    }
    seenKeys.add(key);
    await Application.updateOne(
      { _id: doc._id },
      { $set: { companyNormalized, roleNormalized } }
    );
    migratedCount += 1;
  }

  if (duplicateConflicts.length > 0) {
    console.warn(
      `Preserved ${duplicateConflicts.length} pre-existing duplicate application(s) without deletion.`
    );
  }

  await User.createIndexes();
  await Application.createIndexes();
  return { droppedLegacyIndex, legacyUnownedCount, migratedCount, duplicateConflicts };
}

export default Application;
