import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeDashboardStats } from '../src/dashboard.js';

test('computeDashboardStats handles empty dataset without fabricated statistics', () => {
  const stats = computeDashboardStats([], '2026-12-16');
  assert.equal(stats.total, 0);
  assert.deepEqual(stats.counts, {
    Applied: 0,
    Assessment: 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0
  });
  assert.equal(stats.upcomingAssessments, 0);
  assert.equal(stats.dueTodayAssessments, 0);
  assert.equal(stats.overdueAssessments, 0);
  assert.equal(stats.offerRateValue, 0);
  assert.equal(stats.offerRateDisplay, '0.0%');
  assert.deepEqual(stats.activityOverTime, []);
  for (const item of stats.statusDistribution) {
    assert.equal(item.count, 0);
    assert.equal(item.percentage, 0);
  }
});

test('computeDashboardStats calculates status counts, offer rate, deadline counts, and chronological activity', () => {
  const apps = [
    { _id: '1', status: 'Applied', appliedDate: '2026-12-16', assessmentDueDate: '2026-12-18' },
    { _id: '2', status: 'Assessment', appliedDate: '2026-12-14', assessmentDueDate: '2026-12-15' },
    { _id: '3', status: 'Interview', appliedDate: '2026-12-16', assessmentDueDate: '2026-12-16' },
    { _id: '4', status: 'Offer', appliedDate: '2026-12-10', assessmentDueDate: '2026-12-12' },
    { _id: '5', status: 'Rejected', appliedDate: '2026-12-14', assessmentDueDate: null }
  ];

  const stats = computeDashboardStats(apps, '2026-12-16');
  assert.equal(stats.total, 5);
  assert.deepEqual(stats.counts, {
    Applied: 1,
    Assessment: 1,
    Interview: 1,
    Offer: 1,
    Rejected: 1
  });
  assert.equal(stats.upcomingAssessments, 1);
  assert.equal(stats.dueTodayAssessments, 1);
  assert.equal(stats.overdueAssessments, 1);
  assert.equal(stats.offerRateValue, 20);
  assert.equal(stats.offerRateDisplay, '20.0%');
  assert.equal(stats.statusDistribution[0].percentage, 20);

  assert.deepEqual(stats.activityOverTime, [
    { date: '2026-12-10', label: '12-10', count: 1 },
    { date: '2026-12-14', label: '12-14', count: 2 },
    { date: '2026-12-16', label: '12-16', count: 2 }
  ]);
});
