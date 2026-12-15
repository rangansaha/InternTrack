import mongoose from 'mongoose';
import { STATUSES, normalizeText, validDate } from '../validation.js';

const applicationSchema = new mongoose.Schema({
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
  { companyNormalized: 1, roleNormalized: 1, appliedDate: 1 },
  {
    unique: true,
    name: 'unique_normalized_application',
    partialFilterExpression: {
      companyNormalized: { $type: 'string' },
      roleNormalized: { $type: 'string' },
      appliedDate: { $type: 'string' }
    }
  }
);

const Application = mongoose.model('Application', applicationSchema);

/**
 * Safely backfill normalized keys for legacy records without deleting any
 * pre-existing duplicates, then ensure the partial unique index exists.
 */
export async function ensureApplicationIndexes() {
  const existingIndexed = await Application.find({
    companyNormalized: { $type: 'string' },
    roleNormalized: { $type: 'string' }
  }).select('companyNormalized roleNormalized appliedDate').lean();

  const seenKeys = new Set(
    existingIndexed.map(doc => `${doc.companyNormalized}\0${doc.roleNormalized}\0${doc.appliedDate}`)
  );

  const unmigrated = await Application.find({
    $or: [
      { companyNormalized: { $exists: false } },
      { roleNormalized: { $exists: false } }
    ]
  }).sort({ createdAt: 1, _id: 1 }).lean();

  let migratedCount = 0;
  const duplicateConflicts = [];

  for (const doc of unmigrated) {
    const companyNormalized = normalizeText(doc.company);
    const roleNormalized = normalizeText(doc.role);
    const key = `${companyNormalized}\0${roleNormalized}\0${doc.appliedDate}`;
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

  await Application.createIndexes();
  return { migratedCount, duplicateConflicts };
}

export default Application;
