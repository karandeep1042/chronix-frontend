import { useCallback, useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Activity, ArrowUpRight, BriefcaseBusiness, CalendarClock, Check, ChevronDown,
  ChevronLeft, ChevronRight, CircleAlert, CircleCheck, CircleX, Clock3,
  LayoutDashboard, LoaderCircle, LockKeyhole, LogOut, Pencil, Plus, RotateCw,
  Search, Settings as SettingsIcon, Sparkles, Trash2, UserRound, X, Zap,
} from 'lucide-react';
import { theme } from './theme';
import BrandLogo, { BrandMark } from './components/BrandLogo';
import {
  checkSession, clearAuth, enterDemo, registerAccount, saveProfile, signIn,
  signOut, updateDemoUser, updatePassword,
} from './store/authSlice';
import {
  cancelJob, clearJobs, createJob, deleteJob, editJob, fetchDashboard,
  clearJobsError, fetchJobs, retryJob, setDashboardRange, tickDemoJobs,
} from './store/jobsSlice';
import './App.css';

function zonedParts(date, timezone) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone || undefined,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  return Object.fromEntries(parts
    .filter((part) => part.type !== 'literal')
    .map((part) => [part.type, Number(part.value)]));
}

const dateTimeInput = (date, timezone) => {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return '';
  try {
    const parts = zonedParts(value, timezone);
    return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  } catch {
    const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
    return local.toISOString().slice(0, 16);
  }
};

function parseDateTimeInput(value, timezone) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value);
  if (!match) return null;
  const target = match.slice(1).map(Number);
  const targetMillis = Date.UTC(target[0], target[1] - 1, target[2], target[3], target[4]);
  let timestamp = targetMillis;

  try {
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const observed = zonedParts(new Date(timestamp), timezone);
      const observedMillis = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute);
      const adjustment = targetMillis - observedMillis;
      if (adjustment === 0) return new Date(timestamp);
      timestamp += adjustment;
    }
    const verified = zonedParts(new Date(timestamp), timezone);
    if (verified.year !== target[0] || verified.month !== target[1] || verified.day !== target[2] || verified.hour !== target[3] || verified.minute !== target[4]) {
      return null;
    }
    return new Date(timestamp);
  } catch {
    const local = new Date(value);
    return Number.isNaN(local.getTime()) ? null : local;
  }
};

