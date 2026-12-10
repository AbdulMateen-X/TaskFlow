# Phase 3 — Tasks and Kanban (v0.3.0)

## Scope and permissions

A project belongs to a workspace; tasks belong to one active project and workspace. Owner/admin can create, edit, assign, archive and restore tasks, and change any task's progress. Members can view all tasks in their active workspace, and change status or check off subtasks only on tasks currently assigned to them. All other changes require manager access. The API enforces these rules, not just the frontend. My tasks includes active assignments across the user's active projects and workspaces only.

Tasks have a title, description, status (To do / In progress / Done), priority (Low / Medium / High / Urgent), one optional assignee, date-only deadline, up to 10 labels, up to 20 checklist subtasks, timestamps, creator, archive timestamp and integer revision. Task removal is reversible archiving. Archived parent projects/workspaces hide tasks without deleting them; restoring a parent makes its non-archived tasks available again. If a member is removed, existing tasks retain the old assignee for history and display Former member until reassigned; that user loses workspace access. Subtasks are checklists, not independent tasks with assignments. Kanban drag-and-drop changes status, not arbitrary within-column ordering. Each column is paginated independently; the selected sort controls ordering. The Move to selector provides keyboard/mobile access.

No new dependencies: HTML drag-and-drop, React state/hooks, native Fetch, Express, MongoDB, Mongoose, Zod and existing security middleware. React Router adds My tasks. No realtime synchronization yet; use Refresh tasks or reload to see another user's changes. Task edits, progress and archive/restore use a revision compare-and-set; stale revisions produce HTTP 409. Authorization checks across workspace/project/task documents are not one atomic operation on standalone MongoDB; a role removal/parent archive racing an already authorized request can allow that in-flight mutation. Stronger cross-document concurrency and production controls remain for later phases. Email verification remains outstanding from Phase 2.

## API

All endpoints require a valid session. Mutations use JSON and the same-origin protection from Phase 1. Let `T` = `/api/workspaces/:workspaceId/projects/:projectId/tasks`.

| Method | Route | Role / action |
|---|---|---|
| GET | T | Member or higher: paginated tasks |
| POST | T | Owner/admin: create task |
| GET | T/:taskId | Member or higher: active task detail |
| PATCH | T/:taskId | Owner/admin: replace editable fields, with revision |
| PATCH | T/:taskId/status | Owner/admin or assigned member: `{status,revision}` |
| PATCH | T/:taskId/subtasks/:subtaskId | Owner/admin or assigned member: `{done,revision}` |
| DELETE | T/:taskId | Owner/admin: archive, `{revision}` |
| POST | T/:taskId/restore | Owner/admin: restore, `{revision}` |
| GET | /api/tasks/mine | Current user's active assignments, paginated |

Create/edit fields: `title` (2–140 chars), `description` (max 2000), `status` (`todo`, `in_progress`, `done`), `priority` (`low`, `medium`, `high`, `urgent`), `assignee` (current workspace member ObjectId string or null), `dueDate` (valid YYYY-MM-DD or null), `labels` (10 max, 30 chars each), `subtasks` (20 max, `{id?, title, done}`; title max 120). Edits also require the returned `revision`; send all editable fields. Existing subtask IDs must belong to the task. Server deduplicates exact labels. Queries: `q` literal case-insensitive title/description/label search (100 chars), `status`, `priority`, `assignee` (ID or `unassigned`), `archived` (`true` or `false`), `sort` (`updated`, `created`, `due` with null first, `title`), `page` (1–10000), `limit` (1–50). Personal tasks disallow archived/assignee overrides. List responses include tasks,total,page,limit. Personal task rows include projectName/workspaceName. Indexes support project/status and personal assignment lookups; unanchored literal search and nondefault sorts can still scan, and no benchmarks are claimed.

## Manual acceptance tests

1. Sign in as workspace owner; create/open a project; create a task with priority, deadline, assignee, labels and subtasks.
2. Edit all fields, reload and confirm persistence. Search for the title/label; filter by priority/assignee; switch to list view and test sorting. Add enough tasks to verify pagination if desired.
3. Drag from To do into In progress, then use Move to for Done; reload and confirm status persists.
4. In an incognito window sign in as invited member; open My tasks; confirm assigned task appears. Change status and check off a subtask; refresh owner's board to see changes. Verify a member cannot edit task details/archive/create, or move unassigned/other users' tasks.
5. Archive/restore a task as owner; confirm it disappears from active board and My tasks and returns after restoration. Archive/restore parent project and confirm personal list filters it out and then includes it again.
6. Open same task for edit in both authorized sessions; save one, then the other, and verify conflict instead of silently replacing newer data. Refresh and retry with current data.
7. Run `npm test`, `npm run build`, and integration commands from README. Inspect the `tasks` collection in Compass if desired.
