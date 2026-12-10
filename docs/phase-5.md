# Phase 5 — Analytics, performance and scalability

## Features
- Workspace > Analytics and Project > Project analytics. Active scope only: archived tasks/projects/workspaces excluded.
- Current totals, task status, completion rate (done / non-archived tasks, rounded), priority distribution, project statuses, overdue and due-today open tasks. Deadlines are date-only and compared using UTC dates. No current assignee includes missing assignees and former members, including completed tasks.
- Owners/admins see a team workload table (current assignments, not historical productivity). Members see aggregate data only. No client-supplied member ID, role or query expressions. Each request checks the live session, membership and project scope before cache access.
- MongoDB server-side aggregation, bounded group cardinality (3 statuses, 4 priorities, at most current members + unassigned), maxTimeMS 8s per aggregation and two new compound indexes. Index effectiveness is not yet benchmarked. Rate limit: 60 analytics reads per authenticated user/minute, process-local.
- Optional Redis cache: versioned per workspace/scope/date/current membership, 30-second default TTL, successful mutations invalidate all workspace scopes after response, then publish live update. Concurrent old computations cannot populate new version keys. Brief stale reads possible around mutations or Redis outages; no authorization decisions cached. Redis disabled or unavailable at startup => ordinary MongoDB queries.
- Optional BullMQ worker for notification email when Redis AND SMTP configured. Jobs carry notification IDs only, worker verifies recipient's current scope before delivery. Three attempts, exponential backoff, retention bounded by age/count. In-app notifications stay in MongoDB. SMTP-free local mode does not enqueue email; reset email remains direct. If queue fails to initialize, direct best-effort notification mail is used; enqueue failures logged (no fallback after an uncertain enqueue to avoid obvious duplicates).
- Background processing is not a transactional outbox: a process crash before enqueue may lose an email; retries may duplicate delivery; check worker logs. No multi-server Socket.IO adapter, distributed rate limiting, or proven scale-out claim.

## API
`GET /api/workspaces/:workspaceId/analytics`
`GET /api/workspaces/:workspaceId/projects/:projectId/analytics`
Both return `total`, `todo`, `in_progress`, `done`, `completionRate`, `overdue`, `dueToday`, `unassigned`, `priorities`, `projects`, `asOfDate`, `calculatedAt`, `cache`. Managers additionally get `team` with `userId`, `name`, `open`, `done`, `overdue`. Cache status also appears as `X-TaskFlow-Cache`; no browser caching. Workspace or project inaccessible => 404; unauthenticated => 401.

## Local development (default)
Keep the existing backend/.env. Do not set REDIS_URL. MongoDB remains the only required database. New npm dependencies are ioredis and bullmq; install them with `npm install`. Root ws override 8.23.2 preserves the Phase 4 user audit remediation. Audit again after installing. If esbuild install script approval is reset by replacing package.json, approve and rebuild esbuild as before.

## Enable Redis (optional)
For a disposable local Redis instance, if Docker Desktop is installed and running:

```powershell
docker run --name taskflow-redis -p 127.0.0.1:6379:6379 -d redis:7-alpine redis-server --maxmemory-policy noeviction
```

Add to existing `backend/.env` (never overwrite JWT_SECRET):

```env
REDIS_URL=redis://127.0.0.1:6379
ANALYTICS_CACHE_TTL=30
```

Restart app. The server logs whether cache and email queue are enabled; the analytics page shows hit/miss/disabled/bypass. For development, Redis is bound to loopback; production requires private networking, authentication, persistence, memory monitoring, and noeviction for BullMQ. Configure SMTP only if email is desired. Stop Redis or remove REDIS_URL to return to MongoDB-only mode (restart required to reconnect if Redis was unavailable at boot). Redis optional integration test (uses fake mail, isolated test data; no real delivery):

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
$env:TEST_REDIS_URL = "redis://127.0.0.1:6379"
npm run test:redis
```

Use only disposable test services. The test deletes only its own randomly named database and queue; cache entries expire.

## Local performance benchmark
Start TaskFlow, create a test user and workspace with representative tasks. Copy the workspace ID from the URL. In a second PowerShell, use disposable credentials, not a personal account:

```powershell
$env:BENCHMARK_EMAIL = "benchmark@example.com"
$env:BENCHMARK_PASSWORD = "YOUR_TEST_ACCOUNT_PASSWORD"
$env:BENCHMARK_WORKSPACE_ID = "YOUR_24_CHARACTER_WORKSPACE_ID"
$env:BENCHMARK_REQUESTS = "20"
$env:BENCHMARK_CONCURRENCY = "2"
npm run benchmark
Remove-Item Env:BENCHMARK_PASSWORD
```

Optionally set BENCHMARK_PROJECT_ID to measure one project. The script logs in, sends bounded authenticated GETs to local backend only, reports success count, status distribution, cache hits/misses, p50/p95 latency and throughput, then logs out. It does not mutate task data. Compare the same workspace and settings with Redis off and on, after restarting backend and respecting 60 reads/minute rate limit. Results vary with hardware and dataset size. No performance gain has been measured here; no load-test claim. A built-in Node benchmark is used instead of requiring k6 installation.

## Acceptance checks
1. Create 3 tasks: two open, one done. Give one open task a past deadline. Expect total 3, 33% completion, overdue 1.
2. Archive a task and a project; verify their data is excluded. Restore and verify counts.
3. Open analytics as an ordinary member, verify no team table. Remove membership, verify access denied.
4. Update task status in the other browser, confirm live analytics update without refreshing (short cache lag allowed if enabled).
5. With Redis running and enabled, reload analytics twice, verify miss then hit; mutate task and verify fresh calculation. With Redis off and config unset, analytics still works.
6. Run the automated integration suite, optional Redis test and benchmark; do not claim performance improvement until results exist.
