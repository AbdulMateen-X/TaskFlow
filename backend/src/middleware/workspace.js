import { Workspace } from '../models/Workspace.js';
import { AppError } from '../utils/errors.js';
import { isId, roles } from '../utils/permissions.js';
export function id(value) { if (!isId(value)) throw new AppError(404, 'Resource not found'); return value; }
export const accessWorkspace = (allowed = roles, archived = false) => async (req, res, next) => {
  const workspace = await Workspace.findOne({ _id: id(req.params.workspaceId), ...(archived ? {} : { archivedAt: null }), 'members.user': req.user._id });
  if (!workspace) throw new AppError(404, 'Workspace not found');
  const role = workspace.members.find(m => m.user.equals(req.user._id)).role;
  if (!allowed.includes(role)) throw new AppError(403, 'You do not have permission for this action');
  req.collabWorkspace = String(workspace._id); req.workspace = workspace; req.workspaceRole = role; next();
};
export const actorFilter = req => ({ _id: req.workspace._id, archivedAt: null, members: { $elemMatch: { user: req.user._id, role: req.workspaceRole } } });