function formatDate(value, timezone, options = {}, timeFormat = '24-hour') {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone || undefined,
      hourCycle: timeFormat === '12-hour' ? 'h12' : 'h23',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      ...options,
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

function StatusBadge({ status }) {
  const labels = { scheduled: 'Scheduled', queued: 'Queued', running: 'Running', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled' };
  return <span className={`status-badge status-${status}`}><span className="status-dot" />{labels[status] || status}</span>;
}

function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const Icon = toast.type === 'error' ? CircleAlert : CircleCheck;
  return (
    <div className={`toast toast-${toast.type}`} role="status">
      <Icon size={17} />
      <span>{toast.message}</span>
      <button className="icon-button toast-close" aria-label="Dismiss notification" onClick={onDismiss}><X size={15} /></button>
    </div>
  );
}

function AuthScreen({ onNotify }) {
  const dispatch = useDispatch();
  const { status, error } = useSelector((state) => state.auth);
  const [registering, setRegistering] = useState(false);
  const [values, setValues] = useState({ name: '', email: '', password: '', rememberMe: true });

  const update = (key) => (event) => {
    const value = event.target.type === 'checkbox' ? event.target.checked : event.target.value;
    setValues((current) => ({ ...current, [key]: value }));
  };

  async function submit(event) {
    event.preventDefault();
    try {
      if (registering) {
        await dispatch(registerAccount(values)).unwrap();
        onNotify('Your account has been created.');
      } else {
        await dispatch(signIn({ email: values.email, password: values.password, rememberMe: values.rememberMe })).unwrap();
        onNotify('Welcome back.');
      }
    } catch (message) {
      onNotify(typeof message === 'string' ? message : 'Could not sign you in. Please try again.', 'error');
    }
  }

  return (
    <main className="auth-page" style={theme.cssVariables}>
      <BrandLogo className="auth-brand" size={36} />
      <section className="auth-card">
        <div className="auth-heading">
          <div className="eyebrow"><Sparkles size={14} /> YOUR JOBS, RIGHT ON TIME</div>
          <h1>{registering ? 'Create your account' : 'Sign in'}</h1>
          <p>{registering ? 'Start scheduling and tracking your HTTP jobs.' : 'Manage your scheduled HTTP jobs.'}</p>
        </div>
        <form onSubmit={submit} className="form-stack">
          {registering && (
            <label className="field">
              <span>Name</span>
              <input autoComplete="name" value={values.name} onChange={update('name')} placeholder="Your name" minLength={2} maxLength={80} required />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input type="email" autoComplete="email" value={values.email} onChange={update('email')} placeholder="you@example.com" required />
          </label>
          <label className="field">
            <span>Password <small>{registering && '· at least 8 characters'}</small></span>
            <input type="password" autoComplete={registering ? 'new-password' : 'current-password'} value={values.password} onChange={update('password')} placeholder="••••••••" minLength={registering ? 8 : undefined} required />
          </label>
          {!registering && (
            <label className="check-row">
              <input type="checkbox" checked={values.rememberMe} onChange={update('rememberMe')} />
              <span>Keep me signed in</span>
              <span className="form-hint">Session is stored securely</span>
            </label>
          )}
          {error && <div className="inline-error"><CircleAlert size={15} />{error}</div>}
          <button className="button button-primary auth-submit" disabled={status === 'loading'}>
            {status === 'loading' ? <LoaderCircle className="spin" size={16} /> : null}
            {registering ? 'Create account' : 'Sign in'}
          </button>
        </form>
        {!registering && (
          <button className="button button-quiet demo-entry" onClick={() => dispatch(enterDemo())}>
            <Zap size={15} /> Explore with demo data
          </button>
        )}
        <p className="auth-switch">
          {registering ? 'Already have an account?' : 'New here?'}
          <button onClick={() => { setRegistering(!registering); dispatch(clearAuth()); }}> {registering ? 'Sign in' : 'Create an account'}</button>
        </p>
        {registering && <p className="auth-terms">Your password is hashed before it is stored. We never store it in plain text.</p>}
      </section>
      <div className="auth-footer"><span>CHRONIX SCHEDULER</span><span>Reliable jobs. Clear outcomes.</span></div>
    </main>
  );
}

function Sidebar({ page, setPage, user, demo, onSignOut }) {
  const nav = [
    { id: 'dashboard', title: 'Dashboard', Icon: LayoutDashboard },
    { id: 'jobs', title: 'Jobs', Icon: BriefcaseBusiness },
    { id: 'settings', title: 'Settings', Icon: SettingsIcon },
  ];
  return (
    <aside className="sidebar">
      <div className="sidebar-top">
        <div className="brand-lockup"><BrandLogo size={27} /></div>
        <span className={`api-pill ${demo ? 'api-demo' : ''}`}><span />{demo ? 'Demo mode' : 'Live API'}</span>
      </div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">
        {nav.map(({ id, title, Icon }) => (
          <button key={id} className={`nav-item ${page === id ? 'selected' : ''}`} onClick={() => setPage(id)}>
            <Icon size={17} strokeWidth={1.8} /><span>{title}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="account-summary">
          <div className="avatar">{(user?.name || 'C').slice(0, 1).toUpperCase()}</div>
          <div className="account-copy"><strong>{user?.name || 'Chronix user'}</strong><span>{user?.email}</span></div>
        </div>
        <button className="signout-button" onClick={onSignOut}><LogOut size={15} />{demo ? 'Exit demo' : 'Sign out'}</button>
      </div>
    </aside>
  );
}

function PageHeading({ title, description, action }) {
  return (
    <header className="page-heading">
      <div><h1>{title}</h1><p>{description}</p></div>
      {action}
    </header>
  );
}

function MetricCard({ label, value, icon: Icon, tone, helper }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span className="metric-label">{label}</span><span className={`metric-icon ${tone}`}><Icon size={16} /></span></div>
      <div className="metric-value">{value}</div>
      <div className="metric-helper">{helper}</div>
    </article>
  );
}

function Dashboard({ jobs, dashboard, loading, range, onRange, onOpenJobs, timezone, timeFormat }) {
  const stats = dashboard?.totals || {};
  const byStatus = dashboard?.byStatus || {};
  const daily = dashboard?.daily || [];
  const statusTotal = Object.values(byStatus).reduce((sum, amount) => sum + amount, 0);
  const peak = Math.max(1, ...daily.map((day) => day.completed + day.failed));
  const statuses = [
    ['Scheduled', byStatus.scheduled || 0, 'blue'],
    ['Queued', byStatus.queued || 0, 'purple'],
    ['Running', byStatus.running || 0, 'cyan'],
    ['Completed', byStatus.completed || 0, 'green'],
    ['Failed', byStatus.failed || 0, 'red'],
  ];
  const currentJobs = jobs.filter((job) => job.status === 'running').length;
  return (
    <>
      <PageHeading
        title="Dashboard"
        description="Throughput and outcomes for your HTTP jobs."
        action={<label className="range-select"><span>Time range</span><span className="select-wrap"><select value={range} onChange={(event) => onRange(event.target.value)}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="all">All time</option></select><ChevronDown size={14} /></span></label>}
      />
      <div className="metrics-grid">
        <MetricCard label="Jobs created" value={stats.created ?? 0} icon={CalendarClock} tone="tone-amber" helper="In selected period" />
        <MetricCard label="Pending" value={stats.pending ?? 0} icon={Clock3} tone="tone-purple" helper="Scheduled or queued" />
        <MetricCard label="Completed" value={stats.completed ?? 0} icon={Check} tone="tone-green" helper="Successfully executed" />
        <MetricCard label="Failed" value={stats.failed ?? 0} icon={CircleX} tone="tone-red" helper="Needs a closer look" />
        <MetricCard label="Success rate" value={`${Number(stats.successRate || 0).toFixed(1)}%`} icon={Activity} tone="tone-green" helper="Of finished jobs" />
        <MetricCard label="Avg. processing" value={`${((stats.averageProcessingMs || 0) / 1000).toFixed(1)} s`} icon={Zap} tone="tone-blue" helper="Completed jobs only" />
        <MetricCard label="Running now" value={currentJobs} icon={RotateCw} tone="tone-cyan" helper="Live status updates" />
      </div>
      <div className="dashboard-panels">
        <section className="panel chart-panel">
          <div className="panel-heading"><div><h2>Finished jobs</h2><p>Completed and failed requests by day</p></div><span className="live-tag"><span />LIVE</span></div>
          {loading && !dashboard ? <div className="loading-panel"><LoaderCircle className="spin" /> Loading analytics…</div> : (
            <div className="chart-area">
              <div className="chart-grid-lines"><i /><i /><i /><i /></div>
              {daily.slice(-7).map((day) => (
                <div className="chart-column" key={day.date} title={`${day.completed} completed · ${day.failed} failed`}>
                  <div className="bar-stack">
                    <span className="bar-failed" style={{ height: `${Math.max(day.failed ? 4 : 0, (day.failed / peak) * 112)}px` }} />
                    <span className="bar-completed" style={{ height: `${Math.max(day.completed ? 4 : 0, (day.completed / peak) * 112)}px` }} />
                  </div>
                  <span className="chart-date">{new Date(day.date).toLocaleDateString(undefined, { weekday: 'short' })}</span>
                </div>
              ))}
              <div className="chart-legend"><span><i className="legend-green" />Completed</span><span><i className="legend-red" />Failed</span></div>
            </div>
          )}
        </section>
        <section className="panel status-panel">
          <div className="panel-heading"><div><h2>By status</h2><p>Current job distribution</p></div></div>
          <div className="status-list">
            {statuses.map(([label, amount, tone]) => {
              const total = Math.max(1, statusTotal);
              return <div className="status-line" key={label}>
                <div className="status-line-label"><span>{label}</span><span>{amount}</span></div>
                <div className="progress-track"><span className={`progress-${tone}`} style={{ width: `${Math.min(100, (amount / total) * 100)}%` }} /></div>
              </div>;
            })}
          </div>
        </section>
      </div>
      <section className="panel upcoming-panel">
        <div className="panel-heading"><div><h2>Coming up</h2><p>Your next scheduled runs</p></div><button className="text-button" onClick={onOpenJobs}>All jobs <ArrowUpRight size={14} /></button></div>
        {dashboard?.upcoming?.length ? (
          <div className="upcoming-list">
            {dashboard.upcoming.map((job) => <div className="upcoming-row" key={job._id}>
              <div className="upcoming-icon"><CalendarClock size={16} /></div>
              <div className="upcoming-copy"><strong>{job.job_name}</strong><span>Runs {formatDate(job.runAt, timezone, {}, timeFormat)}</span></div>
              <StatusBadge status={job.status} />
            </div>)}
          </div>
        ) : <div className="empty-inline"><CalendarClock size={20} />No upcoming jobs. Create one to get started.</div>}
      </section>
    </>
  );
}

function JobModal({ job, busy, timezone, onClose, onSave }) {
  const [name, setName] = useState(job?.job_name || '');
  const [url, setUrl] = useState(job?.execution?.url || job?.execution?.callback_url || '');
  const [method, setMethod] = useState(job?.execution?.method || job?.execution?.callback_url_method || 'POST');
  const [payload, setPayload] = useState(JSON.stringify(job?.execution?.payload || job?.execution?.callback_url_payload || {}, null, 2));
  const [runMode, setRunMode] = useState(job ? 'later' : 'now');
  const [runAt, setRunAt] = useState(job ? dateTimeInput(job.runAt, timezone) : '');
  const [formError, setFormError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setFormError('');
    let parsedPayload;
    try {
      parsedPayload = JSON.parse(payload || '{}');
      if (parsedPayload === null || Array.isArray(parsedPayload) || typeof parsedPayload !== 'object') throw new Error();
    } catch {
      setFormError('Request payload must be a valid JSON object.');
      return;
    }
    if (!/^https?:\/\//i.test(url)) {
      setFormError('Enter a full HTTP or HTTPS URL.');
      return;
    }
    const date = runMode === 'now' && !job ? new Date() : parseDateTimeInput(runAt, timezone);
    if (!date || Number.isNaN(date.getTime())) {
      setFormError('Choose a valid time in the selected time zone.');
      return;
    }
    const target = date.toISOString();
    try {
      await onSave({
        job_name: name.trim(),
        runAt: target,
        execution: { url: url.trim(), method, payload: parsedPayload },
      });
    } catch (error) {
      setFormError(error.message || 'The job could not be saved.');
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="job-modal-title">
        <div className="modal-heading"><div><div className="eyebrow"><CalendarClock size={13} /> JOB SCHEDULER</div><h2 id="job-modal-title">{job ? 'Edit scheduled job' : 'Create a job'}</h2><p>Set the HTTP request and choose when it should run.</p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
        <form onSubmit={submit} className="form-stack">
          <label className="field"><span>Job name</span><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Refresh product cache" maxLength={120} required /></label>
          <div className="form-grid">
            <label className="field"><span>HTTP method</span><select value={method} onChange={(event) => setMethod(event.target.value)}>{['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((value) => <option key={value}>{value}</option>)}</select></label>
            <label className="field"><span>Schedule</span><select value={runMode} onChange={(event) => {
              const nextMode = event.target.value;
              setRunMode(nextMode);
              if (nextMode === 'later' && !runAt) setRunAt(dateTimeInput(new Date(Date.now() + 5 * 60_000), timezone));
            }} disabled={Boolean(job)}><option value="now">Run immediately</option><option value="later">Schedule for later</option></select></label>
          </div>
          <label className="field"><span>Request URL</span><input type="url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://api.example.com/endpoint" required /></label>
          {(runMode === 'later' || job) && <label className="field"><span>Run at · {timezone || 'device time'}</span><input type="datetime-local" value={runAt} onChange={(event) => setRunAt(event.target.value)} required /></label>}
          <label className="field"><span>JSON payload <small>Optional</small></span><textarea className="code-input" value={payload} onChange={(event) => setPayload(event.target.value)} rows={4} spellCheck="false" /></label>
          {formError && <div className="inline-error"><CircleAlert size={15} />{formError}</div>}
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? <LoaderCircle size={15} className="spin" /> : <Plus size={15} />}{job ? 'Save changes' : 'Create job'}</button></div>
        </form>
      </section>
    </div>
  );
}

function TimelineModal({ job, timezone, timeFormat, onClose }) {
  const rows = [
    ['Created', job.createdAt, 'This job was added to your workspace.'],
    ['Scheduled', job.runAt, 'The job is set to run at this time.'],
    ['Queued', job.queuedAt || job.queued_at, 'The scheduler handed the job to a worker.'],
    ['Running', job.startedAt, 'The HTTP request started.'],
    [job.status === 'failed' ? 'Failed' : job.status === 'cancelled' ? 'Cancelled' : 'Completed', job.completedAt, job.result?.error || (job.result?.statusCode ? `HTTP ${job.result.statusCode}` : 'Execution finished.')],
  ].filter(([, date]) => date);
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card timeline-modal" role="dialog" aria-modal="true" aria-labelledby="timeline-title">
        <div className="modal-heading"><div><div className="eyebrow"><Activity size={13} /> EXECUTION TRACE</div><h2 id="timeline-title">{job.job_name}</h2><p><StatusBadge status={job.status} /> <span className="mono">{job._id}</span></p></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button></div>
        <div className="timeline">
          {rows.map(([title, date, detail], index) => <div className="timeline-row" key={`${title}-${date}`}>
            <div className={`timeline-marker ${index === rows.length - 1 ? `marker-${job.status}` : ''}`}><span /></div>
            <div className="timeline-content"><div><strong>{title}</strong><time>{formatDate(date, timezone, {}, timeFormat)}</time></div><p>{detail}</p></div>
          </div>)}
        </div>
        <div className="request-summary"><span>{job.execution?.method || job.execution?.callback_url_method || 'POST'}</span><code>{job.execution?.url || job.execution?.callback_url}</code></div>
        {job.result?.error && <div className="result-error"><CircleAlert size={15} />{job.result.error}</div>}
        <div className="modal-actions"><button className="button button-quiet" onClick={onClose}>Close</button></div>
      </section>
    </div>
  );
}

function Jobs({ jobs, loading, busy, onCreate, onEdit, onCancel, onRetry, onDelete, timezone, timeFormat }) {
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [timeFilter, setTimeFilter] = useState({ label: 'any', cutoff: 0 });
  const [sortOrder, setSortOrder] = useState('newest');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);
  const [modalJob, setModalJob] = useState(null);
  const [timelineJob, setTimelineJob] = useState(null);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return [...jobs]
      .filter((job) => statusFilter === 'all' || job.status === statusFilter)
      .filter((job) => !needle || job.job_name.toLowerCase().includes(needle) || String(job._id).toLowerCase().includes(needle))
      .filter((job) => !timeFilter.cutoff || new Date(job.createdAt).getTime() >= timeFilter.cutoff)
      .sort((a, b) => sortOrder === 'newest'
        ? new Date(b.createdAt) - new Date(a.createdAt)
        : new Date(a.runAt) - new Date(b.runAt));
  }, [jobs, query, statusFilter, timeFilter, sortOrder]);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const visible = filtered.slice((page - 1) * perPage, page * perPage);
  async function save(values) {
    const saved = modalJob ? await onEdit(modalJob._id, values) : await onCreate(values);
    if (!saved) throw new Error('The job could not be saved.');
    setModalJob(null);
  }

  return (
    <>
      <PageHeading title="Jobs" description="Every scheduled HTTP request and its outcome." action={<button className="button button-primary" onClick={() => setModalJob(false)}><Plus size={16} />New job</button>} />
      <section className="panel jobs-panel">
        <div className="jobs-toolbar">
          <label className="search-field"><Search size={16} /><input placeholder="Search by name or ID" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} /><kbd>⌘ K</kbd></label>
          <label className="select-wrap"><select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }}><option value="all">All statuses ({jobs.length})</option>{['scheduled', 'queued', 'running', 'completed', 'failed', 'cancelled'].map((status) => <option value={status} key={status}>{status[0].toUpperCase() + status.slice(1)}</option>)}</select><ChevronDown size={14} /></label>
          <label className="select-wrap"><select value={timeFilter.label} onChange={(event) => {
            const label = event.target.value;
            const durations = { '24h': 86_400_000, '7d': 7 * 86_400_000, '30d': 30 * 86_400_000 };
            setTimeFilter({ label, cutoff: durations[label] ? Date.now() - durations[label] : 0 });
            setPage(1);
          }}><option value="any">Any time</option><option value="24h">Last 24 hours</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select><ChevronDown size={14} /></label>
          <label className="select-wrap"><select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)}><option value="newest">Newest created</option><option value="run">Soonest run</option></select><ChevronDown size={14} /></label>
        </div>
        <div className="table-scroll">
          <table className="jobs-table">
            <thead><tr><th>Name</th><th>Status</th><th>Runs</th><th>Created</th><th>Request</th><th aria-label="Actions" /></tr></thead>
            <tbody>
              {loading ? <tr><td className="table-empty" colSpan="6"><LoaderCircle className="spin" size={18} /> Loading jobs…</td></tr>
                : visible.length === 0 ? <tr><td className="table-empty" colSpan="6"><BriefcaseBusiness size={19} />{query || statusFilter !== 'all' ? 'No jobs match those filters.' : 'No jobs yet. Create your first scheduled request.'}</td></tr>
                  : visible.map((job) => <tr key={job._id}>
                    <td><button className="job-name-button" onClick={() => setTimelineJob(job)}>{job.job_name}</button><span className="job-id">{String(job._id).slice(-12)}</span></td>
                    <td><StatusBadge status={job.status} /></td>
                    <td className="run-cell">{formatDate(job.runAt, timezone, {}, timeFormat)}</td>
                    <td className="muted-cell">{formatDate(job.createdAt, timezone, { year: undefined, hour: undefined, minute: undefined }, timeFormat)}</td>
                    <td><div className="request-cell"><span>{job.execution?.method || job.execution?.callback_url_method || 'POST'}</span><code>{job.execution?.url || job.execution?.callback_url}</code></div></td>
                    <td><div className="row-actions">
                      <button className="icon-button" title="Execution timeline" aria-label={`View ${job.job_name} timeline`} onClick={() => setTimelineJob(job)}><Activity size={15} /></button>
                      {job.status === 'scheduled' && <button className="icon-button" title="Edit job" aria-label={`Edit ${job.job_name}`} onClick={() => setModalJob(job)}><Pencil size={14} /></button>}
                      {job.status === 'scheduled' && <button className="icon-button action-danger" title="Cancel job" aria-label={`Cancel ${job.job_name}`} onClick={() => onCancel(job)}><X size={15} /></button>}
                      {job.status === 'failed' && <button className="icon-button" title="Retry job" aria-label={`Retry ${job.job_name}`} onClick={() => onRetry(job)}><RotateCw size={15} /></button>}
                      {!['queued', 'running'].includes(job.status) && <button className="icon-button action-danger" title="Delete job" aria-label={`Delete ${job.job_name}`} onClick={() => onDelete(job)}><Trash2 size={14} /></button>}
                    </div></td>
                  </tr>)}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <label>Rows <span className="select-wrap compact-select"><select value={perPage} onChange={(event) => { setPerPage(Number(event.target.value)); setPage(1); }}><option value={10}>10</option><option value={20}>20</option><option value={50}>50</option></select><ChevronDown size={12} /></span></label>
          <div className="pagination"><button className="button button-small button-quiet" disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronLeft size={14} />Previous</button><span>Page {page} of {pages}</span><button className="button button-small button-quiet" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next<ChevronRight size={14} /></button></div>
        </div>
      </section>
      {modalJob !== null && <JobModal job={modalJob || null} busy={busy} timezone={timezone} onClose={() => setModalJob(null)} onSave={save} />}
      {timelineJob && <TimelineModal job={timelineJob} timezone={timezone} timeFormat={timeFormat} onClose={() => setTimelineJob(null)} />}
    </>
  );
}

