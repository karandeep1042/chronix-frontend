# Chronix

Chronix is a job scheduler dashboard for creating, scheduling, and monitoring HTTP jobs. The React app uses Redux Toolkit async thunks for account, profile, job, and analytics requests. Its interactive demo stores sample jobs in the browser and simulates outcomes locally; demo requests are never sent to their displayed URLs.

## Run locally

1. Start MongoDB and Redis for the backend.
2. In `backend/.env`, configure `MONGO_URI`, `REDIS_URL`, and a private `JWT_SECRET` (at least 32 random bytes). Keep this file out of source control.
3. From `backend`, run `npm install` and `npm start`. The API listens on port 5000; the combined server also starts the scheduler and workers.
4. From `chronix`, run `npm install` and `npm run dev`. Vite proxies `/api` and `/jobs` to the backend.

To run the API as a separate process, use `npm run start:api`; run the scheduler and worker processes separately as well if your deployment uses the split services.

## Included pages and capabilities

- Sign in and account creation with bcrypt-hashed passwords and an HTTP-only JWT session cookie.
- Dashboard analytics, status distribution, upcoming jobs, and live refresh.
- Job creation (immediate or scheduled), editing, cancellation, retry, deletion, filtering, and execution timeline.
- Profile, password, time zone, and time-format settings.
- Local interactive demo mode with persisted sample jobs and simulated success/failure states.

The backend exposes account endpoints under `/api/auth` and authenticated, per-user job endpoints under `/jobs`. Set `FRONTEND_ORIGIN` when the frontend is served from a different origin.
