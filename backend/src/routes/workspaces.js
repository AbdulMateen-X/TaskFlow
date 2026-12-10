import { analyticsHandler, analyticsLimit } from './analytics.js';
import { taskRouter } from './tasks.js';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { Workspace } from '../models/Workspace.js';
import { Project } from '../models/Project.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { accessWorkspace, actorFilter, id } from '../middleware/workspace.js';
import { AppError } from '../utils/errors.js';
import { canInvite, canChangeRole, canRemove, managers } from '../utils/permissions.js';
import { normalizeEmail } from '../utils/security.js';
const workspaceSchema = z.object({ name: z.string().trim().min(2).max(80), description: z.string().trim().max(500).default('') }).strict();
const projectSchema = z.object({ name: z.string().trim().min(2).max(100), description: z.string().trim().max(1000).default(''), status: z.enum(['planned','active','completed']).default('planned') }).strict();
const roleSchema = z.object({ role: z.enum(['admin','member']) }).strict();
const inviteSchema = roleSchema.extend({ email: z.string().trim().max(254).email().transform(normalizeEmail) });
const conflict = () => new AppError(409, 'The workspace changed, the limit was reached, or this action is no longer available. Refresh and try again.');
const denied = () => new AppError(403, 'You do not have permission for this action');
const dto = (w, userId) => ({ id: String(w._id), name: w.name, description: w.description, role: w.members.find(m => String(m.user) === String(userId))?.role, memberCount: w.members.length, archivedAt: w.archivedAt, createdAt: w.createdAt, updatedAt: w.updatedAt });
const projectDto = p => ({ id: String(p._id), workspaceId: String(p.workspace), name: p.name, description: p.description, status: p.status, createdBy: String(p.createdBy), archivedAt: p.archivedAt, createdAt: p.createdAt, updatedAt: p.updatedAt });
const inviteDto = i => ({ id: String(i._id), email: i.email, role: i.role, expiresAt: i.expiresAt });
const active = accessWorkspace();
const manage = accessWorkspace(managers);
const owner = accessWorkspace(['owner']);
const changed = async (filter, update, options = {}) => { const result = await Workspace.findOneAndUpdate(filter, update, { returnDocument: 'after', runValidators: true, ...options }); if (!result) throw conflict(); return result; };
export function workspaceRouter(config) {
  const r = Router();
  r.use(requireAuth(config), (req,res,next) => { res.set('Cache-Control','no-store'); next(); });
  const mutations = rateLimit({ windowMs: 60000, limit: 60, standardHeaders: 'draft-7', legacyHeaders: false, message: { error: { message: 'Too many changes. Try again shortly.' } } });
  r.use((req,res,next) => ['GET','HEAD','OPTIONS'].includes(req.method) ? next() : mutations(req,res,next));
  r.get('/', async (req,res) => {
    const workspaces = await Workspace.find({ 'members.user': req.user._id, ...(req.query.archived === 'true' ? { archivedAt: { $ne: null } } : { archivedAt: null }) }).sort({ updatedAt: -1 }).limit(101);
    res.json({ workspaces: workspaces.slice(0,100).map(w => dto(w,req.user._id)), truncated: workspaces.length > 100 });
  });
  r.post('/', validate(workspaceSchema), async (req,res) => {
    const w = await Workspace.create({ ...req.input, members: [{ user: req.user._id, role: 'owner' }] }); req.collabWorkspace=String(w._id);res.status(201).json({ workspace: dto(w,req.user._id) });
  });
  // Invitations bind to an existing account ID; email ownership verification is deferred.
  r.get('/invitations', async (req,res) => {
    const now = new Date();
    const ws = await Workspace.find({ archivedAt: null, invitations: { $elemMatch: { user: req.user._id, email: req.user.email, expiresAt: { $gt: now } } }, 'members.user': { $ne: req.user._id } }).limit(101);
    res.json({ invitations: ws.slice(0,100).flatMap(w => w.invitations.filter(i => i.user.equals(req.user._id) && i.email === req.user.email && i.expiresAt > now).map(i => ({ ...inviteDto(i), workspaceId: String(w._id), workspaceName: w.name }))), truncated: ws.length > 100 });
  });
  r.post('/:workspaceId/invitations/:invitationId/accept', async (req,res) => {
    const wid = id(req.params.workspaceId), iid = id(req.params.invitationId), now = new Date();
    const match = { _id: iid, user: req.user._id, email: req.user.email, expiresAt: { $gt: now } };
    const w = await Workspace.findOne({ _id: wid, archivedAt: null, invitations: { $elemMatch: match } });
    if (!w) throw new AppError(404, 'Invitation not found or expired');
    const invite = w.invitations.id(iid);
    const result = await changed({ _id: wid, archivedAt: null, 'members.user': { $ne: req.user._id }, 'members.99': { $exists: false }, invitations: { $elemMatch: { ...match, role: invite.role } } }, { $pull: { invitations: { _id: iid } }, $push: { members: { user: req.user._id, role: invite.role, joinedAt: now } } });
    req.collabWorkspace=wid;res.json({ workspace: dto(result,req.user._id) });
  });
  r.delete('/:workspaceId/invitations/:invitationId/decline', async (req,res) => {
    const iid = id(req.params.invitationId);
    await changed({ _id: id(req.params.workspaceId), archivedAt: null, invitations: { $elemMatch: { _id: iid, user: req.user._id, email: req.user.email } } }, { $pull: { invitations: { _id: iid, user: req.user._id, email: req.user.email } } }); req.collabWorkspace=req.params.workspaceId;req.collabTargets=[String(req.user._id)];res.status(204).end();
  });
  r.get('/:workspaceId', active, (req,res) => res.json({ workspace: dto(req.workspace,req.user._id) }));
  r.patch('/:workspaceId', manage, validate(workspaceSchema), async (req,res) => res.json({ workspace: dto(await changed(actorFilter(req), { $set: req.input }),req.user._id) }));
  r.delete('/:workspaceId', owner, async (req,res) => { await changed(actorFilter(req), { $set: { archivedAt: new Date(), invitations: [] } }); res.status(204).end(); });
  r.post('/:workspaceId/restore', accessWorkspace(['owner'], true), async (req,res) => {
    const result = await changed({ ...actorFilter(req), archivedAt: { $ne: null } }, { $set: { archivedAt: null } }); res.json({ workspace: dto(result,req.user._id) });
  });
  r.get('/:workspaceId/presence',active,async(req,res)=>{const ids=req.workspace.members.map(m=>m.user);res.json({online:await req.app.locals.collab.hub?.presence(ids)||[]});});
  r.get('/:workspaceId/members', active, async (req,res) => {
    const users = await User.find({ _id: { $in: req.workspace.members.map(m=>m.user) } }).select('name email');
    const byId = new Map(users.map(u=>[String(u._id),u]));
    res.json({ members: req.workspace.members.map(m=>({ id: String(m.user), name: byId.get(String(m.user))?.name || 'Unknown user', email: byId.get(String(m.user))?.email, role: m.role, joinedAt: m.joinedAt })) });
  });
  r.patch('/:workspaceId/members/:userId', owner, validate(roleSchema), async (req,res) => {
    const target = id(req.params.userId), member = req.workspace.members.find(m=>m.user.equals(target));
    if (!member) throw new AppError(404,'Member not found'); if (!canChangeRole(req.workspaceRole, member.role,req.input.role)) throw denied();
    await changed({ ...actorFilter(req), $and: [{ members: { $elemMatch: { user: target, role: member.role } } }] }, { $set: { 'members.$[target].role': req.input.role } }, { arrayFilters: [{ 'target.user': target, 'target.role': member.role }] });
    res.status(204).end();
  });
  r.delete('/:workspaceId/members/:userId', manage, async (req,res) => {
    const target = id(req.params.userId), member = req.workspace.members.find(m=>m.user.equals(target));
    if (!member) throw new AppError(404,'Member not found'); if (!canRemove(req.workspaceRole,member.role)) throw denied();
    await changed({ ...actorFilter(req), $and: [{ members: { $elemMatch: { user: target, role: member.role } } }] }, { $pull: { members: { user: target, role: member.role } } }); req.collabTargets=[target];res.status(204).end();
  });
  r.get('/:workspaceId/invitations', manage, (req,res) => res.json({ invitations: req.workspace.invitations.filter(i=>i.expiresAt > new Date()).map(inviteDto) }));
  r.post('/:workspaceId/invitations', manage, validate(inviteSchema), async (req,res) => {
    if (!canInvite(req.workspaceRole,req.input.role)) throw denied();
    const existing = await User.findOne({ email: req.input.email }).select('_id');
    if (!existing) throw new AppError(400, 'Invite an existing TaskFlow account');
    if (req.workspace.members.some(m=>m.user.equals(existing._id))) throw new AppError(409,'This account is already a member');
    await Workspace.updateOne(actorFilter(req), { $pull: { invitations: { expiresAt: { $lte: new Date() } } } });
    const result = await changed({ ...actorFilter(req), 'members.user': { $ne: existing._id }, 'invitations.email': { $ne: req.input.email }, 'invitations.99': { $exists: false } }, { $push: { invitations: { ...req.input, user: existing._id, invitedBy: req.user._id, expiresAt: new Date(Date.now()+7*86400000) } } });
    req.collabTargets=[String(existing._id)];res.status(201).json({ invitation: inviteDto(result.invitations.find(i=>i.email===req.input.email)) });
  });
  r.delete('/:workspaceId/invitations/:invitationId', manage, async (req,res) => {
    const iid = id(req.params.invitationId), invite = req.workspace.invitations.id(iid);
    if (!invite) throw new AppError(404,'Invitation not found'); if (!canInvite(req.workspaceRole,invite.role)) throw denied();
    await changed({ ...actorFilter(req), invitations: { $elemMatch: { _id: iid, role: invite.role } } }, { $pull: { invitations: { _id: iid } } }); req.collabTargets=[String(invite.user)];res.status(204).end();
  });
  r.get('/:workspaceId/analytics', active, analyticsLimit, analyticsHandler);
  r.get('/:workspaceId/projects/:projectId/analytics', active, analyticsLimit, analyticsHandler);
  r.get('/:workspaceId/projects', active, async (req,res) => {
    const ps = await Project.find({ workspace: req.workspace._id, ...(req.query.archived === 'true' ? { archivedAt: { $ne: null } } : { archivedAt: null }) }).sort({ updatedAt: -1 }).limit(101);
    res.json({ projects: ps.slice(0,100).map(projectDto), truncated: ps.length > 100 });
  });
  r.post('/:workspaceId/projects', manage, validate(projectSchema), async (req,res) => { const p = await Project.create({ ...req.input, workspace: req.workspace._id, createdBy: req.user._id }); res.status(201).json({ project: projectDto(p) }); });
  const projectFilter = req => ({ _id: id(req.params.projectId), workspace: req.workspace._id, archivedAt: null });
  const projectOr404 = p => { if (!p) throw new AppError(404,'Project not found'); return p; };
  r.get('/:workspaceId/projects/:projectId', active, async (req,res) => res.json({ project: projectDto(projectOr404(await Project.findOne(projectFilter(req)))) }));
  r.patch('/:workspaceId/projects/:projectId', manage, validate(projectSchema), async (req,res) => res.json({ project: projectDto(projectOr404(await Project.findOneAndUpdate(projectFilter(req), { $set: req.input }, { returnDocument: 'after', runValidators: true }))) }));
  r.delete('/:workspaceId/projects/:projectId', manage, async (req,res) => { projectOr404(await Project.findOneAndUpdate(projectFilter(req), { $set: { archivedAt: new Date() } })); res.status(204).end(); });
  r.post('/:workspaceId/projects/:projectId/restore', manage, async (req,res) => res.json({ project: projectDto(projectOr404(await Project.findOneAndUpdate({ ...projectFilter(req), archivedAt: { $ne: null } }, { $set: { archivedAt: null } }, { returnDocument: 'after' }))) }));
  r.use('/:workspaceId/projects/:projectId/tasks', active, taskRouter());
  return r;
}
