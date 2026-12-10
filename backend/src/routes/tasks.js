import { collaborationRouter } from './collaboration.js';
import { Router } from 'express';
import { z } from 'zod';
import { Task } from '../models/Task.js';
import { Project } from '../models/Project.js';
import { Workspace } from '../models/Workspace.js';
import { id } from '../middleware/workspace.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { AppError } from '../utils/errors.js';
import { canManage } from '../utils/permissions.js';
import { taskStatuses, taskPriorities, canUpdateProgress, isDateOnly, literalSearch, pagination } from '../utils/tasks.js';
const oid = z.string().regex(/^[a-f0-9]{24}$/i);
const status = z.enum(taskStatuses), priority = z.enum(taskPriorities);
const revision = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER-1);
const subtasks = z.array(z.object({ id: oid.optional(), title: z.string().trim().min(1).max(120), done: z.boolean().default(false) }).strict()).max(20).refine(items=>new Set(items.filter(s=>s.id).map(s=>s.id.toLowerCase())).size===items.filter(s=>s.id).length,'Duplicate subtask IDs');
const fields = { title: z.string().trim().min(2).max(140), description: z.string().trim().max(2000).default(''), status: status.default('todo'), priority: priority.default('medium'), assignee: oid.nullable().default(null), dueDate: z.string().refine(isDateOnly,'Use a valid YYYY-MM-DD date').nullable().default(null), labels: z.array(z.string().trim().min(1).max(30)).max(10).default([]).transform(xs=>[...new Set(xs)]), subtasks: subtasks.default([]) };
const createSchema = z.object(fields).strict();
const editSchema = createSchema.extend({ revision });
const progressSchema = z.object({ revision, status }).strict();
const checkSchema = z.object({ revision, done: z.boolean() }).strict();
const revisionSchema = z.object({ revision }).strict();
const querySchema = z.object({ q:z.string().trim().max(100).default(''), status:status.optional(), priority:priority.optional(), assignee:z.union([oid,z.literal('unassigned')]).optional(), archived:z.enum(['true','false']).default('false'), sort:z.enum(['updated','created','due','title']).default('updated'), page:z.coerce.number().int().min(1).max(10000).default(1), limit:z.coerce.number().int().min(1).max(50).default(20) }).strict();
function query(req) { const result=querySchema.safeParse(req.query); if(!result.success) throw new AppError(400,'Invalid task filters'); return result.data; }
const sortFor = s=>({updated:{updatedAt:-1,_id:-1},created:{createdAt:-1,_id:-1},due:{dueDate:1,_id:1},title:{title:1,_id:1}}[s]);
function filters(q) { const f={ archivedAt:q.archived==='true'?{$ne:null}:null }; if(q.status)f.status=q.status;if(q.priority)f.priority=q.priority;if(q.assignee)f.assignee=q.assignee==='unassigned'?null:q.assignee;if(q.q){const re=new RegExp(literalSearch(q.q),'i');f.$or=[{title:re},{description:re},{labels:re}];}return f; }
export function taskDto(t) { return { id:String(t._id),workspaceId:String(t.workspace),projectId:String(t.project),title:t.title,description:t.description,status:t.status,priority:t.priority,assignee:t.assignee?String(t.assignee):null,dueDate:t.dueDate,labels:t.labels,subtasks:t.subtasks.map(s=>({id:String(s._id),title:s.title,done:s.done})),createdBy:String(t.createdBy),archivedAt:t.archivedAt,revision:t.revision,createdAt:t.createdAt,updatedAt:t.updatedAt,...(t.projectName?{projectName:t.projectName,workspaceName:t.workspaceName}:{}) }; }
const conflict=()=>new AppError(409,'Task changed since you opened it. Refresh and try again.');
const manage=(req,res,next)=>{if(!canManage(req.workspaceRole))throw new AppError(403,'Only workspace owners and admins can manage tasks');next();};
const activeTask=req=>({ _id:id(req.params.taskId),workspace:req.workspace._id,project:req.project._id,archivedAt:null });
async function checkAssignee(req, assignee) { if(assignee&&!req.workspace.members.some(m=>String(m.user)===assignee.toLowerCase()))throw new AppError(400,'Assignee must be a current workspace member'); }
function normalized(input, existing) {
  const {revision:ignored,subtasks:items,...rest}=input;
  return {...rest,subtasks:items.map(s=>{if(s.id&&(!existing||!existing.subtasks.some(x=>String(x._id)===s.id.toLowerCase())))throw new AppError(400,'Invalid subtask ID');return { ...(s.id?{_id:s.id}:{}),title:s.title,done:s.done };})};
}
async function change(req,filter,update,options={}) { const t=await Task.findOneAndUpdate({...filter,revision:req.input.revision},{...update,$inc:{revision:1}},{returnDocument:'after',runValidators:true,...options});if(!t)throw conflict();return t; }
async function loadTask(req) { const t=await Task.findOne(activeTask(req));if(!t)throw new AppError(404,'Task not found');return t; }
function progressAccess(req,t) { if(!canUpdateProgress(req.workspaceRole,t.assignee,req.user._id))throw new AppError(403,'Only managers or the assigned member can update progress');return canManage(req.workspaceRole)?{}:{assignee:req.user._id}; }
const record=(req,t,kind,targets=[])=>req.app.locals.collab?.record(req,t,kind,targets);
export function taskRouter(){
  const r=Router({mergeParams:true});
  r.use(async(req,res,next)=>{const p=await Project.findOne({_id:id(req.params.projectId),workspace:req.workspace._id,archivedAt:null});if(!p)throw new AppError(404,'Project not found');req.project=p;req.collabProject=String(p._id);req.collabKind='task';next();});
  const scope=req=>({workspace:req.workspace._id,project:req.project._id});
  r.get('/',async(req,res)=>{const q=query(req),f={...scope(req),...filters(q)}, {skip,limit}=pagination(q.page,q.limit);const [tasks,total]=await Promise.all([Task.find(f).sort(sortFor(q.sort)).skip(skip).limit(limit),Task.countDocuments(f)]);res.json({tasks:tasks.map(taskDto),total,page:q.page,limit});});
  r.post('/',manage,validate(createSchema),async(req,res)=>{await checkAssignee(req,req.input.assignee);const t=await Task.create({...normalized(req.input),...scope(req),createdBy:req.user._id});await record(req,t,'created', [t.assignee]);res.status(201).json({task:taskDto(t)});});
  r.get('/:taskId',async(req,res)=>res.json({task:taskDto(await loadTask(req))}));
  r.patch('/:taskId',manage,validate(editSchema),async(req,res)=>{const t=await loadTask(req);await checkAssignee(req,req.input.assignee);const updated=await change(req,activeTask(req),{$set:normalized(req.input,t)});await record(req,updated,String(t.assignee)!==String(updated.assignee)?'assigned':'edited',String(t.assignee)!==String(updated.assignee)?[updated.assignee]:[]);res.json({task:taskDto(updated)});});
  r.patch('/:taskId/status',validate(progressSchema),async(req,res)=>{const t=await loadTask(req);const updated=await change(req,{...activeTask(req),...progressAccess(req,t)},{$set:{status:req.input.status}});await record(req,updated,'status',[updated.createdBy,updated.assignee]);res.json({task:taskDto(updated)});});
  r.patch('/:taskId/subtasks/:subtaskId',validate(checkSchema),async(req,res)=>{const t=await loadTask(req),sid=id(req.params.subtaskId);if(!t.subtasks.id(sid))throw new AppError(404,'Subtask not found');const updated=await change(req,{...activeTask(req),...progressAccess(req,t),'subtasks._id':sid},{$set:{'subtasks.$.done':req.input.done}});await record(req,updated,'subtask',[]);res.json({task:taskDto(updated)});});
  r.delete('/:taskId',manage,validate(revisionSchema),async(req,res)=>{await loadTask(req);const updated=await change(req,activeTask(req),{$set:{archivedAt:new Date()}});await record(req,updated,'archived');res.status(204).end();});
  r.post('/:taskId/restore',manage,validate(revisionSchema),async(req,res)=>{const updated=await change(req,{...activeTask(req),archivedAt:{$ne:null}},{$set:{archivedAt:null}});await record(req,updated,'restored');res.json({task:taskDto(updated)});});
  r.use('/:taskId/collaboration',collaborationRouter());
  return r;
}
export function personalTasksRouter(config){
  const r=Router();r.use(requireAuth(config),(req,res,next)=>{res.set('Cache-Control','no-store');next();});
  r.get('/mine',async(req,res)=>{const q=query(req);if(q.archived==='true'||q.assignee)throw new AppError(400,'Invalid personal task filters');const {skip,limit}=pagination(q.page,q.limit);
    // Aggregation does not cast IDs: use the authenticated ObjectId directly.
    const pipeline=[{$match:{...filters(q),assignee:req.user._id}},{$lookup:{from:Workspace.collection.name,localField:'workspace',foreignField:'_id',as:'ws'}},{$unwind:'$ws'},{$match:{'ws.archivedAt':null,'ws.members.user':req.user._id}},{$lookup:{from:Project.collection.name,localField:'project',foreignField:'_id',as:'pr'}},{$unwind:'$pr'},{$match:{'pr.archivedAt':null,$expr:{$eq:['$pr.workspace','$workspace']}}},{$facet:{items:[{$sort:sortFor(q.sort)},{$skip:skip},{$limit:limit},{$addFields:{projectName:'$pr.name',workspaceName:'$ws.name'}},{$project:{ws:0,pr:0}}],count:[{$count:'total'}]}}];
    const [result]=await Task.aggregate(pipeline);res.json({tasks:result.items.map(taskDto),total:result.count[0]?.total||0,page:q.page,limit});
  });return r;
}
