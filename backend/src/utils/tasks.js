export const taskStatuses = ['todo', 'in_progress', 'done'];
export const taskPriorities = ['low', 'medium', 'high', 'urgent'];
export const canUpdateProgress = (role, assignee, user) => ['owner','admin'].includes(role) || (role === 'member' && assignee != null && String(assignee) === String(user));
export const literalSearch = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === value && value >= '1900-01-01';
}
export function pagination(page, limit) { return { skip: (page-1)*limit, limit }; }
