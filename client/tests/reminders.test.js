import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  getDeadlineReminder,
  getLocalTodayDate,
  summarizeReminders
} from '../src/reminders.js';

test('getLocalTodayDate formats local calendar date regardless of UTC offset', () => {
  const localMorning = new Date(2026, 11, 16, 0, 30, 0); // Dec 16, 00:30 local time
  assert.equal(getLocalTodayDate(localMorning), '2026-12-16');
});

test('getDeadlineReminder classifies overdue, due today, upcoming, closed, and absent deadlines', () => {
  const today = '2026-12-16';
  assert.equal(getDeadlineReminder(null, 'Applied', today), null);
  assert.equal(getDeadlineReminder('', 'Applied', today), null);

  const overdue = getDeadlineReminder('2026-12-14', 'Assessment', today);
  assert.equal(overdue.kind, 'overdue');
  assert.equal(overdue.label, 'Overdue');
  assert.equal(overdue.detail, '2 days overdue');

  const dueToday = getDeadlineReminder('2026-12-16', 'Applied', today);
  assert.equal(dueToday.kind, 'today');
  assert.equal(dueToday.label, 'Due today');

  const tomorrow = getDeadlineReminder('2026-12-17', 'Interview', today);
  assert.equal(tomorrow.kind, 'upcoming');
  assert.equal(tomorrow.label, 'Upcoming');
  assert.equal(tomorrow.detail, 'Due tomorrow');

  const closedOffer = getDeadlineReminder('2026-12-10', 'Offer', today);
  assert.equal(closedOffer.kind, 'closed');
  assert.equal(closedOffer.label, 'Closed');
});

test('summarizeReminders counts active reminders and sorts soonest first', () => {
  const apps = [
    { _id: '1', company: 'Later Co', role: 'Intern', status: 'Applied', assessmentDueDate: '2026-12-20' },
    { _id: '2', company: 'Past Co', role: 'Intern', status: 'Assessment', assessmentDueDate: '2026-12-15' },
    { _id: '3', company: 'Today Co', role: 'Intern', status: 'Interview', assessmentDueDate: '2026-12-16' },
    { _id: '4', company: 'Offer Co', role: 'Intern', status: 'Offer', assessmentDueDate: '2026-12-12' },
    { _id: '5', company: 'No Due Co', role: 'Intern', status: 'Applied', assessmentDueDate: null }
  ];
  const summary = summarizeReminders(apps, '2026-12-16');
  assert.equal(summary.overdue, 1);
  assert.equal(summary.today, 1);
  assert.equal(summary.upcoming, 1);
  assert.deepEqual(
    summary.items.map(item => item.application._id),
    ['2', '3', '1']
  );
});
