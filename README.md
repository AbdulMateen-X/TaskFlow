# TaskFlow

**Collaborative project management and team coordination, built with the MERN stack.**

TaskFlow is a full-stack web application for organizing shared workspaces, managing projects, assigning tasks, and tracking progress. It combines a Kanban interface with role-based permissions, real-time collaboration, and project analytics.

## Features

- **Account management:** registration, login, logout, password reset, and revocable login sessions.
- **Workspaces and projects:** workspace switching, member invitations, project management, and reversible archiving.
- **Task management:** assignments, priorities, deadlines, labels, subtasks, search, filtering, pagination, and personal task views.
- **Kanban boards:** drag-and-drop task status changes, with a list view and a status control as alternatives.
- **Collaboration:** Socket.IO updates, task comments, in-app notifications, activity history, attachments, and online presence.
- **Analytics:** task completion, priority distribution, overdue work, and role-restricted team workload reports.
- **Interface:** responsive layouts and persistent light, dark, and system theme preferences.
- **Engineering:** input validation, request logging, rate limiting, database indexes, optional Redis caching and BullMQ email jobs, and automated test suites.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | JavaScript, React, React Router, Vite, CSS, Fetch API |
| Backend | Node.js, Express, REST APIs |
| Database | MongoDB, Mongoose |
| Authentication and security | JWT, HttpOnly cookies, bcryptjs, Zod, Helmet, role-based access control |
| Real-time communication | Socket.IO |
| Optional infrastructure | Redis, ioredis, BullMQ, Nodemailer/SMTP |
| Testing | Node.js test runner, Supertest, Playwright |

## Architecture

```mermaid
flowchart TD
    Client[React frontend] <-->|HTTP / JSON and Socket.IO| API[Express backend]
    API --> Logic[Routes, middleware and services]
    Logic --> DB[(MongoDB)]
    Logic -. Optional analytics cache .-> Redis[(Redis)]
    Logic -. Optional email jobs .-> Queue[BullMQ]
    Queue --> Redis
    Queue --> Mail[Nodemailer / SMTP]
```

The application is organized as a modular monolith with npm workspaces for the frontend and backend. MongoDB is the persistent data store; Redis and SMTP are optional for local development. Vite proxies API and Socket.IO requests to Express during development.

### Roles

| Role | Responsibilities |
| --- | --- |
| Owner | Workspace settings, member roles, invitations, project and task management |
| Admin | Project and task management, permitted member and invitation operations |
| Member | View workspace projects and tasks, participate in discussions, update assigned task progress |

## Getting started

### Prerequisites

- Node.js **22.12 or later** and npm (a supported Node.js LTS release is recommended).
- Git, if cloning the repository.
- A running MongoDB Community Server or a MongoDB Atlas connection.
- Redis and SMTP are optional. MongoDB Compass is an optional database viewer.

### Local setup (Windows PowerShell)

1. Clone the repository and enter its directory (replace the URL if the repository is hosted elsewhere):

   ```powershell
   git clone https://github.com/sabiaamin/TaskFlow.git
   cd TaskFlow
   npm ci
   ```

   If a lockfile is not yet present, use `npm install` to generate it. Commit the resulting root `package-lock.json` alongside the package manifests. If npm flags an unapproved esbuild install script, review it with `npm install-scripts ls` and, on npm versions supporting this command, approve the expected esbuild script with `npm install-scripts approve esbuild` followed by `npm rebuild esbuild`.

2. Make sure MongoDB is running. For a standard Windows service installation:

   ```powershell
   Get-Service MongoDB
   ```

3. Create the local environment file if it does not already exist, then generate a secret:

   ```powershell
   if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
   node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
   ```

4. Edit `backend/.env`. Replace the JWT placeholder with the generated secret and keep the following local settings (retain the other template variables):

   ```dotenv
   NODE_ENV=development
   PORT=4000
   MONGODB_URI=mongodb://127.0.0.1:27017/taskflow
   APP_ORIGIN=http://localhost:5173
   JWT_SECRET=YOUR_GENERATED_SECRET
   REDIS_URL=
   ```

   Never commit `.env` or share actual credentials. Use a separate development database and keep local database access restricted to localhost. To use Atlas instead, set `MONGODB_URI` to the appropriate private connection string.

5. Start the application from the project root:

   ```powershell
   npm run dev
   ```

   - Frontend: <http://localhost:5173>
   - API: <http://localhost:4000/api/health>

   Register an account, create a workspace and a project, then add tasks. For multi-user testing, register a second account in a separate browser profile or incognito window, invite it to the workspace, and accept the invitation.

   Password reset can be tested locally using `DEV_RESET_LOG=true` from the sample configuration: the reset link is printed in the API terminal. Actual email delivery requires SMTP. Never enable reset-link logging in production.

### Optional Redis and email

Leave `REDIS_URL` blank for MongoDB-only development. To enable the analytics cache, set `REDIS_URL` to a reachable Redis instance (for example, `redis://127.0.0.1:6379`) and restart the application. BullMQ notification email processing additionally requires SMTP configuration. Configure SMTP using the variables in `backend/.env.example` and disable development reset-link logging when using SMTP. See [optional infrastructure details](docs/phase-5.md).

## Testing and verification

Run the following commands from the project root:

```powershell
npm audit
npm test
npm run build
```

For database-backed API integration tests, use a local development MongoDB instance:

```powershell
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
npm run test:integration
```

For browser regression tests:

```powershell
npx playwright install chromium
$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"
npm run test:e2e
```

The browser suite uses separate ports (4001 and 4174) and a temporary test database. Ensure those ports are free. Do not run integration tests against a production database.

Other available commands:

| Command | Purpose |
| --- | --- |
| `npm run test:coverage` | Unit-test coverage report |
| `npm run test:redis` | Optional Redis/BullMQ integration tests (requires test MongoDB and Redis configuration) |
| `npm run benchmark` | Authenticated local analytics API benchmark (requires test-account configuration) |

The codebase contains 34 unit tests, API integration tests, and browser regression scenarios. Unit tests passed during development; the full integration, browser, dependency audit, and optional infrastructure checks should be run in the target environment. No measured performance improvement is claimed. See [verification notes](docs/verification.md) for the recorded checks and limitations.

## Project structure

```text
TaskFlow/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── utils/
│   │   ├── app.js
│   │   └── server.js
│   ├── test/
│   ├── scripts/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── lib/
│   │   ├── pages/
│   │   └── styles.css
│   ├── index.html
│   ├── vite.config.js
│   └── package.json
├── docs/
├── e2e/
├── playwright.config.mjs
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

## Current status and limitations

TaskFlow is a local-development project; public cloud deployment is not configured. In-app invitations require existing accounts. Attachments are limited to 1 MiB each and are not malware-scanned. Redis caching and background email jobs are optional; live operation currently targets a single backend instance. Email ownership verification, stronger cross-document concurrency guarantees, and comprehensive runtime security verification are outstanding before public deployment.
