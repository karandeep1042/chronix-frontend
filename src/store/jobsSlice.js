import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import { jobsApi } from '../api';
import { createDemoJob, readDemoJobs, saveDemoJobs } from '../demo';

function dashboardFromJobs(jobs, range) {
  const days = range === '30' ? 30 : range === 'all' ? 30 : 7;
  const cutoff = range === 'all' ? 0 : Date.now() - days * 86_400_000;
  const recent = jobs.filter((job) => new Date(job.createdAt).getTime() >= cutoff);
  const byStatus = { scheduled: 0, queued: 0, running: 0, completed: 0, failed: 0, cancelled: 0 };
  recent.forEach((job) => { byStatus[job.status] = (byStatus[job.status] || 0) + 1; });
  const finished = byStatus.completed + byStatus.failed;
  const completedDurations = recent
    .filter((job) => job.status === 'completed' && Number.isFinite(job.processingDuration))
    .map((job) => job.processingDuration);
  const bucketCount = range === 'all' ? 30 : days;
  const daily = Array.from({ length: bucketCount }, (_, index) => {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (bucketCount - index - 1));
    const next = new Date(date);
    next.setDate(next.getDate() + 1);
    return {
      date: date.toISOString(),
      completed: recent.filter((job) => job.status === 'completed' && job.completedAt && new Date(job.completedAt) >= date && new Date(job.completedAt) < next).length,
      failed: recent.filter((job) => job.status === 'failed' && job.completedAt && new Date(job.completedAt) >= date && new Date(job.completedAt) < next).length,
    };
  });
  return {
    totals: {
      created: recent.length,
      pending: byStatus.scheduled + byStatus.queued,
      completed: byStatus.completed,
      failed: byStatus.failed,
      running: byStatus.running,
      successRate: finished ? Math.round((byStatus.completed / finished) * 1000) / 10 : 0,
      averageProcessingMs: completedDurations.length
        ? Math.round(completedDurations.reduce((sum, duration) => sum + duration, 0) / completedDurations.length)
        : 0,
    },
    byStatus,
    daily,
    upcoming: jobs
      .filter((job) => ['scheduled', 'queued'].includes(job.status))
      .sort((a, b) => new Date(a.runAt) - new Date(b.runAt))
      .slice(0, 5),
  };
}

function persistDemoJobs(jobs) {
  saveDemoJobs(jobs);
  return jobs;
}

export const fetchJobs = createAsyncThunk('jobs/fetch', async (_, { getState }) => {
  if (getState().auth.demo) return readDemoJobs();
  const response = await jobsApi.list();
  return Array.isArray(response.data) ? response.data : response.data.jobs;
});

export const fetchDashboard = createAsyncThunk('jobs/dashboard', async (range = '7', { getState }) => {
  if (getState().auth.demo) return dashboardFromJobs(readDemoJobs(), range);
  const response = await jobsApi.dashboard(range);
  return response.data;
});

