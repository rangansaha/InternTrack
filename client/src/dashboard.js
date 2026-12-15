import { getLocalTodayDate, summarizeReminders } from './reminders.js';

export const DASHBOARD_STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];

export function computeDashboardStats(applications = [], todayYmd = getLocalTodayDate()) {
  const counts = {
    Applied: 0,
    Assessment: 0,
    Interview: 0,
    Offer: 0,
    Rejected: 0
  };
  const activityMap = new Map();

  for (const app of applications) {
    if (app && Object.hasOwn(counts, app.status)) {
      counts[app.status] += 1;
    }
    if (app && typeof app.appliedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(app.appliedDate)) {
      activityMap.set(app.appliedDate, (activityMap.get(app.appliedDate) || 0) + 1);
    }
  }

  const total = applications.length;
  const reminderSummary = summarizeReminders(applications, todayYmd);
  const offerRateValue = total === 0 ? 0 : Number(((counts.Offer / total) * 100).toFixed(1));
  const offerRateDisplay = `${offerRateValue.toFixed(1)}%`;

  const statusDistribution = DASHBOARD_STATUSES.map(status => {
    const count = counts[status];
    const percentage = total === 0 ? 0 : Number(((count / total) * 100).toFixed(1));
    return { status, count, percentage };
  });

  const activityOverTime = Array.from(activityMap.entries())
    .sort(([dateA], [dateB]) => dateA.localeCompare(dateB))
    .map(([date, count]) => ({
      date,
      label: date.slice(5), // MM-DD for compact chart labels
      count
    }));

  return {
    total,
    counts,
    upcomingAssessments: reminderSummary.upcoming,
    dueTodayAssessments: reminderSummary.today,
    overdueAssessments: reminderSummary.overdue,
    offerRateValue,
    offerRateDisplay,
    offerRateFormula: 'Offers / Total applications × 100',
    statusDistribution,
    activityOverTime
  };
}
