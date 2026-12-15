import { Router } from 'express';
import mongoose from 'mongoose';
import Application from '../models/Application.js';
import { requireAuth, requireCsrf } from '../middleware/auth.js';
import {
  DUPLICATE_MESSAGE,
  STATUSES,
  normalizeText,
  validateApplication
} from '../validation.js';

const router = Router();
router.use(requireAuth);
router.use(requireCsrf);

async function findDuplicateApplication({ userId, companyNormalized, roleNormalized, appliedDate, excludeId }) {
  const idFilter = excludeId ? { _id: { $ne: excludeId } } : {};
  const indexedMatch = await Application.findOne({
    ...idFilter,
    userId,
    companyNormalized,
    roleNormalized,
    appliedDate
  }).select('_id').lean();
  if (indexedMatch) return indexedMatch;

  const legacyCandidates = await Application.find({
    ...idFilter,
    userId,
    appliedDate,
    $or: [
      { companyNormalized: { $exists: false } },
      { roleNormalized: { $exists: false } }
    ]
  }).select('_id company role').lean();

  return legacyCandidates.find(doc => (
    normalizeText(doc.company) === companyNormalized
    && normalizeText(doc.role) === roleNormalized
  )) || null;
}

router.get('/', async (req, res) => {
  const filter = { userId: req.user._id };
  if (req.query.status !== undefined && req.query.status !== '') {
    if (typeof req.query.status !== 'string' || !STATUSES.includes(req.query.status)) {
      return res.status(400).json({
        message: 'Invalid status filter.',
        errors: { status: 'Select a valid status.' }
      });
    }
    filter.status = req.query.status;
  }
  const applications = await Application.find(filter).sort({ createdAt: -1, _id: -1 });
  res.json(applications);
});

router.post('/', async (req, res) => {
  if (!req.is('application/json')) {
    return res.status(415).json({ message: 'Use application/json.' });
  }
  const { errors, data } = validateApplication(req.body);
  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Invalid application.', errors });
  }

  const companyNormalized = normalizeText(data.company);
  const roleNormalized = normalizeText(data.role);
  const existingDuplicate = await findDuplicateApplication({
    userId: req.user._id,
    companyNormalized,
    roleNormalized,
    appliedDate: data.appliedDate
  });
  if (existingDuplicate) {
    return res.status(409).json({ message: DUPLICATE_MESSAGE });
  }

  const application = await Application.create({
    ...data,
    userId: req.user._id,
    companyNormalized,
    roleNormalized
  });
  res.status(201).json(application);
});

router.patch('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid application ID.' });
  }
  if (!req.is('application/json')) {
    return res.status(415).json({ message: 'Use application/json.' });
  }
  const { errors, data } = validateApplication(req.body, { partial: true });
  if (Object.keys(errors).length) {
    return res.status(400).json({ message: 'Invalid application.', errors });
  }

  const existing = await Application.findOne({ _id: req.params.id, userId: req.user._id });
  if (!existing) {
    return res.status(404).json({ message: 'Application not found.' });
  }

  const nextCompany = data.company ?? existing.company;
  const nextRole = data.role ?? existing.role;
  const nextAppliedDate = data.appliedDate ?? existing.appliedDate;
  const companyNormalized = normalizeText(nextCompany);
  const roleNormalized = normalizeText(nextRole);

  const prevCompanyNormalized = normalizeText(existing.company);
  const prevRoleNormalized = normalizeText(existing.role);
  const identityChanged = (
    companyNormalized !== prevCompanyNormalized
    || roleNormalized !== prevRoleNormalized
    || nextAppliedDate !== existing.appliedDate
  );

  const duplicate = await findDuplicateApplication({
    userId: req.user._id,
    companyNormalized,
    roleNormalized,
    appliedDate: nextAppliedDate,
    excludeId: existing._id
  });

  if (identityChanged && duplicate) {
    return res.status(409).json({ message: DUPLICATE_MESSAGE });
  }

  const updateFields = { ...data };
  if (!duplicate) {
    updateFields.companyNormalized = companyNormalized;
    updateFields.roleNormalized = roleNormalized;
  }

  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, userId: req.user._id },
    { $set: updateFields },
    { returnDocument: 'after', runValidators: true }
  );
  if (!application) {
    return res.status(404).json({ message: 'Application not found.' });
  }
  res.json(application);
});

router.delete('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ message: 'Invalid application ID.' });
  }
  const application = await Application.findOneAndDelete({
    _id: req.params.id,
    userId: req.user._id
  });
  if (!application) {
    return res.status(404).json({ message: 'Application not found.' });
  }
  res.json({ message: 'Application deleted.', _id: application._id });
});

export default router;
