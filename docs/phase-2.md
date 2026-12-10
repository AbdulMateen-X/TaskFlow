# Phase 2 — Workspaces and projects

## Scope

Authenticated users can create, edit, archive and restore workspaces, switch between their workspaces, invite registered users, accept/decline invitations, manage membership and create, edit, archive and restore projects. Project overview counts describe returned projects. Tasks are not implemented until Phase 3. Archive is reversible; no data is physically deleted by these endpoints.

## Permission matrix

| Action | Owner | Admin | Member |
|---|---|---|---|
| View workspace, members and projects | Yes | Yes | Yes |
| Edit workspace | Yes | Yes | No |
| Create/edit/archive/restore projects | Yes | Yes | No |
| Invite member / cancel member invitation | Yes | Yes | No |
| Invite admin / cancel admin invitation | Yes | No | No |
| Change member/admin roles | Yes | No | No |
| Remove member | Yes | Yes | No |
| Remove admin | Yes | No | No |
| Archive/restore workspace | Yes | No | No |

The creator is the single immutable owner; ownership transfer is outside this phase. Membership applies to all projects within a workspace. There are no per-project custom roles yet. Authorization is enforced by the API independently of UI controls. Non-members receive 404, insufficient roles receive 403. Invite recipient can accept or decline their own invitation; other users cannot. Existing accounts are bound by account ID and normalized email, and invites expire after seven days. Email is not verified during registration in Phase 1: this development-only inbox is not a proof of email ownership. Before public deployment add email verification and address account enumeration; until then use trusted test accounts only.

## Data model

- `workspaces`: name, description, `members` (user reference, role, joinedAt), `invitations` (recipient user reference, email, role, inviter, expiry), archivedAt, timestamps. Up to 100 members and 100 pending invitations. Embedded arrays keep invitation acceptance and membership updates atomic on standalone MongoDB. Expired invites are excluded from inboxes and pruned on new invitations.
- `projects`: workspace reference, name, description, status (`planned`, `active`, `completed`), creator reference, archivedAt, timestamps. Index on workspace, archive state and update time.
- Existing users/sessions and password hashes are unchanged. Workspace archive cancels pending invitations and hides projects; restoring the workspace re-exposes projects not independently archived. Project operations are scoped by workspace ID.

## API

All paths below start `/api/workspaces`; authentication cookies and the Phase 1 JSON/origin guard are required. Mutations use JSON, including `{}` for empty POST/DELETE requests.

| Method | Path | Purpose |
|---|---|---|
| GET | `/` | My active workspaces; `?archived=true` for archived |
| POST | `/` | Create workspace `{name,description}` |
| GET | `/invitations` | My incoming invitations |
| GET/PATCH/DELETE | `/:workspaceId` | Read/update/archive workspace (PATCH `{name,description}`) |
| POST | `/:workspaceId/restore` | Restore workspace |
| GET | `/:workspaceId/members` | Member roster |
| PATCH/DELETE | `/:workspaceId/members/:userId` | Change role `{role}` / remove |
| GET/POST | `/:workspaceId/invitations` | List/send `{email,role}` |
| DELETE | `/:workspaceId/invitations/:invitationId` | Cancel invitation |
| POST | `/:workspaceId/invitations/:invitationId/accept` | Accept invitation |
| DELETE | `/:workspaceId/invitations/:invitationId/decline` | Decline invitation |
| GET/POST | `/:workspaceId/projects` | List/create `{name,description,status}`; archive query supported |
| GET/PATCH/DELETE | `/:workspaceId/projects/:projectId` | Read/update/archive project |
| POST | `/:workspaceId/projects/:projectId/restore` | Restore project |

List endpoints return up to 100 items with `truncated`; pagination is deferred to Phase 3/5. PATCH submits the full editable fields. Project writes check membership at the beginning of the request; strict ordering with simultaneous membership revocation across collections is not guaranteed on standalone MongoDB. This race requires a stronger concurrency design and tests before public deployment. Phase 2 mutation rate limit is per IP and process-local.

## Local acceptance tests

1. Register two separate test accounts (use at least 12-character passwords). Sign in as account A, create a workspace, create a project and edit status. Reload to verify persistence.
2. Members tab: invite B as member. Use an incognito window or second browser profile to sign in as B. Open Invitations, accept. Confirm B sees the workspace/project but cannot edit projects or roles.
3. A promotes B to admin; B refreshes the workspace and can create/edit projects but cannot remove the owner, invite admins or archive the workspace.
4. A removes B; B refreshes and can no longer open the workspace, including a saved project URL.
5. A archives/restores a project; verify active/archived lists. A archives/restores the workspace; verify its non-archived projects return.
6. Verify declined/cancelled invitations cannot be accepted. Check an unrelated account cannot read the workspace by direct URL.

Run `npm test`, `npm run build`, and `npm run test:integration` with `TEST_MONGODB_URI` set to a local MongoDB instance. The integration suites use and drop separate random test databases, not the application database.
