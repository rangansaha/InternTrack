import React from 'react';
import { computeDashboardStats } from './dashboard.js';

const STATUS_BAR_CLASSES = {
  Applied: 'bar-applied',
  Assessment: 'bar-assessment',
  Interview: 'bar-interview',
  Offer: 'bar-offer',
  Rejected: 'bar-rejected'
};

export default function Dashboard({
  applications,
  loading,
  error,
  todayYmd,
  onRetryRefresh,
  busy = false
}) {
  const stats = computeDashboardStats(applications, todayYmd);
  const isStale = Boolean(error) && applications.length > 0;
  const recentActivity = stats.activityOverTime.slice(-10);
  const maxActivity = Math.max(1, ...recentActivity.map(item => item.count));

  const chartWidth = 420;
  const chartHeight = 180;
  const padLeft = 28;
  const padRight = 14;
  const padTop = 22;
  const padBottom = 34;
  const plotWidth = chartWidth - padLeft - padRight;
  const plotHeight = chartHeight - padTop - padBottom;

  return (
    <section className="panel dashboard-panel" aria-labelledby="dashboard-title">
      <div className="dashboard-heading">
        <div>
          <h2 id="dashboard-title">Dashboard</h2>
          <p className="muted">
            {isStale
              ? `Cached snapshot (${stats.total} saved) — last refresh failed; metrics may be stale.`
              : `Portfolio metrics across all ${stats.total} saved application${stats.total === 1 ? '' : 's'} (independent of table filter).`}
          </p>
        </div>
        {isStale && <span className="stale-pill">Stale data</span>}
      </div>

      {isStale && (
        <div className="stale-banner" role="alert">
          <span>Dashboard data may be out of date because refreshing failed ({error}).</span>
          {onRetryRefresh && (
            <button
              type="button"
              className="secondary button-sm"
              onClick={onRetryRefresh}
              disabled={loading || busy}
            >
              Retry refresh
            </button>
          )}
        </div>
      )}

      {loading && applications.length === 0 ? (
        <p className="muted" role="status">Loading dashboard metrics…</p>
      ) : error && applications.length === 0 ? (
        <div className="stale-banner" role="alert">
          <span>Dashboard metrics unavailable until applications load ({error}).</span>
          {onRetryRefresh && (
            <button
              type="button"
              className="secondary button-sm"
              onClick={onRetryRefresh}
              disabled={loading || busy}
            >
              Retry refresh
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="kpi-grid" aria-label="Application summary counts">
            <div className="kpi-card kpi-highlight">
              <span className="kpi-label">Total</span>
              <strong className="kpi-value">{stats.total}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Applied</span>
              <strong className="kpi-value">{stats.counts.Applied}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Assessment</span>
              <strong className="kpi-value">{stats.counts.Assessment}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Interview</span>
              <strong className="kpi-value">{stats.counts.Interview}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Offer</span>
              <strong className="kpi-value">{stats.counts.Offer}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Rejected</span>
              <strong className="kpi-value">{stats.counts.Rejected}</strong>
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Upcoming assessments</span>
              <strong className="kpi-value">{stats.upcomingAssessments}</strong>
              {stats.dueTodayAssessments > 0 && (
                <span className="kpi-note">{stats.dueTodayAssessments} due today</span>
              )}
            </div>
            <div className="kpi-card">
              <span className="kpi-label">Overdue assessments</span>
              <strong className="kpi-value">{stats.overdueAssessments}</strong>
            </div>
            <div className="kpi-card kpi-wide">
              <span className="kpi-label">Offer rate</span>
              <strong className="kpi-value">{stats.offerRateDisplay}</strong>
              <span className="kpi-note">
                {stats.counts.Offer} of {stats.total} · {stats.offerRateFormula}
              </span>
            </div>
          </div>

          <div className="charts-grid">
            <figure className="chart-card">
              <figcaption className="chart-title">Status distribution</figcaption>
              {stats.total === 0 ? (
                <p className="chart-empty">No applications yet. Add a record to view status distribution.</p>
              ) : (
                <ul className="dist-list" aria-label="Status distribution chart">
                  {stats.statusDistribution.map(item => (
                    <li key={item.status} className="dist-row">
                      <div className="dist-meta">
                        <span>{item.status}</span>
                        <span>{item.count} ({item.percentage}%)</span>
                      </div>
                      <div className="dist-track" aria-hidden="true">
                        <div
                          className={`dist-fill ${STATUS_BAR_CLASSES[item.status] || ''}`}
                          style={{ width: `${item.percentage}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </figure>

            <figure className="chart-card">
              <figcaption className="chart-title">Application activity over time</figcaption>
              {recentActivity.length === 0 ? (
                <p className="chart-empty">No application activity yet.</p>
              ) : (
                <div className="svg-chart-wrap">
                  <svg
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    className="activity-svg"
                    role="img"
                    aria-label={`Application activity across ${recentActivity.length} date(s)`}
                  >
                    <title>Application activity over time</title>
                    <line
                      x1={padLeft}
                      y1={padTop + plotHeight}
                      x2={chartWidth - padRight}
                      y2={padTop + plotHeight}
                      stroke="#cbd5e1"
                      strokeWidth="1"
                    />
                    <line
                      x1={padLeft}
                      y1={padTop}
                      x2={chartWidth - padRight}
                      y2={padTop}
                      stroke="#e2e8f0"
                      strokeDasharray="3 3"
                      strokeWidth="1"
                    />
                    <text x={padLeft - 6} y={padTop + 4} textAnchor="end" fontSize="10" fill="#64748b">
                      {maxActivity}
                    </text>
                    <text x={padLeft - 6} y={padTop + plotHeight + 3} textAnchor="end" fontSize="10" fill="#64748b">
                      0
                    </text>
                    {recentActivity.map((point, index) => {
                      const slotWidth = plotWidth / recentActivity.length;
                      const barWidth = Math.min(34, Math.max(12, slotWidth * 0.56));
                      const x = padLeft + index * slotWidth + (slotWidth - barWidth) / 2;
                      const barHeight = Math.max(4, (point.count / maxActivity) * plotHeight);
                      const y = padTop + plotHeight - barHeight;
                      return (
                        <g key={point.date}>
                          <rect
                            x={x}
                            y={y}
                            width={barWidth}
                            height={barHeight}
                            rx="4"
                            fill="#1d5db6"
                          >
                            <title>{`${point.date}: ${point.count}`}</title>
                          </rect>
                          <text
                            x={x + barWidth / 2}
                            y={y - 5}
                            textAnchor="middle"
                            fontSize="10"
                            fontWeight="600"
                            fill="#1e293b"
                          >
                            {point.count}
                          </text>
                          <text
                            x={x + barWidth / 2}
                            y={padTop + plotHeight + 16}
                            textAnchor="middle"
                            fontSize="10"
                            fill="#536176"
                          >
                            {point.label}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}
            </figure>
          </div>
        </>
      )}
    </section>
  );
}