export const createJob = createAsyncThunk('jobs/create', async (values, { getState, rejectWithValue }) => {
  try {
    if (getState().auth.demo) {
      const jobs = readDemoJobs();
      const job = createDemoJob(values);
      persistDemoJobs([job, ...jobs]);
      return job;
    }
    const response = await jobsApi.create(values);
    return response.data.job || response.data;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const editJob = createAsyncThunk('jobs/edit', async ({ id, values }, { getState, rejectWithValue }) => {
  try {
    if (getState().auth.demo) {
      const jobs = readDemoJobs().map((job) => job._id === id
        ? { ...job, ...values, runAt: values.runAt || job.runAt, run_at: values.runAt || job.run_at }
        : job);
      persistDemoJobs(jobs);
      const updated = jobs.find((job) => job._id === id);
      if (!updated) throw new Error('Job not found.');
      return updated;
    }
    const response = await jobsApi.update(id, values);
    return response.data.job;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const cancelJob = createAsyncThunk('jobs/cancel', async (id, { getState, rejectWithValue }) => {
  try {
    if (getState().auth.demo) {
      const jobs = readDemoJobs().map((job) => job._id === id && job.status === 'scheduled' ? { ...job, status: 'cancelled' } : job);
      persistDemoJobs(jobs);
      return jobs.find((job) => job._id === id);
    }
    const response = await jobsApi.cancel(id);
    return response.data.job;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const retryJob = createAsyncThunk('jobs/retry', async (id, { getState, rejectWithValue }) => {
  try {
    if (getState().auth.demo) {
      const jobs = readDemoJobs().map((job) => job._id === id && job.status === 'failed'
        ? { ...job, status: 'scheduled', runAt: new Date().toISOString(), run_at: new Date().toISOString(), result: null, completedAt: undefined, startedAt: undefined }
        : job);
      persistDemoJobs(jobs);
      return jobs.find((job) => job._id === id);
    }
    const response = await jobsApi.retry(id);
    return response.data.job;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const deleteJob = createAsyncThunk('jobs/delete', async (id, { getState, rejectWithValue }) => {
  try {
    if (getState().auth.demo) {
      persistDemoJobs(readDemoJobs().filter((job) => job._id !== id));
      return id;
    }
    await jobsApi.remove(id);
    return id;
  } catch (error) {
    return rejectWithValue(error.message);
  }
});

export const tickDemoJobs = createAsyncThunk('jobs/demoTick', async () => {
  const now = Date.now();
  const jobs = readDemoJobs().map((job) => {
    if (['scheduled', 'queued'].includes(job.status) && new Date(job.runAt).getTime() <= now) {
      return { ...job, status: 'running', startedAt: new Date(now).toISOString() };
    }
    if (job.status === 'running' && now - new Date(job.startedAt || now).getTime() >= 1_500) {
      const failed = /fail|error/i.test(job.execution?.url || '');
      const completedAt = new Date(now).toISOString();
      return {
        ...job,
        status: failed ? 'failed' : 'completed',
        completedAt,
        processingDuration: Math.max(300, now - new Date(job.startedAt).getTime()),
        result: failed
          ? { statusCode: 503, error: 'The demo endpoint simulated an HTTP 503 response.' }
          : { statusCode: 200, data: { demo: true, message: 'Simulated request completed.' } },
      };
    }
    return job;
  });
  return persistDemoJobs(jobs);
});

const jobsSlice = createSlice({
  name: 'jobs',
  initialState: {
    items: [],
    dashboard: null,
    range: '7',
    loading: false,
    dashboardLoading: false,
    mutationLoading: false,
    error: null,
  },
  reducers: {
    setDashboardRange(state, action) { state.range = action.payload; },
    clearJobs(state) {
      state.items = [];
      state.dashboard = null;
      state.error = null;
    },
    clearJobsError(state) { state.error = null; },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchJobs.pending, (state) => { state.loading = true; state.error = null; })
      .addCase(fetchJobs.fulfilled, (state, action) => { state.loading = false; state.items = action.payload; })
      .addCase(fetchJobs.rejected, (state, action) => { state.loading = false; state.error = action.error.message; })
      .addCase(fetchDashboard.pending, (state) => { state.dashboardLoading = true; state.error = null; })
      .addCase(fetchDashboard.fulfilled, (state, action) => { state.dashboardLoading = false; state.dashboard = action.payload; })
      .addCase(fetchDashboard.rejected, (state, action) => { state.dashboardLoading = false; state.error = action.error.message; })
      .addCase(createJob.pending, (state) => { state.mutationLoading = true; state.error = null; })
      .addCase(createJob.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.items = [action.payload, ...state.items.filter((job) => job._id !== action.payload._id)];
      })
      .addCase(tickDemoJobs.fulfilled, (state, action) => { state.items = action.payload; })
      .addCase(editJob.fulfilled, (state, action) => { state.items = state.items.map((job) => job._id === action.payload._id ? action.payload : job); })
      .addCase(cancelJob.fulfilled, (state, action) => { state.items = state.items.map((job) => job._id === action.payload._id ? action.payload : job); })
      .addCase(retryJob.fulfilled, (state, action) => { state.items = state.items.map((job) => job._id === action.payload._id ? action.payload : job); })
      .addCase(deleteJob.fulfilled, (state, action) => { state.items = state.items.filter((job) => job._id !== action.payload); })
      .addMatcher(
        (action) => ['jobs/create', 'jobs/edit', 'jobs/cancel', 'jobs/retry', 'jobs/delete'].some((prefix) => action.type === `${prefix}/pending`),
        (state) => { state.mutationLoading = true; state.error = null; },
      )
      .addMatcher(
        (action) => ['jobs/create', 'jobs/edit', 'jobs/cancel', 'jobs/retry', 'jobs/delete'].some((prefix) => action.type === `${prefix}/fulfilled`),
        (state) => { state.mutationLoading = false; },
      )
      .addMatcher(
        (action) => ['jobs/create', 'jobs/edit', 'jobs/cancel', 'jobs/retry', 'jobs/delete'].some((prefix) => action.type === `${prefix}/rejected`),
        (state, action) => {
          state.mutationLoading = false;
          state.error = action.payload || action.error.message;
        },
      );
  },
});

export const { setDashboardRange, clearJobs, clearJobsError } = jobsSlice.actions;
export { dashboardFromJobs };
export default jobsSlice.reducer;