function SettingsPage({ user, demo, onNotify }) {
  const dispatch = useDispatch();
  const [profile, setProfile] = useState({
    name: user?.name || '',
    email: user?.email || '',
    timeZone: user?.preferences?.timeZone || 'Asia/Calcutta',
    timeFormat: user?.preferences?.timeFormat || '24-hour',
  });
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  async function saveProfileForm(event) {
    event.preventDefault();
    setSavingProfile(true);
    try {
      if (demo) {
        dispatch(updateDemoUser(profile));
      } else {
        await dispatch(saveProfile(profile)).unwrap();
      }
      onNotify('Profile settings saved.');
    } catch (error) {
      onNotify(typeof error === 'string' ? error : 'Could not save your profile.', 'error');
    } finally { setSavingProfile(false); }
  }

  async function savePasswordForm(event) {
    event.preventDefault();
    if (password.newPassword !== password.confirmPassword) {
      onNotify('New password and confirmation do not match.', 'error');
      return;
    }
    setSavingPassword(true);
    try {
      await dispatch(updatePassword({ currentPassword: password.currentPassword, newPassword: password.newPassword })).unwrap();
      setPassword({ currentPassword: '', newPassword: '', confirmPassword: '' });
      onNotify('Password changed successfully.');
    } catch (error) {
      onNotify(typeof error === 'string' ? error : 'Could not change your password.', 'error');
    } finally { setSavingPassword(false); }
  }

  return (
    <>
      <PageHeading title="Settings" description="Manage your account and how dates appear." />
      <div className="settings-stack">
        <section className="panel settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><UserRound size={17} /></span><div><h2>Profile</h2><p>Your name and sign-in email.</p></div></div>
          <form onSubmit={saveProfileForm} className="form-stack">
            <label className="field"><span>Name</span><input value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} minLength={2} maxLength={80} required /></label>
            <label className="field"><span>Email</span><input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} required /></label>
            <button className="button button-primary align-start" disabled={savingProfile}>{savingProfile ? <LoaderCircle className="spin" size={15} /> : <Check size={15} />}Save profile</button>
          </form>
        </section>
        <section className="panel settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><LockKeyhole size={17} /></span><div><h2>Password</h2><p>Use at least 8 characters.</p></div></div>
          {demo ? <div className="demo-notice"><Sparkles size={15} />Password updates are disabled in demo mode.</div> : (
            <form onSubmit={savePasswordForm} className="form-stack">
              <label className="field"><span>Current password</span><input type="password" autoComplete="current-password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} required /></label>
              <label className="field"><span>New password</span><input type="password" autoComplete="new-password" minLength={8} value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} required /></label>
              <label className="field"><span>Confirm new password</span><input type="password" autoComplete="new-password" minLength={8} value={password.confirmPassword} onChange={(event) => setPassword({ ...password, confirmPassword: event.target.value })} required /></label>
              <button className="button button-primary align-start" disabled={savingPassword}>{savingPassword ? <LoaderCircle className="spin" size={15} /> : <LockKeyhole size={15} />}Change password</button>
            </form>
          )}
        </section>
        <section className="panel settings-card">
          <div className="settings-card-heading"><span className="settings-icon"><Clock3 size={17} /></span><div><h2>Display</h2><p>Applies to dates and times across the app.</p></div></div>
          <form onSubmit={saveProfileForm} className="form-stack">
            <label className="field"><span>Time zone</span><select value={profile.timeZone} onChange={(event) => setProfile({ ...profile, timeZone: event.target.value })}>
              {['Asia/Calcutta', 'UTC', 'America/Los_Angeles', 'America/New_York', 'Europe/London', 'Europe/Paris', 'Asia/Tokyo', 'Australia/Sydney'].map((zone) => <option key={zone}>{zone}</option>)}
            </select></label>
            <label className="field"><span>Time format</span><select value={profile.timeFormat} onChange={(event) => setProfile({ ...profile, timeFormat: event.target.value })}><option value="24-hour">24-hour</option><option value="12-hour">12-hour</option></select></label>
            <button className="button button-primary align-start" disabled={savingProfile}><Check size={15} />Save display settings</button>
          </form>
        </section>
      </div>
    </>
  );
}

