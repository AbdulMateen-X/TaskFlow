# Phase 4 — Real-time collaboration

## Architecture
Socket.IO uses same-origin WebSocket connections through the Vite proxy. The server validates the existing signed HttpOnly cookie, origin, database session and auth version. A successful authorized REST mutation triggers a scoped invalidation event; the client reloads the relevant REST data. Events never contain comments, file contents or task details. The server checks the current workspace membership before delivery and rechecks each recipient's session. Explicit recipients receive invitations and removal invalidations. Presence checks connected authenticated accounts (refreshed every 15 seconds while viewing Members). Reconnect refreshes data. No client socket mutation endpoints exist. This is a single-server implementation; use a distributed adapter and durable delivery before horizontally scaling.

## New resources
- `comments`, `activities`, `notifications`, `attachments` collections. All are associated with a workspace, project, task and actor. Existing data is retained; no migration required. Historical task events before Phase 4 are not reconstructed.
- `GET /api/workspaces/:workspaceId/presence` — current online member IDs.
- `GET /api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId/collaboration` — latest 100 comments, latest 100 activity events, up to 20 attachments (metadata only).
- `POST .../collaboration/comments` — `{body}` (1–2000 characters).
- `DELETE .../collaboration/comments/:itemId` — remove by author or workspace manager.
- `POST .../collaboration/attachments` — `{name,data}` where data is canonical base64 (1 MiB decoded max, 20 per task nominal cap). File contents stored as MongoDB binary, not inline in task records. No path is used. Downloads require authorization and use attachment/octet-stream headers. Only upload trusted files; malware scanning is not implemented.
- `GET|DELETE .../collaboration/attachments/:itemId` — authorized download/removal; deletion by uploader or manager.
- `GET /api/notifications` — latest 100 visible notifications and total visible unread count. Notifications are only visible to recipient while task/project/workspace are active and membership remains valid.
- `PATCH /api/notifications/:notificationId/read` and `POST /api/notifications/read-all` — mark recipient's own notifications read.

All active workspace members can read/comment/upload on active tasks, with removal restricted to author/uploader or owner/admin. Existing task progress and assignment permissions unchanged. In-app notifications for newly assigned tasks, reassignment, status changes, comments and attachments target the relevant assignee/creator except actor. SMTP notification delivery is optional and uses existing SMTP config; it is best effort, no email when SMTP is disabled. Invitations remain in-app.

## Verification on Windows
1. Keep backend/.env unchanged and local MongoDB running. Extract cumulative ZIP, run npm install, npm audit, npm test, npm run build.
2. `$env:TEST_MONGODB_URI = "mongodb://127.0.0.1:27017"` then `npm run test:integration`. This uses randomly named test databases and exercises REST and WebSocket integration; not the real database.
3. Start `npm run dev`; normal Chrome owner, Incognito member. Both should show Live connected. Invite/accept if not already members. Create/open same project in both. Assign a task to member and check their My tasks and Notifications without reload. Move task as assignee; owner board updates. Open Discussion & files in both, post comment; other account receives updated discussion. Upload a small trusted file; download as member, verify contents. Inspect Activity. Mark notification read. Check Members tab for presence, allow 15 seconds for update after disconnect. Remove member and verify REST access revoked and live task events no longer delivered. Refresh after reconnect.

## Limits and follow-up
- Socket messages are best effort, not durable. SMTP and collaboration records are best effort after task changes, not transactional. Existing cross-document race limitations remain; attachment count is checked before insert and is not a strict concurrent quota. Public deployment needs stronger concurrency controls, quota/retention policies, malware scanning or restricted object storage, email ownership verification and load testing.
- Presence is approximate (socket connectivity, not human attention). No cloud services required locally. Older comments/activity beyond displayed limits retained but no older-history UI yet.
- No registry access or running MongoDB in build environment; integration tests and browser verification are included but not executed here. No dependency lockfile bundled; retain your existing lockfile and run npm install/audit to update it. Socket.IO and its client are new dependencies.
