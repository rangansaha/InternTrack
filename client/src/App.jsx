import React, { useEffect, useRef, useState } from 'react';
import {
  createApplication,
  deleteApplication,
  getCurrentUser,
  listApplications,
  logoutUser,
  updateApplication
} from './api.js';
import AuthPanel from './AuthPanel.jsx';
import { downloadApplicationsCsv } from './csv.js';
import Dashboard from './Dashboard.jsx';
import {
  getDeadlineReminder,
  getLocalTodayDate,
  summarizeReminders
} from './reminders.js';

export const STATUSES = ['Applied', 'Assessment', 'Interview', 'Offer', 'Rejected'];
const emptyForm = {
  company: '',
  role: '',
  status: 'Applied',
  appliedDate: '',
  assessmentDueDate: ''
};

export default function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [authCheckError, setAuthCheckError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [loggingOut, setLoggingOut] = useState(false);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [allApplications, setAllApplications] = useState([]);
  const [applications, setApplications] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [listError, setListError] = useState('');
  const [formError, setFormError] = useState('');
  const [refreshWarning, setRefreshWarning] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [deleteError, setDeleteError] = useState('');
  const [notice, setNotice] = useState('');

  const companyInputRef = useRef(null);
  const deleteDialogRef = useRef(null);
  const loadSeqRef = useRef(0);
  const sessionEpochRef = useRef(0);
  const abortControllerRef = useRef(null);
  const statusFilterRef = useRef(statusFilter);
  statusFilterRef.current = statusFilter;

  function resetWorkspaceState() {
    loadSeqRef.current += 1;
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setForm(emptyForm);
    setEditingId(null);
    setAllApplications([]);
    setApplications([]);
    setStatusFilter('');
    statusFilterRef.current = '';
    setLoading(false);
    setSaving(false);
    setDeleting(false);
    setPendingDelete(null);
    setListError('');
    setFormError('');
    setRefreshWarning('');
    setFieldErrors({});
    setDeleteError('');
    setNotice('');
  }

  function expireSession() {
    sessionEpochRef.current += 1;
    resetWorkspaceState();
    setUser(null);
    setAuthNotice('Your session expired. Please sign in again.');
  }

  async function restoreSession(signal) {
    setAuthChecking(true);
    setAuthCheckError('');
    try {
      const currentUser = await getCurrentUser({ signal });
      if (signal?.aborted) return;
      sessionEpochRef.current += 1;
      resetWorkspaceState();
      setUser(currentUser);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setAuthCheckError(err.message);
    } finally {
      if (!signal?.aborted) {
        setAuthChecking(false);
      }
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void restoreSession(controller.signal);
    return () => {
      controller.abort();
      abortControllerRef.current?.abort();
    };
  }, []);

  async function load(activeStatus = statusFilterRef.current) {
    if (!user) return { ok: false, aborted: true };
    const startEpoch = sessionEpochRef.current;
    const requestId = ++loadSeqRef.current;
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setListError('');
    try {
      if (!activeStatus) {
        const all = await listApplications('', { signal: controller.signal });
        if (startEpoch !== sessionEpochRef.current || requestId !== loadSeqRef.current) {
          return { ok: false, aborted: true };
        }
        setAllApplications(all);
        setApplications(all);
      } else {
        const [all, filtered] = await Promise.all([
          listApplications('', { signal: controller.signal }),
          listApplications(activeStatus, { signal: controller.signal })
        ]);
        if (startEpoch !== sessionEpochRef.current || requestId !== loadSeqRef.current) {
          return { ok: false, aborted: true };
        }
        setAllApplications(all);
        setApplications(filtered);
      }
      setRefreshWarning('');
      return { ok: true, aborted: false };
    } catch (err) {
      if (
        err?.name === 'AbortError'
        || startEpoch !== sessionEpochRef.current
        || requestId !== loadSeqRef.current
      ) {
        return { ok: false, aborted: true };
      }
      if (err?.status === 401) {
        expireSession();
        return { ok: false, aborted: true };
      }
      setListError(err.message);
      return { ok: false, aborted: false, error: err };
    } finally {
      if (startEpoch === sessionEpochRef.current && requestId === loadSeqRef.current) {
        setLoading(false);
      }
    }
  }

  useEffect(() => {
    if (!user?._id) return;
    void load(statusFilter);
  }, [user?._id, statusFilter]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (pendingDelete && !dialog.open) {
      dialog.showModal();
    } else if (!pendingDelete && dialog.open) {
      dialog.close();
    }
  }, [pendingDelete]);

  function handleAuthenticated(nextUser) {
    sessionEpochRef.current += 1;
    resetWorkspaceState();
    setAuthCheckError('');
    setAuthNotice('');
    setUser(nextUser);
  }

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setFormError('');
    setListError('');
    try {
      await logoutUser();
      sessionEpochRef.current += 1;
      resetWorkspaceState();
      setAuthNotice('');
      setUser(null);
    } catch (err) {
      if (err?.status === 401) {
        sessionEpochRef.current += 1;
        resetWorkspaceState();
        setUser(null);
      } else {
        setListError(err.message);
      }
    } finally {
      setLoggingOut(false);
    }
  }

  function change(e) {
    const { name, value } = e.target;
    setForm(previous => ({ ...previous, [name]: value }));
    setFieldErrors(previous => ({ ...previous, [name]: undefined }));
    setFormError('');
  }

  function clearDeadline() {
    setForm(previous => ({ ...previous, assessmentDueDate: '' }));
    setFieldErrors(previous => ({ ...previous, assessmentDueDate: undefined }));
  }

  function startEdit(application) {
    setEditingId(application._id);
    setForm({
      company: application.company,
      role: application.role,
      status: application.status,
      appliedDate: application.appliedDate,
      assessmentDueDate: application.assessmentDueDate || ''
    });
    setFormError('');
    setFieldErrors({});
    setNotice('');
    companyInputRef.current?.focus();
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setFieldErrors({});
  }

  async function submit(e) {
    e.preventDefault();
    if (!user || saving || loading || deleting || loggingOut) return;
    setSaving(true);
    setNotice('');
    setFormError('');
    setRefreshWarning('');
    setFieldErrors({});
    const wasEditing = Boolean(editingId);
    const startEpoch = sessionEpochRef.current;

    try {
      const payload = {
        company: form.company,
        role: form.role,
        status: form.status,
        appliedDate: form.appliedDate,
        assessmentDueDate: form.assessmentDueDate || null
      };
      if (editingId) {
        await updateApplication(editingId, payload);
        if (startEpoch !== sessionEpochRef.current) return;
        setEditingId(null);
        setForm(emptyForm);
      } else {
        await createApplication(payload);
        if (startEpoch !== sessionEpochRef.current) return;
        setForm(emptyForm);
      }
    } catch (err) {
      if (startEpoch !== sessionEpochRef.current) return;
      if (err?.status === 401) {
        expireSession();
        return;
      }
      setFormError(err.message);
      setFieldErrors(err.fields || {});
      setSaving(false);
      return;
    }

    try {
      const refresh = await load(statusFilterRef.current); // Re-read the database through the API rather than fabricating local rows.
      if (startEpoch !== sessionEpochRef.current) return;
      if (refresh.ok || refresh.aborted) {
        setNotice(wasEditing ? 'Application updated.' : 'Application saved.');
      } else {
        setRefreshWarning(
          wasEditing
            ? 'Application updated, but refreshing the list failed. Retry refresh instead of saving again.'
            : 'Application saved, but refreshing the list failed. Retry refresh instead of adding again.'
        );
      }
    } finally {
      if (startEpoch === sessionEpochRef.current) {
        setSaving(false);
      }
    }
  }

  function requestDelete(application) {
    setDeleteError('');
    setNotice('');
    setRefreshWarning('');
    setPendingDelete(application);
  }

  function closeDeleteDialog() {
    if (deleting) return;
    setDeleteError('');
    setPendingDelete(null);
  }

  async function confirmDelete() {
    if (!user || !pendingDelete || deleting || loggingOut) return;
    const targetId = pendingDelete._id;
    const startEpoch = sessionEpochRef.current;
    setDeleting(true);
    setDeleteError('');
    setNotice('');
    setRefreshWarning('');

    try {
      await deleteApplication(targetId);
      if (startEpoch !== sessionEpochRef.current) return;
      if (editingId === targetId) {
        cancelEdit();
      }
      setPendingDelete(null);
    } catch (err) {
      if (startEpoch !== sessionEpochRef.current) return;
      if (err?.status === 401) {
        expireSession();
        return;
      }
      setDeleteError(err.message);
      setDeleting(false);
      return;
    }

    try {
      const refresh = await load(statusFilterRef.current);
      if (startEpoch !== sessionEpochRef.current) return;
      if (refresh.ok || refresh.aborted) {
        setNotice('Application deleted.');
      } else {
        setRefreshWarning(
          'Application deleted, but refreshing the list failed. Retry refresh to sync the table.'
        );
      }
    } finally {
      if (startEpoch === sessionEpochRef.current) {
        setDeleting(false);
      }
    }
  }

  function handleExportCsv() {
    if (!user || loading || listError || allApplications.length === 0) return;
    const filename = downloadApplicationsCsv(allApplications);
    setNotice(
      `Exported ${allApplications.length} application${allApplications.length === 1 ? '' : 's'} to ${filename}.`
    );
  }

  const todayYmd = getLocalTodayDate();
  const reminderSummary = summarizeReminders(allApplications, todayYmd);

  const listSummary = loading || listError
    ? 'Saved applications'
    : statusFilter
      ? `${applications.length} matching "${statusFilter}" (${allApplications.length} total) · newest first`
      : `${applications.length} saved · newest first`;

  return (
    <main className="shell">
      <header className="hero">
        <div>
          <p className="eyebrow">PERSONAL CAREER WORKSPACE</p>
          <h1>InternTrack<span>.</span></h1>
          <p>One place for every internship application.</p>
        </div>
        <div className="hero-actions">
          <div className="tag">Fictional data only · M5</div>
          {user && (
            <nav className="user-nav" aria-label="User session">
              <span className="user-pill">Signed in as <strong>{user.name}</strong></span>
              <button
                type="button"
                className="secondary button-sm"
                onClick={() => void handleLogout()}
                disabled={loggingOut || saving || deleting}
              >
                {loggingOut ? 'Signing out…' : 'Logout'}
              </button>
            </nav>
          )}
        </div>
      </header>

      {authChecking ? (
        <section className="panel" aria-live="polite">
          <p role="status">Checking session…</p>
        </section>
      ) : authCheckError ? (
        <section className="panel" aria-live="polite">
          <div className="stale-banner" role="alert">
            <span>{authCheckError}</span>
            <button
              type="button"
              className="secondary button-sm"
              onClick={() => void restoreSession()}
            >
              Retry connection
            </button>
          </div>
        </section>
      ) : !user ? (
        <AuthPanel onAuthenticated={handleAuthenticated} initialNotice={authNotice} />
      ) : (
        <>
          <Dashboard
            applications={allApplications}
            loading={loading}
            error={listError}
            todayYmd={todayYmd}
            onRetryRefresh={() => void load(statusFilterRef.current)}
            busy={saving || deleting || loggingOut}
          />

          <div className="layout">
            <section className="panel" aria-labelledby="form-title">
              <h2 id="form-title">{editingId ? 'Edit application' : 'New application'}</h2>
              <p className="muted">
                {editingId
                  ? 'Update details, edit or clear the assessment deadline, and save.'
                  : 'Add a fictional company and role to your tracker.'}
              </p>
              <form onSubmit={submit} aria-labelledby="form-title">
                <fieldset disabled={saving || loading || deleting || loggingOut}>
                  <label htmlFor="company">Company</label>
                  <input
                    ref={companyInputRef}
                    id="company"
                    name="company"
                    placeholder="Nova Lantern Labs"
                    value={form.company}
                    onChange={change}
                    required
                    maxLength={100}
                    aria-invalid={!!fieldErrors.company}
                    aria-describedby={fieldErrors.company ? 'company-error' : undefined}
                  />
                  {fieldErrors.company && (
                    <small id="company-error" className="field-error">{fieldErrors.company}</small>
                  )}

                  <label htmlFor="role">Role</label>
                  <input
                    id="role"
                    name="role"
                    placeholder="Backend Intern"
                    value={form.role}
                    onChange={change}
                    required
                    maxLength={100}
                    aria-invalid={!!fieldErrors.role}
                    aria-describedby={fieldErrors.role ? 'role-error' : undefined}
                  />
                  {fieldErrors.role && (
                    <small id="role-error" className="field-error">{fieldErrors.role}</small>
                  )}

                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={form.status}
                    onChange={change}
                    aria-invalid={!!fieldErrors.status}
                    aria-describedby={fieldErrors.status ? 'status-error' : undefined}
                  >
                    {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                  {fieldErrors.status && (
                    <small id="status-error" className="field-error">{fieldErrors.status}</small>
                  )}

                  <label htmlFor="appliedDate">Application date</label>
                  <input
                    type="date"
                    id="appliedDate"
                    name="appliedDate"
                    value={form.appliedDate}
                    onChange={change}
                    required
                    aria-invalid={!!fieldErrors.appliedDate}
                    aria-describedby={fieldErrors.appliedDate ? 'date-error' : undefined}
                  />
                  {fieldErrors.appliedDate && (
                    <small id="date-error" className="field-error">{fieldErrors.appliedDate}</small>
                  )}

                  <label htmlFor="assessmentDueDate">Assessment deadline (optional)</label>
                  <div className="date-input-row">
                    <input
                      type="date"
                      id="assessmentDueDate"
                      name="assessmentDueDate"
                      value={form.assessmentDueDate}
                      onChange={change}
                      aria-invalid={!!fieldErrors.assessmentDueDate}
                      aria-describedby={fieldErrors.assessmentDueDate ? 'assessment-date-error' : undefined}
                    />
                    {form.assessmentDueDate && (
                      <button
                        type="button"
                        className="secondary button-sm"
                        onClick={clearDeadline}
                        aria-label="Clear assessment deadline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  {fieldErrors.assessmentDueDate && (
                    <small id="assessment-date-error" className="field-error">
                      {fieldErrors.assessmentDueDate}
                    </small>
                  )}

                  <div className="form-actions">
                    <button type="submit">
                      {saving
                        ? (editingId ? 'Updating…' : 'Saving…')
                        : (editingId ? 'Save changes' : 'Add application')}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={cancelEdit}
                        disabled={saving}
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                </fieldset>
              </form>
              {formError && <p className="error" role="alert">{formError}</p>}
              {refreshWarning && (
                <div className="stale-banner" role="alert">
                  <span>{refreshWarning}</span>
                  <button
                    type="button"
                    className="secondary button-sm"
                    onClick={() => void load(statusFilterRef.current)}
                    disabled={loading || saving || deleting || loggingOut}
                  >
                    Retry refresh
                  </button>
                </div>
              )}
              {notice && <p className="success" role="status">{notice}</p>}
            </section>

            <section className="panel" aria-labelledby="list-title">
              <div className="list-heading">
                <div>
                  <h2 id="list-title">Applications</h2>
                  <p className="muted">{listSummary}</p>
                </div>
                <div className="list-toolbar">
                  <div role="search" className="filter-group">
                    <label htmlFor="status-filter" className="filter-label">Status</label>
                    <select
                      id="status-filter"
                      value={statusFilter}
                      onChange={e => setStatusFilter(e.target.value)}
                      disabled={loading || saving || deleting || loggingOut}
                    >
                      <option value="">All statuses</option>
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <button
                    type="button"
                    className="secondary"
                    onClick={handleExportCsv}
                    disabled={loading || !!listError || allApplications.length === 0 || loggingOut}
                  >
                    Export CSV
                  </button>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => void load(statusFilterRef.current)}
                    disabled={loading || saving || deleting || loggingOut}
                  >
                    Refresh
                  </button>
                </div>
              </div>

              {!loading && !listError && reminderSummary.items.length > 0 && (
                <aside className="reminders-panel" aria-labelledby="reminders-title">
                  <div className="reminders-header">
                    <h3 id="reminders-title">In-app assessment reminders</h3>
                    <div className="reminder-counts">
                      {reminderSummary.overdue > 0 && (
                        <span className="reminder-badge reminder-overdue">
                          {reminderSummary.overdue} Overdue
                        </span>
                      )}
                      {reminderSummary.today > 0 && (
                        <span className="reminder-badge reminder-today">
                          {reminderSummary.today} Due today
                        </span>
                      )}
                      {reminderSummary.upcoming > 0 && (
                        <span className="reminder-badge reminder-upcoming">
                          {reminderSummary.upcoming} Upcoming
                        </span>
                      )}
                    </div>
                  </div>
                  <ul className="reminder-list">
                    {reminderSummary.items.slice(0, 4).map(({ application, reminder }) => (
                      <li key={application._id}>
                        <span>
                          <strong>{application.company}</strong> — {application.role} ({application.assessmentDueDate})
                        </span>
                        <span className={`reminder-badge reminder-${reminder.kind}`}>
                          {reminder.label}: {reminder.detail}
                        </span>
                      </li>
                    ))}
                  </ul>
                </aside>
              )}

              {loading ? (
                <p role="status">Loading applications…</p>
              ) : listError ? (
                <div className="stale-banner" role="alert">
                  <span>{listError}</span>
                  <button
                    type="button"
                    className="secondary button-sm"
                    onClick={() => void load(statusFilterRef.current)}
                    disabled={loading || saving || deleting || loggingOut}
                  >
                    Retry refresh
                  </button>
                </div>
              ) : applications.length === 0 ? (
                <div className="empty">
                  {statusFilter ? (
                    <>
                      <p>No applications with status &quot;{statusFilter}&quot;.</p>
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => setStatusFilter('')}
                        disabled={loading || saving || deleting || loggingOut}
                      >
                        Show all statuses
                      </button>
                    </>
                  ) : (
                    'No applications yet. Add your first fictional application.'
                  )}
                </div>
              ) : (
                <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="list-title">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Company / role</th>
                        <th scope="col">Status</th>
                        <th scope="col">Applied</th>
                        <th scope="col">Assessment</th>
                        <th scope="col">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {applications.map(a => {
                        const reminder = getDeadlineReminder(a.assessmentDueDate, a.status, todayYmd);
                        return (
                          <tr key={a._id} className={editingId === a._id ? 'editing-row' : undefined}>
                            <td>
                              <strong>{a.company}</strong>
                              <span className="role">{a.role}</span>
                            </td>
                            <td>
                              <span className="status">{a.status}</span>
                            </td>
                            <td className="date-cell">{a.appliedDate}</td>
                            <td>
                              {reminder ? (
                                <div className="assessment-cell">
                                  <span className="date-cell">{a.assessmentDueDate}</span>
                                  <span className={`reminder-badge reminder-${reminder.kind}`}>
                                    {reminder.label}
                                  </span>
                                  <span className="reminder-detail">{reminder.detail}</span>
                                </div>
                              ) : (
                                <span className="muted-dash">—</span>
                              )}
                            </td>
                            <td>
                              <div className="row-actions">
                                <button
                                  type="button"
                                  className="secondary button-sm"
                                  aria-label={`Edit ${a.company} (${a.role})`}
                                  onClick={() => startEdit(a)}
                                  disabled={saving || deleting || loggingOut}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="danger-outline button-sm"
                                  aria-label={`Delete ${a.company} (${a.role})`}
                                  onClick={() => requestDelete(a)}
                                  disabled={saving || deleting || loggingOut}
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}

      <dialog
        ref={deleteDialogRef}
        aria-labelledby="delete-dialog-title"
        onCancel={e => {
          if (deleting) e.preventDefault();
        }}
        onClose={closeDeleteDialog}
      >
        {pendingDelete && (
          <div className="dialog-body">
            <h1 id="delete-dialog-title" className="dialog-title">Delete application?</h1>
            <p className="dialog-copy">
              Remove <strong>{pendingDelete.company}</strong> ({pendingDelete.role})? This action cannot be undone.
            </p>
            {deleteError && <p className="error" role="alert">{deleteError}</p>}
            <div className="dialog-actions">
              <button
                type="button"
                className="secondary"
                onClick={closeDeleteDialog}
                disabled={deleting}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="danger"
                onClick={confirmDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting…' : 'Confirm delete'}
              </button>
            </div>
          </div>
        )}
      </dialog>

      <footer>Milestone 05 · MERN · Local development demo</footer>
    </main>
  );
}