function App() {
  const dispatch = useDispatch();
  const auth = useSelector((state) => state.auth);
  const jobsState = useSelector((state) => state.jobs);
  const [page, setPage] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const userId = auth.user?.id;

  const notify = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    dispatch(checkSession());
  }, [dispatch]);

  useEffect(() => {
    if (!userId) {
      dispatch(clearJobs());
      return undefined;
    }
    dispatch(fetchJobs());
    dispatch(fetchDashboard(jobsState.range));
    const refreshMs = auth.demo ? 1_000 : 6_000;
    const timer = window.setInterval(() => {
      if (auth.demo) dispatch(tickDemoJobs());
      else dispatch(fetchJobs());
      dispatch(fetchDashboard(jobsState.range));
    }, refreshMs);
    return () => window.clearInterval(timer);
  }, [userId, auth.demo, dispatch, jobsState.range]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  async function handleSignOut() {
    try {
      await dispatch(signOut()).unwrap();
      dispatch(clearJobs());
      setPage('dashboard');
    } catch (error) {
      notify(typeof error === 'string' ? error : 'Sign out failed. Please try again.', 'error');
    }
  }

  async function mutate(action, successMessage) {
    try {
      await action().unwrap();
      await Promise.all([dispatch(fetchJobs()), dispatch(fetchDashboard(jobsState.range))]);
      notify(successMessage);
      return true;
    } catch (error) {
      notify(typeof error === 'string' ? error : 'The operation could not be completed.', 'error');
      return false;
    }
  }

  if (auth.status === 'checking') {
    return <main className="boot-screen" style={theme.cssVariables}><BrandMark size={32} /><LoaderCircle className="spin" size={18} /><span>Starting Chronix…</span></main>;
  }
  if (!auth.user) return <><AuthScreen onNotify={notify} /><Toast toast={toast} onDismiss={() => setToast(null)} /></>;

  return (
    <div className="app-shell" style={theme.cssVariables}>
      <Sidebar page={page} setPage={setPage} user={auth.user} demo={auth.demo} onSignOut={handleSignOut} />
      <main className="main-content">
        {jobsState.error && <div className="app-error-banner" role="alert">
          <CircleAlert size={16} /><span>{jobsState.error}</span>
          <button onClick={() => {
            dispatch(clearJobsError());
            dispatch(fetchJobs());
            dispatch(fetchDashboard(jobsState.range));
          }}>Retry</button>
          <button className="alert-dismiss" aria-label="Dismiss error" onClick={() => dispatch(clearJobsError())}><X size={14} /></button>
        </div>}
        {page === 'dashboard' && <Dashboard
          jobs={jobsState.items}
          dashboard={jobsState.dashboard}
          loading={jobsState.dashboardLoading}
          range={jobsState.range}
          onRange={(range) => dispatch(setDashboardRange(range))}
          onOpenJobs={() => setPage('jobs')}
          timezone={auth.user.preferences?.timeZone}
          timeFormat={auth.user.preferences?.timeFormat}
        />}
        {page === 'jobs' && <Jobs
          jobs={jobsState.items}
          loading={jobsState.loading}
          busy={jobsState.mutationLoading}
          onCreate={(values) => mutate(() => dispatch(createJob(values)), 'Job created successfully.')}
          onEdit={(id, values) => mutate(() => dispatch(editJob({ id, values })), 'Job updated successfully.')}
          onCancel={(job) => {
            if (window.confirm(`Cancel “${job.job_name}”?`)) mutate(() => dispatch(cancelJob(job._id)), 'Job cancelled.');
          }}
          onRetry={(job) => mutate(() => dispatch(retryJob(job._id)), 'Job queued for another attempt.')}
          onDelete={(job) => {
            if (window.confirm(`Delete “${job.job_name}”? This cannot be undone.`)) mutate(() => dispatch(deleteJob(job._id)), 'Job deleted.');
          }}
          timezone={auth.user.preferences?.timeZone}
          timeFormat={auth.user.preferences?.timeFormat}
        />}
        {page === 'settings' && <SettingsPage user={auth.user} demo={auth.demo} onNotify={notify} />}
        {auth.demo && <div className="demo-banner"><Sparkles size={14} /><span><strong>Interactive demo</strong> — jobs run locally with simulated results. No HTTP requests are sent.</span><button onClick={() => setPage('jobs')}>Try a job <ArrowUpRight size={13} /></button></div>}
      </main>
      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

export default App;
