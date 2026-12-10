# Phase 1 architecture and API contract

## Design decisions

- Same-origin SPA/API: Vite proxy for local development, Express serves compiled SPA in production. No cross-origin cookie configuration required.
- Modular monolith: auth routes validate inputs, auth service handles business logic, Mongoose models persist user and session state.
- JWT stored in HttpOnly, SameSite=Lax cookies, Secure and __Host- prefixed in production. Session documents allow immediate revocation on logout. The JWT is not stored in localStorage. A password reset increments a user's authVersion, invalidating older sessions. Expired session documents are removed by MongoDB TTL (not necessarily immediately); expiry is explicitly checked on requests.
- Passwords are bcrypt hashes (cost 12), with the 72-byte limit enforced. Password-reset tokens are generated using crypto.randomBytes, stored as SHA-256 hashes, expire after 30 minutes and are atomically consumed. The reset link uses a URL fragment to avoid sending the token to the web server in navigation URLs.
- Origin verification and JSON-only mutations protect against ordinary cross-site form submissions; API does not enable CORS. Helmet supplies response security headers. Local rate limits are applied to registration, login and reset routes. Email verification, per-account throttling, distributed limits, and full security auditing remain future work.
- RBAC will be workspace-scoped, not a global user role. Only authenticated-user authorization is implemented now; membership-specific policies begin in Phase 2.
- CSS and native Fetch keep the initial dependency count small. Additional libraries will be introduced only when their features are needed.

## API

Base path `/api/auth`; all mutation requests require `Content-Type: application/json`. Use the session cookie returned by register/login. Response errors have shape `{ "error": { "message": "...", "details": [{ "field": "...", "message": "..." }] } }`; details are optional.

| Method | Endpoint | Input | Success |
|---|---|---|---|
| GET | `/api/health` | none | 200 `{status:"ok"}` or 503 |
| POST | `/register` | name, email, password | 201 `{user}` + cookie |
| POST | `/login` | email, password | 200 `{user}` + cookie |
| POST | `/logout` | `{}` | 204; session revoked, cookie cleared |
| GET | `/me` | session cookie | 200 `{user}` or 401 |
| POST | `/forgot-password` | email | 200 generic `{message}` |
| POST | `/reset-password` | token, password | 200 `{message}`; old sessions invalidated |

Public user fields: id, name, email, createdAt. Never returns passwordHash, resetHash or authVersion.

## Data models

- `users`: name, normalized unique email, passwordHash, authVersion, resetHash/resetExpires (optional), timestamps.
- `sessions`: user reference, authVersion, expiresAt (TTL index), timestamps.

Future: workspaces, memberships, invitations, projects, tasks, comments, activity logs and notifications.
