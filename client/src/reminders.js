const MS_PER_DAY = 86_400_000;

/**
 * Format today's local calendar date as YYYY-MM-DD without UTC drift.
 */
export function getLocalTodayDate(now = new Date()) {
  const year = String(now.getFullYear()).padStart(4, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseCalendarDayNumber(ymd) {
  if (typeof ymd !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [year, month, day] = ymd.split('-').map(Number);
  const utcMs = Date.UTC(year, month - 1, day);
  const check = new Date(utcMs);
  if (
    check.getUTCFullYear() !== year
    || check.getUTCMonth() !== month - 1
    || check.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.floor(utcMs / MS_PER_DAY);
}

export function getDeadlineReminder(assessmentDueDate, status, todayYmd = getLocalTodayDate()) {
  const dueDay = parseCalendarDayNumber(assessmentDueDate);
  const todayDay = parseCalendarDayNumber(todayYmd);
  if (dueDay === null || todayDay === null) return null;

  if (status === 'Offer' || status === 'Rejected') {
    return {
      kind: 'closed',
      label: 'Closed',
      detail: assessmentDueDate
    };
  }

  const diffDays = dueDay - todayDay;
  if (diffDays < 0) {
    const overdueDays = Math.abs(diffDays);
    return {
      kind: 'overdue',
      label: 'Overdue',
      detail: overdueDays === 1 ? '1 day overdue' : `${overdueDays} days overdue`,
      diffDays
    };
  }

  if (diffDays === 0) {
    return {
      kind: 'today',
      label: 'Due today',
      detail: 'Due today',
      diffDays
    };
  }

  return {
    kind: 'upcoming',
    label: 'Upcoming',
    detail: diffDays === 1 ? 'Due tomorrow' : `Due in ${diffDays} days`,
    diffDays
  };
}

export function summarizeReminders(applications, todayYmd = getLocalTodayDate()) {
  const items = [];
  let overdue = 0;
  let today = 0;
  let upcoming = 0;

  for (const app of applications) {
    const reminder = getDeadlineReminder(app.assessmentDueDate, app.status, todayYmd);
    if (!reminder || reminder.kind === 'closed') continue;
    if (reminder.kind === 'overdue') overdue += 1;
    else if (reminder.kind === 'today') today += 1;
    else if (reminder.kind === 'upcoming') upcoming += 1;
    items.push({ application: app, reminder });
  }

  items.sort((a, b) => a.reminder.diffDays - b.reminder.diffDays);
  return { overdue, today, upcoming, items };
}
