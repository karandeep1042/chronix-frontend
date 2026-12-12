const STORAGE_KEY = 'chronix-demo-jobs';
const minutesFromNow = (minutes) => new Date(Date.now() + minutes * 60_000).toISOString();
const hoursAgo = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();

export function createDemoJobs() {
  const examples = [
    ['Archive Old Invoices', 'queued', hoursAgo(0.03), 'DELETE', 'https://api.example.com/storage/archive'],
    ['Notify Low Stock', 'scheduled', minutesFromNow(22), 'POST', 'https://api.example.com/inventory/alerts'],
    ['Rebuild Search Index', 'failed', hoursAgo(1), 'POST', 'https://hooks.example.com/search/rebuild'],
    ['Send Trial Expiry Reminder', 'scheduled', minutesFromNow(65), 'POST', 'https://api.example.com/billing/reminders'],
    ['Verify Domain Records', 'running', hoursAgo(0.01), 'PUT', 'https://api.example.com/domains/verify'],
    ['Reconcile Ledger Entries', 'scheduled', minutesFromNow(180), 'POST', 'https://api.example.com/ledger/reconcile'],
    ['Refresh Currency Rates', 'completed', hoursAgo(2), 'GET', 'https://api.example.com/rates'],
    ['Ping Partner Webhook', 'completed', hoursAgo(4), 'POST', 'https://partner.example.com/webhooks/ping'],
    ['Send Welcome Email', 'completed', hoursAgo(7), 'POST', 'https://hooks.example.com/email/welcome'],
    ['Refresh Product Cache', 'completed', hoursAgo(11), 'POST', 'https://api.example.com/cache/refresh'],
  ];

  return examples.map(([job_name, status, runAt, method, url], index) => {
    const createdAt = new Date(Date.now() - (index + 1) * 26 * 60_000).toISOString();
    const completedAt = ['completed', 'failed'].includes(status)
      ? new Date(new Date(runAt).getTime() + 2_300).toISOString()
      : undefined;
    return {
      _id: `demo-${index + 1}`,
      job_name,
      runAt,
      run_at: runAt,
      status,
      execution: { method, callback_url_method: method, url, callback_url: url, payload: { demo: true } },
      createdAt,
      queuedAt: status !== 'scheduled' ? createdAt : undefined,
      startedAt: status === 'running' ? new Date(Date.now() - 700).toISOString() : completedAt,
      completedAt,
      processingDuration: ['completed', 'failed'].includes(status) ? 2_300 : undefined,
      result: status === 'failed' ? { error: 'The demo endpoint returned HTTP 503.' } : undefined,
    };
  });
}

export function readDemoJobs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return createDemoJobs();
    const jobs = JSON.parse(saved);
    return Array.isArray(jobs) ? jobs : createDemoJobs();
  } catch {
    return createDemoJobs();
  }
}

export function saveDemoJobs(jobs) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
}

export function createDemoJob(input) {
  const runAt = input.runAt || input.run_at || new Date().toISOString();
  return {
    _id: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    job_name: input.job_name.trim(),
    runAt,
    run_at: runAt,
    status: 'scheduled',
    execution: input.execution,
    createdAt: new Date().toISOString(),
    attemptCount: 0,
  };
}

export { STORAGE_KEY };
